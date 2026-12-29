import { e, btn } from './views.mjs'
import { findDept } from './mentor.mjs'
import { toKnowledge } from './contributions.mjs'
import { riskReason } from './privacy.mjs'
import { experienceEnabled, interviewFields, practiceFor, practiceCases, gapTopic, gapTopics, gapCode, gapSummary, gapChange, gapRetention } from './experience-data.mjs'

export function experienceDetails(row,review=false) {
  const gap = gapTopic(row.gap)
  const context = gap && review ? `<p class="ex-note">Пробел в памяти · ${e(gap.title)}. Проверьте, сможет ли коллега по этой памятке ответить на вопрос «${e(gap.query)}».</p>` : ''
  if(!row.interview)return context
  const details = Object.entries(interviewFields).filter(([key])=>key!=='practice' &&
    !(key==='unusual' && row.interview.sign===row.interview.unusual))
  const practice = row.status==='published' && !review
  const [routine,stop]=practiceCases(row)
  return context+`<section class="ex-detail">
    <h4>Опыт специалиста</h4>
    <dl class="xp-fields">${details.map(([key,[label]])=>`<dt>${label}</dt><dd>${e(row.interview[key])}</dd>`).join('')}</dl>
    ${practice?btn('memo-train','Разобрать две ситуации','ClipboardCheck','primary',row.id):
      `<div class="ex-task"><h4>${review?'Обе ситуации для проверки':'Черновик упражнения'}</h4>
      <p><b>Продолжить самостоятельно</b> · ${e(routine)}</p>
      <p><b>Остановиться</b> · ${e(stop)}</p>
      <small>Сверьте оба условия. Первое строится по критерию готовности, второе — по заданию и признаку исключения.</small></div>`}
    </section>`
}

export function shortQuestions() {
  return `<details class="ex-note"><summary>Добавить упражнение из двух ситуаций</summary>
    <p>Необязательно. Укажите сигнал, при котором обычный приём применять нельзя. До сохранения вы увидите обе ситуации.</p>
    ${['sign','exception','escalate'].map(name=>`<label>${interviewFields[name][0]}
      <textarea name="${name}" rows="2" minlength="3" maxlength="${interviewFields[name][1]}"></textarea></label>`).join('')}
  </details>`
}

export function pairExercise(row,stopIndex,data={},retry=false,server=false) {
  const cases=practiceCases(row)
  return `<form id="memo-practice" class="ex-form" autocomplete="off"><h3>${e(row.title)}</h3>
    ${retry?'<p role="status">Проверьте, где нарушено условие. Ищите отличие, из-за которого продолжать самостоятельно нельзя.</p>':
      '<p>Задача одна, условия различаются. Выберите действие в каждом случае.</p>'}
    ${[0,1].map(n=>`<fieldset class="ex-task"><legend>Ситуация ${n+1}</legend>
      <p>${e(cases[n===stopIndex?1:0])}</p>
      ${[['go','Продолжу самостоятельно'],['stop','Остановлюсь и обращусь к старшему']].map(([value,label])=>
        `<label class="inline"><input name="case${n}" type="radio" value="${value}" ${data['case'+n]===value?'checked':''} required>${label}</label>`).join('')}
      </fieldset>`).join('')}
    <label>Почему вы остановились? Назовите признак и объясните, что уточните у старшего.
      <textarea name="reason" minlength="12" maxlength="500" required rows="3">${e(data.reason)}</textarea></label>
    <small>Решение останется в этом окне. ${server?'Для сверки версии портал получит код отдела и памятки. ':''}Наставник проверит выбор действий. Смысл объяснения вы сверите сами.</small>
    <button class="primary" type="submit">Сверить два решения</button></form>`
}

