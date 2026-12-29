import { expertPanel, reviewer } from './pilot.mjs'
import { problemPanel } from './feedback.mjs'
import { e, btn } from './views.mjs'
import { icon as i } from './icons.mjs'
import { findDept } from './mentor.mjs'
import { memoContent } from './contributions.mjs'
import { sampleCode, eventCodes, ideasFor, suggestion } from './topics.mjs'
import { gapTopic } from './experience-data.mjs'
import { memoryGaps } from './experience-ui.mjs'

const names={open:'Предложения',pending:'На проверке',published:'В памяти',revoked:'Архив'}
const icons={open:'Lightbulb',pending:'Clock3',published:'CircleCheck',revoked:'History'}
const scoped=s=>s.records.filter(row=>row.dept===s.thread.dept&&row.insight&&(reviewer(s)||row.status==='published'))
const available=(s,code)=>code==='manual'||!scoped(s).some(row=>row.insight===code&&row.status!=='revoked')
const why=row=>row.sample?'Учебный пример · '+row.source:row.count?
  (row.code.startsWith('gap-')?'ТЗ с таким пробелом':'Вопросов по теме')+' — '+row.count+(row.team?' · отдел за 30 дней':' · история этого браузера'):'Авторский совет'
function details(row){
  return `<ol>${row.steps.map(line=>`<li>${e(line)}</li>`).join('')}</ol>
    <div class="idea-check">${i('CircleCheck',17)}<div><b>Самопроверка</b><p>${e(row.check)}</p></div></div>`
}
function ideaCard(s,row){
  const pro=s.thread.mode==='pro'
  const gap=row.code.startsWith('gap-')
  return `<article class="idea-card">
    <div class="idea-caption">${i(gap?'FileText':'MessageSquareText',17)}${e(why(row))}</div>
    <h3>${e(row.title)}</h3>
    <p>${gap?'Добавьте обязательное поле в шаблон задания, чтобы сотрудникам реже приходилось запрашивать уточнения.':'Соберите короткий разбор для отдела. Добавьте пример и проверьте порядок действий на практике.'}</p>
    <details class="learn-fold" ${row.sample?'open':''}><summary>${i('NotebookText',17)} Черновик совета ${i('ChevronDown',16)}</summary>${details(row)}</details>
    <div class="row">${pro?btn('idea-edit','Подготовить совет','PenLine','primary',row.code):btn('idea-copy','Скопировать черновик','Copy','button',row.code)}
    ${!row.sample?btn('idea-hide','Отложить','Clock3','plain',row.code):''}</div>
  </article>`
}
function recordCard(row){
  const published=row.status==='published',waiting=row.status==='pending'
  return `<article class="idea-card">
    <div class="idea-caption">${i(icons[row.status],17)}${names[row.status]} · ${e(new Date(row.createdAt).toLocaleDateString('ru-RU'))}</div>
    <h3>${e(row.title)}</h3>
    <p>${e(row.check)}</p>
    <div class="row">${published?btn('memo-read','Читать','BookOpen','button',row.id)+btn('ask-note','Спросить наставника','MessagesSquare','plain',row.id):
      btn('review',waiting?'Проверить совет':'Открыть','ClipboardCheck',waiting?'primary':'button',row.id)}</div>
  </article>`
}
export function ideasPage(s){
  const {dept,mode}=s.thread,pro=mode==='pro'
  const {tab,hidden,sharing}=s.ideas
  const active=!reviewer(s)&&['pending','revoked'].includes(tab)?'open':tab
  const team=scoped(s)
  const all=ideasFor(s)
  const rows=all.filter(row=>!hidden.has(dept+'|'+row.code))
  const tabList=(reviewer(s)?['open','pending','published','revoked']:['open','published']).map(key=>{
    const count=key==='open'?rows.length:team.filter(r=>r.status===key).length
    return btn('idea-tab',names[key]+' '+count,icons[key],'wk-filter',key,`aria-pressed="${key===active}"`)
  }).join('')
  let cards=active==='open'?rows.map(row=>ideaCard(s,row)).join(''):team.filter(r=>r.status===active).map(recordCard).join('')
  const sample=sampleCode(dept)
  const rejectedSample=s.thread.messages?.some(m=>m.feedback==='wrong'&&m.source?.id===sample)
  if(!cards&&active==='open'&&!all.length&&!rejectedSample&&available(s,sample)){
    cards=`<div class="idea-empty"><b>Повторов пока нет</b><p>Так выглядит предложение для вашего отдела. Это пример по материалам наставника, без статистики сотрудников.</p></div>`+
      ideaCard(s,{code:sample,sample:true,source:findDept(dept).name,...suggestion(sample,dept)})
  }
  const empty={open:'Новых предложений пока нет.',pending:'Здесь появятся советы, которые опытные сотрудники передадут на проверку.',published:'После проверки экспертом советы появятся здесь и в ответах наставника.',revoked:'Здесь будут отклонённые и отозванные советы.'}
  return `<div class="sub learn idea-page">
    <div class="learn-label">${i('Users',16)} ${e(findDept(dept).name)} · Опыт отдела</div>
    <div class="between learn-title"><h2>Советы для отдела</h2>${pro?btn('idea-edit','Предложить улучшение','Plus','primary','manual'):''}</div>
    <p class="learn-lead">Если тема или пробел в ТЗ встречается трижды, здесь появляется черновик. В память отдела попадает только проверенный совет.</p>
    ${active==='open'?memoryGaps(s)+expertPanel(s):
      active==='published'&&team.some(r=>r.status==='published'&&r.gap)?memoryGaps(s):''}
    <div class="wk-filters" role="group" aria-label="Статус совета">${tabList}</div>
    ${active==='open'&&rows.length!==all.length?btn('idea-return','Показать отложенные · '+(all.length-rows.length),'RotateCcw','plain'):''}
    ${active==='open'?problemPanel(s,available):''}
    <div class="idea-grid">${cards||`<div class="idea-empty">${empty[active]}</div>`}</div>
    <details class="learn-fold idea-data"><summary>${i('ShieldCheck',18)}Откуда берутся советы${i('ChevronDown',16)}</summary>
      <p>${s.prefs.history?'В этом браузере используются темы вопросов и категории пропусков из сохранённых диалогов отдела.':'История отключена. Личные повторы не учитываются.'} Черновик строится по учебным материалам. В него не копируются сообщения, рабочие файлы, имена или результаты практики.</p>
      <p>Опытный сотрудник уточняет текст и передаёт его эксперту. ${s.account?'Решение принимает другой сотрудник с правами эксперта.':'В демо можно выбрать роль эксперта в режиме «Я уже работаю».'} После отзыва совет исключается из новых подсказок.</p>
      ${s.status.trends?`<label class="sk-switch"><input type="checkbox" id="idea-sharing" ${sharing.has(dept)?'checked':''}><span><b>Учитывать мои новые вопросы в сводке отдела</b>
      <small>До перезагрузки вкладки разрешить передачу на локальный сервер только кода отдела и кодов тем. Сводка за 30 дней видна в режиме эксперта. Выключение остановит передачу новых событий.</small></span></label>`:'<p>В автономном режиме всё остаётся в этом браузере.</p>'}
    </details>
  </div>`
}

