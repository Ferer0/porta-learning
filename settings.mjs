import { departments } from './knowledge.mjs'
import { findDept, getTopic } from './mentor.mjs'
import { icon as i } from './icons.mjs'
import { btn, e, describeIssue, modeTitle } from './views.mjs'
import { voiceSettings } from './voice.mjs'
import { roleGoal, roleProfile } from './profile.mjs'

export { roleGoal }

const prefs={pace:'auto',practice:true,checks:true,suggestions:true,enter:true,large:false,resume:true,history:true,context:true}
export const prefsKey='happy-legacy:preferences:3'
export function preferences(raw){
  const next={...prefs}
  try{
    const obj=JSON.parse(raw)
    for(const k of Object.keys(prefs)){
      if(k==='pace'?['auto','step','outline'].includes(obj[k]):typeof obj[k]==='boolean')next[k]=obj[k]
    }
  }catch{}
  return next
}
const tabs=[['guide','Ответы наставника','GraduationCap'],['voice','Голос','Mic'],['screen','Интерфейс','Monitor'],['data','История и данные','ShieldCheck']]
function toggle(name,title,subtitle,checked,disabled=false){
  return `<label class="pref-row"><span><b>${title}</b><small>${subtitle}</small></span><input type="checkbox" aria-label="${title}" id="${name}" ${checked?'checked':''} ${disabled?'disabled':''}></label>`
}
export function settingsPanel(s,tab='guide'){
  const p=s.prefs,{online,local,model,connection,issue,version}=s.status
  const outdated=!local&&version!=null&&version<4
  const {dept,role,mode}=s.thread
  const work=s.state.profile
  const identity=({dept,role,mode})=>[findDept(dept)?.name,role,modeTitle(mode)].map(e).join(' · ')
  const byMode=mode==='new'?'Одно действие за раз. Нажмите «Дальше» после выполнения.':'Сразу весь порядок действий и проверка результата.'
  const pref=(name,title,sub,disabled)=>toggle('pref-'+name,title,sub,p[name],disabled)
  const modelText=local?'Автономный файл. Модель доступна в серверной версии.':outdated?'Перезапустите Start-Mentor.cmd для обновления сервера.':!model?'Сервер без ключа. Работает локальная база.':
    e(model)+' · '+(online?'платные запросы':'выключено')
  const description=connection==='ok'?'Последний ответ получен.':['error','limited'].includes(connection)?describeIssue(issue):''
  let panel=''
  if(tab==='guide')panel=`<h3>Стиль подсказок</h3>
    <p class="pref-hint">${s.thread.study?'Учебный чат':'Текущий чат'} · ${identity(s.thread)}<br>${e(roleProfile(dept,role).focus)}</p>
    <div class="seg" role="group" aria-label="Темп подсказок">${[['auto','По профилю'],['step','По шагам'],['outline','Весь план']].map(([value,label])=>btn('pace',label,'','seg-btn',value,`aria-pressed="${value===p.pace}"`)).join('')}</div>
    <p class="pref-hint">${p.pace==='auto'?byMode:p.pace==='outline'?'Сразу показывать все шаги и критерий проверки.':'Одно действие за раз. Нажмите «Дальше» после выполнения.'}</p>
    ${pref('practice','Предлагать мини-урок','После трёх затруднений по одной теме.')}
    ${pref('checks','Показывать самопроверку','Сразу раскрывать критерий результата под подсказкой.')}
    <h3>Источник ответов</h3>${toggle('online','Ответы OpenAI',modelText,online,!model||outdated)}
    ${description?`<p class="pref-hint">${e(description)}</p>`:''}
    ${s.status.legacy?'<p class="caution">Работает сервер 0.6. До перезапуска Start-Mentor.cmd расходы не учитываются, новые ограничения и проверка ответов недоступны.</p>':''}
    <p class="pref-hint">OpenAI получает вопрос, отдел, должность, режим и подходящий открытый или учебный материал. Историю можно отключить во вкладке «Данные». Опыт коллег и личные закладки остаются локальными.</p>
    <p class="pref-hint">Отправка технического задания (ТЗ) и вложений требует отдельного согласия. Разбор ТЗ проходит без истории чата.</p>`
  if(tab==='screen')panel=`<h3>Чтение и ввод</h3>
    ${pref('large','Крупный текст','Увеличить текст диалога, поля ввода и памяток.')}
    ${pref('enter','Отправлять по Enter','Если выключить, используйте Ctrl + Enter или кнопку отправки.')}
    ${pref('suggestions','Примеры в новом чате','Показывать вопросы, подходящие к вашей работе.')}
    <h3>Рабочий профиль</h3>
    <button class="pref-profile" data-act="profile"><span>${i('BriefcaseBusiness')}${identity(work)}</span>${i('ChevronRight',18)}</button>`
  if(tab==='voice')panel=voiceSettings(s)
  if(tab==='data')panel=`<h3>Конфиденциальность</h3>
    ${pref('context','Передавать контекст модели','До трёх пар реплик OpenAI в текущей теме чата. В мини-уроке — одна последняя пара по этому шагу. При отключении отправляется только текущий вопрос с профилем и материалом.')}
    ${pref('history','Сохранять новые диалоги','До 30 чатов по 60 сообщений и до 36 личных уроков. При переключении откроется чистый чат. Предыдущая история чатов сохранится. Черновики и итоги «Практики с ИИ» и «Уроков по ИИ» в этой вкладке очистятся. Удалятся также местные проверки навыков для всех должностей в этом браузере. Командный журнал проверок останется на сервере.')}
    ${pref('resume','Продолжать с места остановки','Открывать последний диалог при запуске портала.',!p.history)}
    ${btn('data-path','Куда уходят данные','ShieldCheck','button')}
    ${s.account?`<p class="pref-hint">Рабочий сеанс · ${e(s.account.id)}. ${s.portal?.mode==='pilot'?'Личные материалы вкладки очищаются при выходе.':'Данные локального профиля сохраняются в браузере после выхода.'} Числа на карте навыков сохранятся на устройстве для вашего профиля.</p>
    ${btn('xp-logout','Выйти из сеанса','LogOut','button')}`:'<p class="pref-hint">В демонстрации нет разделения сотрудников. Для общего компьютера используйте командный режим. В демо закладки и памятки сохраняются в браузере без шифрования.</p>'}
    ${btn('clear','Очистить диалоги','Trash2','danger')}`
  return `<div class="prefs"><a class="pref-jump" href="#setup/personal">Написать инструкции для ИИ →</a><div class="pref-tabs">${tabs.map(([v,label,g])=>btn('pref-tab',label,g,'pref-tab',v,`aria-pressed="${v===tab}"`)).join('')}</div><div class="pref-body">${panel}</div></div>`
}
const glyph=['Boxes','ShoppingBag','Headset','FileText','Target','Users','Monitor','FileSpreadsheet','Package','Route','ChartNoAxesCombined','BriefcaseBusiness']
export function deptChoices(id,query='',only=''){
  const term=query.trim().toLowerCase().replaceAll('ё','е')
  return departments.map((d,n)=>{
    if(only&&only!==d.id)return ''
    const matches=text=>text.toLowerCase().replaceAll('ё','е').includes(term)
    if(!matches(d.name)&&!d.roles.some(matches))return ''
    return `<button type="button" class="dept-choice" data-act="pick-dept" data-value="${d.id}" aria-pressed="${d.id===id}">${i(glyph[n]||'Building2',17)}<span>${e(d.name)}</span>${d.id===id?i('Check',16):''}</button>`
  }).join('')||'<p class="muted">Попробуйте название отдела или должности.</p>'
}
export function roleChoices(id,role){
  const d=findDept(id)
  return d.roles.map(r=>`<label class="role-choice"><input type="radio" name="role" value="${e(r)}" ${r===role?'checked':''} required><span>${e(r)}<small>${e(roleGoal(id,r))}</small></span></label>`).join('')
}
const option=(id,label,selected)=>`<option value="${e(id)}" ${selected?'selected':''}>${e(label)}</option>`
export const roleOptions=(dept,selected='')=>(findDept(dept)?.roles||[]).map(r=>option(r,r,r===selected)).join('')
export function compactProfile(t,only=''){
  const rows=departments.filter(d=>!only||d.id===only)
  const dept=rows.find(d=>d.id===t.dept)||rows[0]
  if(!dept)return '<p>Нет доступного отдела.</p>'
  return `<form id="profile-form" class="compact-profile">
    ${btn('profile-view','С поиском и описанием должностей','Search','plain','full')}
    <label>Стаж в компании<select name="mode">${['new','pro'].map(id=>option(id,modeTitle(id),id===t.mode)).join('')}</select></label>
    <label>Отдел<select name="dept" id="compact-dept" data-initial-focus>${rows.map(d=>option(d.id,d.name,d.id===dept.id)).join('')}</select></label>
    <label>Должность<select name="role" required>${roleOptions(dept.id,t.role)}</select></label>
    <p class="muted">Учебный профиль не выдаёт права доступа. При смене начнётся новый диалог.</p>
    <button class="primary" type="submit">Применить${i('ArrowRight',17)}</button>
  </form>`
}
export function profileForm(t,lesson=false,draft='',extra=[],only=''){
  const d=findDept(t.dept),current=getTopic(t.context?.topic,d.id,extra)
  const topic=draft||current?.title||roleProfile(d.id,t.role).question
  return `<form id="${lesson?'lesson-form':'profile-form'}" class="picker">
    ${lesson?'':btn('profile-view','Компактный выбор из списка','PanelLeft','plain','compact')}
    ${lesson?'':`<div class="seg">${['new','pro'].map(m=>`<label class="seg-btn"><input type="radio" name="mode" value="${m}" ${t.mode===m?'checked':''}>${i(m==='new'?'GraduationCap':'BriefcaseBusiness',17)}${modeTitle(m)}</label>`).join('')}</div>`}
    <input type="hidden" name="dept" value="${d.id}">
    <div class="picker-layout">
      <section><h3>Отдел</h3>
        <div class="dept-search">${i('Search',16)}<input type="search" id="dept-search" aria-label="Поиск отдела или должности" placeholder="Поиск по профилям" autocomplete="off"></div>
        <div class="dept-list" id="dept-list">${deptChoices(d.id,'',only)}</div></section>
      <section><h3>Должность</h3><div id="role-list" class="role-list">${roleChoices(d.id,t.role)}</div></section>
    </div>
    ${lesson?`<label>Чему хотите научиться?<input type="text" name="topic" maxlength="1024" required value="${e(topic)}" placeholder="${e(d.question)}" data-auto="${draft?'no':'yes'}"></label>`:''}
    <div class="picker-foot"><small>${lesson?'Выбор действует в учебном чате. Ваш рабочий профиль сохранится.':'Учебный профиль не выдаёт права доступа. При смене начнётся новый диалог.'}</small><button type="submit" class="primary">${lesson?'Начать мини-урок':'Применить'}${i('ArrowRight',17)}</button></div>
  </form>`
}