export function pairFeedback(row,stopIndex,reason) {
  const {sign,exception,escalate}=row.interview
  return `<h3>Оба действия выбраны верно</h3>
    <p>Ситуация ${2-stopIndex} · Можно продолжить. ${e(row.steps[1])} Проверьте результат. ${e(row.check)}</p>
    <p>Ситуация ${stopIndex+1} · Остановитесь. ${e(exception)}</p>
    <h4>Ваше объяснение</h4><p class="xp-reply">${e(reason)}</p>
    <h4>Сверьтесь с экспертом</h4><ol><li>Вы назвали признак? ${e(sign)}</li>
      <li>Объяснили, зачем нужен старший? ${e(escalate)}</li></ol>
    <p>Если пропустили условие, попробуйте ещё раз.</p>
    <div class="row">${btn('memo-train','Повторить','RotateCcw','button',row.id)}
    ${btn('memo-read','Открыть памятку','BookOpen','button',row.id)}</div>`
}

export const interviewInputs = row => !row?.interview ? '' :
  Object.entries(interviewFields).map(([field,[label,max]])=>
    `<label>${label}<textarea name="${field}" rows="2" required minlength="3" maxlength="${max}">${e(row.interview[field])}</textarea></label>`).join('')

export function interviewEntry(s) {
  if(s.thread.mode!=='pro')return `<details class="ex-note"><summary>Как передать свой опыт?</summary>
    <p>Короткое интервью с наставником доступно в режиме «Я уже работаю». По ответам вы подготовите памятку и задание для коллеги.</p>
    ${btn('mode','Я уже работаю','UserRound','button','pro')}</details>`
  return `<section class="ex-start"><div><h2>Цифровой двойник профессионального опыта</h2>
    <p>Поделитесь одним рабочим приёмом в коротком интервью. Из ответов наставник соберёт памятку и задание для коллеги. Вы решаете, что сохранить.</p></div>
    ${btn('memo-interview','Пройти интервью','MessagesSquare','button')}</section>`
}

const stages = [
  ['Выберите одну задачу', [
    ['title','Что коллега научится делать?',120],
    ['step0','С чего ему начать и что подготовить?',400]]],
  ['Разберите трудный случай', [
    ['mistake','Какую ошибку чаще всего допускают новички?','Сравнивают только общую сумму, пропускают расхождения по строкам.'],
    ['unusual','Что бывает нестандартным? Опишите вымышленную ситуацию.','Итог совпал, но в одной строке на две единицы больше, а в другой на две меньше.']]],
  ['Обозначьте границы', [
    ['sign',interviewFields.sign[0],'Две строки расходятся при одинаковом итоге.'],
    ['exception',interviewFields.exception[0],'Если строки расходятся, оставьте заявку в черновиках и сверьте первичные данные.'],
    ['escalate',interviewFields.escalate[0],'Если повторная проверка не сняла расхождение, передайте старшему номера спорных строк.']]],
  ['Передайте свой приём', [
    ['step1','Какое действие экономит время без потери качества?',400],
    ['step2','Как завершить задачу после проверки?',400]]],
  ['Подготовьте практику', [
    ['check','По какому признаку коллега поймёт, что всё получилось?',400],
    ['practice','Опишите похожую ситуацию, в которой нужно остановиться. Уточните задание.','']]]
]