function suggestionForm(draft){
  const topic=gapTopic(draft.gap)
  return `<form id="idea-edit" autocomplete="off">
    <p>${topic?`Проверочный вопрос · «${e(topic.query)}». Уточните у специалиста порядок действий, исключения и способ проверки.`:'Замените общий совет проверенным приёмом вашего отдела.'} Используйте вымышленные данные.</p>
    <label>Название<input name="title" value="${e(draft.title)}" maxlength="120" required></label>
    ${draft.steps.map((line,j)=>`<label>Шаг ${j+1}<textarea name="step${j}" rows="2" maxlength="400" required>${e(line)}</textarea></label>`).join('')}
    <label>Как проверить результат<textarea name="check" rows="2" maxlength="400" required>${e(draft.check)}</textarea></label>
    <button class="primary" type="submit">Посмотреть перед отправкой ${i('ArrowRight',17)}</button>
  </form>`
}
export function installIdeas({s,modal,render,copy,post,notice,contribute}){
  const view=s.ideas={tab:'open',hidden:new Set(),sharing:new Set()}
  let draft,previewed
  const assigned=code=>reviewer(s)&&s.experts?.gapRows?.().some(r=>r.code===code&&r.mineToWrite&&r.status==='assigned')
  const choose=tab=>{view.tab=tab;render()}
  function action(act,value){
    const dept=s.thread.dept
    const code=value
    if(act==='idea-tab'&&Object.hasOwn(names,value)){
      choose(value)
      document.querySelector('[data-act="idea-tab"][aria-pressed=true]')?.focus()
    }
    if(act==='idea-return'){
      for(const key of view.hidden)if(key.startsWith(dept+'|'))view.hidden.delete(key)
      render()
    }
    if(act==='idea-back'&&draft?.dept===dept){
      previewed=false
      return modal('Подготовить совет',suggestionForm(draft))
    }
    if(act==='idea-gap'&&s.thread.mode==='pro'&&assigned(code)&&gapTopic(code)){
      draft={dept,insight:'manual',gap:code,...suggestion('manual',dept),title:gapTopic(code).title}
      previewed=false
      return modal('Инструкция для отдела',suggestionForm(draft))
    }
    const row=suggestion(code,dept)
    if(!row)return
    if(act==='idea-hide'){view.hidden.add(dept+'|'+code);render()}
    if(act==='idea-copy')return copy(['Черновик для обсуждения',row.title,...row.steps.map((line,j)=>(j+1)+'. '+line),row.check].join('\n'))
    if(act==='idea-edit'&&s.thread.mode==='pro'&&available(s,code)){
      draft={dept,insight:code,...row}
      previewed=false
      modal('Подготовить совет',suggestionForm(draft))
    }
  }
  async function submit(form,data){
    if(!draft||s.thread.mode!=='pro'||draft.dept!==s.thread.dept||!available(s,draft.insight)||draft.gap&&!assigned(draft.gap))return notice('Предложение изменилось. Откройте список заново.')
    if(form.id==='idea-edit'){
      const clean=memoContent({title:data.title,steps:[data.step0,data.step1,data.step2],check:data.check})
      draft={...draft,...clean}
      previewed=true
      modal('Передать совет эксперту',`<h3>${e(draft.title)}</h3>${details(draft)}
        <form id="idea-propose">
          ${draft.gap?`<p>Пробел в памяти · ${e(gapTopic(draft.gap).title)}. После публикации проверим, находится ли эта памятка по типовому вопросу.</p>`:''}
          <p>Отдел «${e(findDept(draft.dept).name)}». ${s.status.local?'Заявка останется в браузере.':'На локальный сервер уйдут этот совет и код темы.'} До проверки совет недоступен наставнику.</p>
          <label class="inline"><input name="confirm" required type="checkbox" value="yes">Я проверил приём на практике и разрешаю передать его отделу.</label>
          <div class="row">${btn('idea-back','Исправить','PenLine','button')}<button class="primary" type="submit">Передать на проверку</button></div>
        </form>`)
    }else if(form.id==='idea-propose'&&data.confirm==='yes'&&previewed){
      s.busy=true
      view.tab='pending'
      try{await contribute({...draft,confirmed:true,action:'submit',mode:'pro'});draft=null}
      finally{s.busy=false}
    }
  }
  function change(field){
    if(field.checked)view.sharing.add(s.thread.dept)
    else view.sharing.delete(s.thread.dept)
    notice(field.checked?'Включён подсчёт новых тем для этого отдела.':'Передача новых тем остановлена.')
  }
  function observe(message,question){
    const {dept,branch,study}=s.thread
    if(branch||study)return
    s.experts?.observeMissing?.(message,question)
    const excluded=/^(?:дальше|далее|следующий шаг|объясни проще|да|нет|продолжим|готово)[?!. ]*$/iu
    const codes=excluded.test(question.trim())||message.curious?[]:eventCodes(dept,message)
    // Повторные разъяснения в рамках одного шага не создают новую проблему.
    if(!message.brief&&(message.clarification||message.sameTask)&&s.thread.messages.some(other=>other!==message&&other.source?.id===message.source?.id)){
      message.trendCodes=[]
      return
    }
    message.trendCodes=codes
    if(!codes.length||!s.status.trends||!view.sharing.has(dept))return
    post('trend',{dept,codes,confirmed:true}).catch(()=>notice('Сводка отдела недоступна. Личная история остаётся в браузере.'))
  }
  return {action,change,submit,observe}
}
