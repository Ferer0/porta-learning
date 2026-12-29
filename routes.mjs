import { e, btn } from './views.mjs'
import { getTopic, findDept } from './mentor.mjs'

// В файле нет вопросов, ответов, названий документов, статистики и прав.
// Доступ проверяется в новой среде, а не берётся из файла.
const allowedId=id=>typeof id==='string'&&/^[a-z0-9-]{1,60}$/i.test(id)
export function routeFile(t,pins){
  return {format:'happy-steps-1',dept:t.dept,role:t.role,
    pins:pins.filter(p=>allowedId(p?.id)&&[0,1,2].includes(p.step)).slice(0,20)
      .map(({id,step,units})=>({id,step,...(id==='receiving'&&units==='pairs'?{units}:{} )}))}
}
export function importedRoutes(t,extra,raw){
  if(typeof raw!=='string'||raw.length>16384)throw new TypeError('SIZE')
  const obj=JSON.parse(raw)
  if(obj?.format!=='happy-steps-1'||obj.dept!==t.dept||obj.role!==t.role||!Array.isArray(obj.pins)||obj.pins.length>20)
    throw Error('Откройте тот же отдел и должность, для которых сохранён файл шагов.')
  const rows=routeFile(t,obj.pins).pins
  const ids=new Set()
  return rows.filter(row=>{
    if(ids.has(row.id)||!getTopic(row.id,t.dept,extra))return false
    ids.add(row.id)
    return true
  })
}
export function dataPath(s){
  const remote=s.status.online&&!s.thread.branch
  const device=s.account?'Личное содержимое этой вкладки очищается при выходе из рабочего сеанса.':'История, личные заметки и навыки хранятся в этом браузере. В демо профиль доступен следующему пользователю этого браузера.'
  return `<div class="xp-path">
    <strong>${remote?'Включены платные ответы OpenAI':s.status.local||s.thread.branch?'Текущий вопрос обрабатывает браузер':'Вопрос поступит локальному серверу'}</strong>
    <p>${s.thread.branch?'Поиск по личной ветке остаётся на устройстве.':remote?'Для подходящих тем сервер отправит вопрос, должность, отдел, режим подсказок и учебный или общедоступный источник.'+(s.prefs.context?' Также возможны три предыдущие пары реплик с моделью по теме.':' История отключена.')+' Опыт коллег остаётся локальным.':'Внешняя модель для этого вопроса отключена. Для подсказки используются доступные материалы отдела.'}</p>
    <h3>Вложения и голос</h3><p>Разбор через OpenAI требует подтверждения. Фото и кадр передаются как изображение, видео — выбранными кадрами без звука, аудиозапись — для распознавания. При голосовом вводе сам браузер может использовать облачное распознавание.</p>
    <h3>Что останется</h3><p>${device} Черновик вопроса хранится до закрытия страницы. Во внешнюю модель не передаются личные закладки и файлы из других диалогов.</p>
    <p>Карточки для эксперта и сведения о практике передаются отдельно, с вашего согласия.</p>
    ${btn('pref-tab','Настроить данные','Settings2','button','data')}</div>`
}
export function transport(s){
  return `<details class="xp-transport"><summary>Перенести сохранённые шаги</summary>
    <p>Отдел «${e(findDept(s.thread.dept).name)}» · ${e(s.thread.role)}. В файле только профиль, коды тем и номера шагов. Импорт добавляет доступные темы до лимита в 20, сохраняя текущие шаги.</p>
    <div class="row">${btn('route-export','Скачать шаги','Download','button','',''+(s.recall.data().pins.length?'':'disabled'))}
    <label class="button">Загрузить шаги<input class="xp-file" id="route-file" type="file" accept=".json,application/json"></label></div></details>`
}
export function installRoutes({s,modal,render,notice}){
  let pending
  async function prepare(file){
    const t=s.thread
    if(!file||file.size>16384)return notice('Выберите файл шагов до 16 КБ.')
    let rows
    try{rows=importedRoutes(t,s.extra,await file.text())}
    catch(error){return notice(error instanceof SyntaxError||error instanceof TypeError?'Файл шагов повреждён.':error.message)}
    if(t!==s.thread)return
    const saved=s.recall.data().pins
    const add=rows.filter(q=>!saved.some(v=>v.id===q.id)).slice(0,20-saved.length)
    if(!add.length)return notice('Нет новых доступных тем или уже сохранено 20 шагов.')
    pending={t,add}
    modal('Добавить шаги в память?',`<ul>${add.map(r=>`<li>${e(getTopic(r.id,t.dept,s.extra).title)} · Шаг ${r.step+1}</li>`).join('')}</ul>
    <p>Отозванные материалы пропущены. Уже сохранённые шаги не изменятся.</p>
    <div class="row">${btn('route-accept','Добавить','Plus','primary')}${btn('close','Отмена')}</div>`)
  }
  function action(act){
    if(act==='route-export'){
      const json=JSON.stringify(routeFile(s.thread,s.recall.data().pins))
      const url=URL.createObjectURL(new Blob([json],{type:'application/json'}))
      const link=document.createElement('a')
      link.href=url;link.download='Happy-steps.json';link.click()
      setTimeout(()=>URL.revokeObjectURL(url),2000)
    }
    if(act==='route-accept'&&pending?.t===s.thread){
      const count=s.recall.merge(pending.add)
      pending=null
      document.querySelector('#dialog').close()
      render()
      notice('Добавлено тем · '+count)
    }
  }
  return {prepare,action}
}