export function interviewStep(index,answers,sample) {
  const [heading,questions] = stages[index]
  const reminder = [null,['Задача',answers.title],['Разберём ваш случай',answers.unusual],
    ['Помогите коллеге избежать ошибки',answers.mistake],['Как проверить этот приём',answers.step1]][index]
  const hints={title:sample.title,step0:sample.steps[0],step1:sample.steps[1],step2:sample.steps[2],check:sample.check}
  const controls=questions.map(([name,label,hint])=>{
    const [max,placeholder]=typeof hint==='number' ? [hint,hints[name]] : [interviewFields[name][1],hint]
    const value=answers[name] ?? (name==='practice'?practiceFor(answers.unusual):'')
    return `<label>${label}<textarea rows="${name==='title'?1:3}" required name="${name}" minlength="3" maxlength="${max}" placeholder="${e(placeholder)}">${e(value)}</textarea></label>`
  }).join('')
  return `<form id="memo-interview" class="ex-form" autocomplete="off">
    <div class="ex-progress"><span>Шаг ${index+1} из ${stages.length}</span><progress max="${stages.length}" value="${index+1}"></progress></div>
    <h3>${heading}</h3>
    <p>${reminder ? reminder[0]+' · '+e(reminder[1]) : 'Интервью добровольное. Используйте вымышленные данные без имён, ссылок и контактов. До сохранения ответы остаются в открытом интервью.'}</p>
    ${controls}<div class="row">
      <button class="primary" type="submit">${index===stages.length-1?'Посмотреть памятку и задание':'Продолжить'}</button>
      ${index?btn('memo-interview-back','Назад','ArrowLeft','button'):''}
      ${btn('memo-interview-stop','Прервать','X','plain')}</div></form>`
}

export function advanceInterview(index,answers,data) {
  const next={...answers}
  for(const [name,,limit] of stages[index][1]){
    const max=typeof limit==='number'?limit:interviewFields[name][1]
    const value=typeof data[name]==='string'?data[name].normalize('NFC').replace(/\s+/gu,' ').trim():''
    if(value.length<3 || value.length>max || riskReason(value) || /[<>\p{Cc}\p{Cf}\p{Cs}]|:\/\/|www\./iu.test(value))throw new TypeError('INVALID_CONTRIBUTION')
    if(name==='unusual' && answers.unusual && answers.practice===practiceFor(answers.unusual))delete next.practice
    next[name]=value
  }
  if(index+1<stages.length)return {answers:next}
  const {title,step0,step1,step2,check}=next
  const interview=Object.fromEntries(Object.keys(interviewFields).map(key=>[key,next[key]]))
  return {memo:{title,steps:[step0,step1,step2],check,interview}}
}

const topicSelect = (selected,required) => `<label>Тема пробела
  <select name="gap" ${required?'required':''}>
    <option value="">Выберите подходящую тему</option>
    ${gapTopics.map(t=>`<option value="${t.code}" ${t.code===selected?'selected':''}>${t.title}</option>`).join('')}
  </select></label>`

export function gapConsent(s,text) {
  if(!experienceEnabled(s))return ''
  const selected=gapCode(text)
  return `<details class="ex-note" ${selected?'open':''}>
    <summary>Отдельно сообщить о пробеле в памяти</summary>
    ${topicSelect(selected,false)}
    <label class="inline"><input name="shareGap" type="checkbox" value="yes">
      Учитывать эту тему в сводке отдела. В сводку попадёт код темы без текста вопроса.</label>
    <small>Для подсчёта разных участников используется метка профиля на срок до 30 дней. Если подходящей темы нет, оставьте флажок пустым.</small>
  </details>`
}

const labels={open:'Нужна инструкция',assigned:'В работе',pending:'На проверке',
  found:'Памятка найдена',retry:'Нужна доработка',resolved:'Помощь подтверждена'}

const consentKey=s=>s.status.local?s.thread.dept+'|'+s.thread.role:s.thread.dept

export function memoryGaps(s) {
  if(!experienceEnabled(s) || !s.experts?.gapRows)return ''
  const {dept,mode}=s.thread
  const rows=s.experts.gapRows()
  const enabled=s.experts.gapAuto.has(consentKey(s))
  const card=row=>{
    const topic=gapTopic(row.code)
    if(!topic)return ''
    const {mine,count,assigned,mineToWrite,status,publication,pending}=row
    const expert=Number.isSafeInteger(count)
    const repeat=expert && count>=2
    const buttons=[]
    if(repeat && !assigned && status==='open')buttons.push(btn('xp-gap-take','Взять в работу','UserCheck','primary',row.code))
    if(mineToWrite && status==='assigned'){
      buttons.push(mode==='pro'?btn('idea-gap','Подготовить инструкцию','NotebookPen','primary',row.code):
        btn('mode','Перейти в «Я уже работаю»','UserRound','button','pro'))
      buttons.push(btn('xp-gap-release','Освободить задачу','RotateCcw','plain',row.code))
    }
    if(pending && !mineToWrite)buttons.push(btn('review','Проверить инструкцию','ClipboardCheck','primary',pending))
    if(publication){
      buttons.push(btn('memo-read','Читать инструкцию','BookOpen','button',publication))
      if(mine)buttons.push(btn('xp-gap-vote',row.response?'Уточнить оценку':'Помогла ли инструкция?','MessageCircle','primary',row.code))
      buttons.push(btn('xp-gap-refresh','Проверить снова','RefreshCw','plain'))
    }
    const owner=mineToWrite?'вы · '+e(row.owner):row.owner?'эксперт · '+e(row.owner):'пока не назначен'
    const note=status==='open'?(repeat?'Запросите инструкцию у специалиста отдела.':row.proposed?'Эксперты получили предложение подготовить инструкцию.':'Ваш сигнал учтён. Для общей заявки нужны обращения разных сотрудников.'):
      status==='assigned'?(mineToWrite?'Уточните порядок действий у специалиста отдела и передайте инструкцию на независимую проверку.':'Специалист готовит инструкцию.'):
      status==='pending'?'Другой эксперт должен сверить инструкцию до публикации.':
      !row.found?'Поиск не выбрал эту памятку однозначно. Проверьте название и шаги.':
      status==='retry'?'Поиск нашёл памятку, но вопрос возник снова. Уточните, какого шага не хватает.':
      status==='resolved'?'Поиск нашёл памятку. Получатель подтвердил, что она помогла.':
      'Поиск нашёл памятку. Ждём подтверждения от тех, кто сообщил о пробеле.'
    return `<article class="ex-gap"><div class="between"><b>${e(topic.title)}</b>
        <span class="ex-status">${labels[status]}</span></div>
      ${repeat&&status==='open'?`<p><b>Обнаружен пробел в базе знаний</b> · ${e(findDept(dept).name)}</p>`:''}
      ${expert?`<small>Обращений за 7 дней · ${count} &nbsp; Ответственный · ${owner}</small>`:''}
      ${publication?`<p>Проверочный вопрос · «${e(topic.query)}»</p>`:''}
      <p>${note}</p>
      ${mineToWrite&&status==='assigned'?'<p>Уже подготовили памятку или прошли интервью? Откройте её в разделе <a href="#share">«Памятки»</a>, нажмите «Предложить отделу» и выберите эту тему.</p>':''}
      ${publication && expert?`<small>Помогло · ${row.yes} &nbsp; Вопрос остался · ${row.no}</small>`:''}
      ${row.response?`<p>Ваша оценка · ${row.response==='yes'?'помогло':'вопрос остался'}</p>`:''}
      ${status==='retry' && expert?'<p>Для замены другой эксперт может открыть инструкцию и отозвать её. После этого ответственный сможет передать исправленную версию.</p>':''}
      <div class="row">${buttons.join('')}</div>
    </article>`
  }
  return `<section class="xp-panel ex-gaps">
    <div class="between"><h2>Пробелы в памяти отдела</h2>${btn('xp-gap-refresh','Обновить','RefreshCw','plain')}</div>
    <p>Если за 7 дней одной инструкции не хватило хотя бы двум сотрудникам, эксперты увидят предложение. Каждый участник учитывается один раз.</p>
    ${s.status.local?'<p>Учебная сводка в этом браузере. Для проверки разных участников выберите другую должность в том же отделе.</p>':
      !s.account?'<p>В демо один профиль браузера считается одним участником.</p>':''}
    ${s.experts.error?'<p role="status">Обновить сводку не удалось. Данные могут быть устаревшими.</p>':''}
    ${rows.map(card).join('')}
    <div class="row">${btn('xp-gap-report','Сообщить о пробеле','Plus','button')}
    ${btn('xp-gap-auto',enabled?'Остановить учёт неизвестных тем':'Настроить учёт неизвестных тем','ShieldCheck','plain')}</div>
    ${enabled?'<small>Учёт включён для этого отдела до обновления страницы.</small>':''}
  </section>`
}

// Согласие на отправку вопроса и согласие на учёт темы независимы.
// Личный текст остаётся в диалоге и очереди. В сводку идёт отдельное событие.
export function installGapFlow({s,notice,modal,post,render,refresh,read,write,expert}) {
  const state=s.experts
  state.gapAuto=new Set()
  const scope=()=>JSON.stringify([s.thread.dept,s.thread.role,s.thread.mode])
  const localKey=()=> 'happy-legacy:memory-gaps:1:'+s.thread.dept
  let preview,revision=0
  function localData() {
    const dept=s.thread.dept,roles=findDept(dept).roles
    const data=read(localKey(),{})
    const valid=row=>row?.dept===dept && !!gapTopic(row.code)
    const profile=index=>'demo-'+String(index+1)
    const profiles=roles.map((_,n)=>profile(n))
    const signals=[],assignments=[]
    if(Array.isArray(data?.signals))for(const r of data.signals.slice(0,200)){
      if(valid(r) && profiles.includes(r.actor) && Number.isSafeInteger(r.seen) && r.seen>=Date.now()-gapRetention &&
          !signals.some(v=>v.code===r.code && v.actor===r.actor))signals.push(r)
    }
    if(Array.isArray(data?.assignments))for(const a of data.assignments.slice(0,100)){
      if(valid(a) && profiles.includes(a.owner) && !assignments.some(v=>v.code===a.code))assignments.push(a)
    }
    return {dept,signals,assignments,actor:()=>profile(Math.max(0,roles.indexOf(s.thread.role))),expert:expert(s),
      records:s.state.records||[],cards:toKnowledge(s.state.records,dept)}
  }
  state.gapRows=()=>s.status.local ? gapSummary(localData()) : (state.gaps||[]).filter(r=>r.dept===s.thread.dept)
  function reset(){
    state.gaps=[]
    preview=null
    revision++
  }
  async function change(values){
    if(!experienceEnabled(s))throw Error('Для работы с пробелами нужен сервер 0.10.')
    const {dept,mode}=s.thread
    const data={dept,mode,...values,confirmed:true}
    if(s.status.local){
      const local=localData()
      const rows=gapSummary(local)
      const publication=local.records.find(r=>r.dept===dept && r.gap===data.code && r.status==='published')?.id
      const actor=local.actor(),change=gapChange({dept,actor,expert:local.expert,rows,data,publication})
      let {signals,assignments}=local
      const same=r=>r.code===data.code && r.actor===actor
      if(change.signal)signals=[...signals.filter(r=>!same(r)),change.signal]
      if(change.vote)signals=signals.map(r=>same(r)?{...r,...change.vote}:r)
      if(change.take)assignments.push(change.take)
      if(change.release)assignments=assignments.filter(r=>r.code!==data.code)
      if(!write(localKey(),{signals,assignments}))throw Error('Сводка не сохранена. Проверьте доступ к хранилищу браузера.')
    }else{
      const current=scope(),req=++revision
      const result=await post('expert',data)
      if(req!==revision || scope()!==current)return false
      state.gaps=result.gaps
    }
    return true
  }
  const signal=(code,source)=>change({action:'gap-signal',code,source})
  state.observeMissing=(message,question)=>{
    if(!experienceEnabled(s) || !state.gapAuto.has(consentKey(s)) || !message?.missing ||
      message.role!=='assistant' || message.media || message.privateSource || message.note ||
      message.brief || message.lesson || message.curious || message.branchCell || message.stepReply ||
      s.thread.branch || s.thread.study)return
    const code=gapCode(question)
    if(code)signal(code,'missing').then(ok=>{
      if(ok)notice('В сводке учтена тема «'+gapTopic(code).title+'». Управление в разделе «Предложения по улучшению».')
    }).catch(()=>notice('Учесть тему в сводке не удалось. Повторите вручную.'))
  }
  async function action(act,id){
    if(!experienceEnabled(s))return
    if(act==='xp-gap-refresh'){
      if(!s.status.local)await refresh()
      else render()
      return
    }
    if(act==='xp-gap-auto' && state.gapAuto.has(consentKey(s))){
      state.gapAuto.delete(consentKey(s))
      render()
      return notice('Учёт новых неизвестных тем остановлен.')
    }
    const row=state.gapRows().find(r=>r.code===id)
    const topic=gapTopic(id)
    const text=act==='xp-gap-report' && id!==''?s.thread.messages[Number(id)-1]?.text:''
    const local=s.status.local
    const where=local?'Данные останутся в этом браузере.':'На сервер портала уйдут отдел, режим, код темы и тип обращения.'
    const privacy=`<p>${where} Для подсчёта разных участников используется метка профиля на срок до 30 дней. В сводке нет текста вопроса, имён и файлов.</p>`
    let title,body,label
    if(act==='xp-gap-report'){
      title='Сообщить о пробеле'
      body=topicSelect(gapCode(text),true)+privacy
      label='Учесть тему'
    }else if(act==='xp-gap-auto'){
      title='Учитывать неизвестные темы'
      body=`<p>До обновления страницы учитывать новые вопросы чата без ответа в этом отделе. Передача происходит автоматически, только когда распознана одна тема из списка.</p>
        <details><summary>Какие темы распознаются</summary><p>${gapTopics.map(t=>t.title).join(' · ')}</p></details>${privacy}`
      label='Включить учёт'
    }else if(row && topic){
      title=topic.title
      if(act==='xp-gap-vote' && row.mine && row.publication){
        body=`<p>Удалось ли решить задачу по этой версии инструкции? В сводке появится ваша оценка без текста ответа.</p>
          <label class="inline"><input type="radio" name="response" value="yes" required>Да, получилось</label>
          <label class="inline"><input type="radio" name="response" value="no" required>Нужна доработка</label>`
        label='Записать оценку'
      }else if(act==='xp-gap-take' && expert(s)){
        body='<p>Вы будете отвечать за подготовку инструкции. Другим экспертам отдела виден короткий код ответственного.</p>'
        label='Взять в работу'
      }else if(act==='xp-gap-release' && row.mineToWrite){
        body='<p>Инструкцию сможет подготовить другой эксперт отдела.</p>'
        label='Освободить задачу'
      }
    }
    if(!label)return
    preview={scope:scope(),act,code:id,edition:row?.publication}
    modal(title,`<form id="xp-gap-confirm" class="ex-form"><p>Отдел · ${e(findDept(s.thread.dept).name)}</p>${body}
      <label class="inline"><input name="confirm" required type="checkbox" value="yes">Подтверждаю выбор</label>
      <div class="row"><button class="primary" type="submit">${label}</button>${btn('close','Отмена')}</div></form>`)
  }
  async function submit(data){
    if(!preview || preview.scope!==scope() || data.confirm!=='yes' || !experienceEnabled(s))return
    const {act,code,edition}=preview
    s.busy=true
    try{
      let ok=true
      if(act==='xp-gap-auto')state.gapAuto.add(consentKey(s))
      else if(act==='xp-gap-report')ok=await signal(data.gap,'missing')
      else if(act==='xp-gap-vote')ok=await change({action:'gap-vote',code,edition,response:data.response})
      else ok=await change({action:act.slice(3),code})
      if(ok){
        preview=null
        document.querySelector('#dialog').close()
        render()
        notice(act==='xp-gap-auto'?'Учёт новых неизвестных тем включён.':'Сводка обновлена. Откройте «Предложения по улучшению», чтобы видеть результат.')
      }
    }finally{s.busy=false}
  }
  return {action,submit,signal,reset}
}
