import { e, btn } from './views.mjs'
import { icon as i } from './icons.mjs'
import { findDept } from './mentor.mjs'
import { revisionOwner, pending } from './revision.mjs'
import { drillsFor, skillDrill } from './skill-drills.mjs'
import { personal, profileKey, stageFor, advance, milestones, hintNames } from './growth.mjs'
import { transferSummary, transferTask, recordTransfer } from './repeat-task.mjs'
import { learnProgress } from './learn-view.mjs'

const icons={role:'BriefcaseBusiness',brief:'FileText',verify:'ClipboardCheck'}
const labels={role:'Работа по должности',brief:'Постановка задачи',verify:'Самопроверка'}
const success={solo:'С первой попытки',help:'С подсказкой',retry:'После повтора'}
const cap=(id,row)=>hintNames[stageFor(row[id],row.fixed)]
// Округление вверх не обещает открыть задание на несколько секунд раньше.
const dueDate=time=>new Date(Math.ceil(time/60000)*60000).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})
function transferPanel(profile,row,now=Date.now()){
  const {skills}=transferSummary(profile,row,now)
  if(!skills.length)return ''
  return `<section class="tf-panel" aria-labelledby="tf-title">
    <h2 id="tf-title">Самостоятельная задача</h2>
    <p>Введите ответ и свой расчёт. Через 24 часа проверьте себя на других данных. Результат по каждой теме учитывается отдельно.</p>
    <div class="tf-tiles">${skills.map(t=>{
      const wait=t.dueAt>now
      const status=t.confirmed?'Самостоятельный повтор выполнен':t.repeatSolved?'Нужна ещё одна попытка':t.solved?'Первая задача решена':t.missed||t.helped?'Тренировка с поддержкой':'Новая тема'
      const action=wait?'О повторении':t.missed||t.helped?'Продолжить':t.solved?'Повторить':'Решить'
      return `<article class="tf-tile">
        <div><h3>${e(t.title)}</h3>
          <strong class="${t.confirmed?'tf-ok':''}">${status}</strong>
          ${t.repeatSolved?`<small>Повторено без помощи · ${t.repeatSolo} из ${t.repeatSolved}</small>`:''}
          ${wait?`<small>Новый пример · ${e(dueDate(t.dueAt))}</small>`:t.solved?'<small class="tf-ok">Новый пример доступен</small>':''}
        </div>
        ${btn('skill-transfer',action,wait?'CircleHelp':'ArrowRight',wait?'plain':'button sk-start',t.id,`aria-label="${action} · ${e(t.title)}"`)}
      </article>`
    }).join('')}</div>
  </section>`
}
function path(skill,row){
  const {id,title,description}=skill
  const t=row[id],rank=stageFor(t,row.fixed)
  const next=milestones[rank]
  const bar=Array.from({length:10},(_,k)=>`<span class="${k<t.series?'complete':''} ${milestones.includes(k+1)?'mark':''}"></span>`).join('')
  const status=t.wrong?'Разберите ошибку':t.helped?'Открыта подсказка':row.fixed?'Полный разбор включён':next?'Подряд без помощи · '+t.series+' из '+next:'10 подряд · помощь по запросу'
  return `<article class="sk-row ${id}">
    <div class="sk-node">${i(icons[id],23)}</div>
    <div class="sk-goal"><div class="learn-label">${labels[id]}</div><h3>${e(title)}</h3><p>${e(description)}</p>
      <span class="sk-stats">${t.solved?'Решено '+t.solved+' · самостоятельно '+t.solo:'Первое задание впереди'}</span>
    </div>
    <div class="sk-support">
      <b>${cap(id,row)}</b>
      <div class="sk-bar" role="img" aria-label="Последняя серия самостоятельных решений ${t.series} из 10">${bar}</div>
      <small>${status}</small>
    </div>
    ${btn('skill-start',t.wrong||t.helped?'Продолжить':'Практика','ArrowRight','button sk-start',id,`aria-label="Практика · ${e(title)}"`)}
  </article>`
}
export function nextPractice(s,skills){
  const row=personal(s)
  const interrupted=skills.find(k=>row[k.id].wrong||row[k.id].helped)
  if(interrupted)return {id:interrupted.id,reason:'Вы остановились на задаче «'+interrupted.title+'». Подсказка сохранена.'}
  if(s.work?.report?.items.some(x=>x.status==='missing'))return {id:'verify',reason:'В последней проверке были пропуски. Попробуйте найти расхождение на другом примере.'}
  const brief=revisionOwner(s.thread)
  if(brief&&pending(brief.r).some(q=>q.blocking))return {id:'brief',reason:'В ТЗ остались вопросы до старта. Потренируйтесь замечать недостающие условия.'}
  const repeat=skills.find(k=>['help','retry'].includes(row[k.id].recent.at(-1)))
  if(repeat)return {id:repeat.id,reason:'Попробуйте ещё одну задачу по теме «'+repeat.title+'». В прошлый раз пригодилась помощь.'}
}
export function skillMap(s){
  const row=personal(s),skills=drillsFor(s.thread)
  const total=key=>skills.reduce((sum,k)=>sum+row[k.id][key],0)
  const next=nextPractice(s,skills)
  return `<div class="sub learn sk-page">
    <div class="learn-label">${i('UserRound',16)} ${e(findDept(s.thread.dept).name)} · ${e(s.thread.role)}</div>
    <div class="between learn-title"><h1>Карта навыков</h1>${btn('skill-info','Как устроена карта','CircleHelp','plain')}</div>
    <p class="learn-lead">Решайте короткие задачи по своей работе. Верный ответ с первой попытки без подсказки считается самостоятельным.</p>
    <section class="sk-score" aria-label="Моя практика">
      <div><b>${total('solo')}<em> / ${total('solved')}</em></b><span>Без помощи в задачах с выбором</span></div>
      <div><b>${row.checks}</b><span>Проверок работы</span></div>
      <div><b>${row.lessons}</b><span>Упражнений из уроков</span></div>
    </section>
    ${s.career?.panel?.()||''}
    ${learnProgress(s)}
    ${s.mastery?.panel?.()||''}
    ${transferPanel(s.thread,row)}
    ${next?`<div class="sk-recommend"><span>${e(next.reason)}</span>${btn('skill-start','Продолжить практику','ArrowRight','plain',next.id)}</div>`:''}
    <h2 class="tf-drills-title">Задачи с выбором ответа</h2>
    <div class="sk-track">${skills.map(k=>path(k,row)).join('')}</div>
    <label class="sk-switch"><input type="checkbox" id="sk-fixed" ${row.fixed?'checked':''}><span><b>Всегда показывать подсказки полностью</b>
      <small>Иначе после 3, 6 и 10 самостоятельных решений подряд часть пояснений сворачивается. При затруднении полный разбор возвращается. В задаче со своим расчётом подсказку всегда открываете вы.</small></span></label>
    <div class="learn-foot"><span>${i('Lock',15)} ${s.progressTemporary?'Только до закрытия вкладки':s.account?.progressId?'Числовые результаты сохранятся в этом браузере после выхода':'Личная карта в этом браузере'} · Учебная практика</span>
      ${btn('skill-reset','Сбросить карту','RotateCcw','plain')}</div>
  </div>`
}

const stepHints=[
  'Сначала выделите цель, затем сравните условия. Перед выбором проверьте, что учли все ограничения.',
  'Сравните варианты со всеми условиями задачи.',
  'Что здесь важно проверить?',
  ''
]
export function installSkills({s,modal,render,notice,growth,onTransfer}){
  let active
  function redraw(){
    if(s.page==='skills')render()
  }
  function openTransfer(id){
    growth.sync()
    const profile=s.thread,row=personal(s),key=profileKey(profile)
    const task=transferTask(profile,row,id)
    const back=btn('skill-map','К карте','Route','button')
    if(!task){
      const item=transferSummary(profile,row).skills.find(t=>t.id===id)
      if(!item?.dueAt)return notice('Проверьте должность и откройте карту заново.')
      return modal(item.title,`<p>Следующая самостоятельная задача откроется ${e(dueDate(item.dueAt))} по местному времени. Вернитесь к этой карточке и решите новый пример без подсказки.</p>
        <p>Пока можно потренироваться на задачах с выбором ответа. Их результаты учитываются отдельно.</p>
        <div class="row">${btn('skill-start','Практика','ArrowRight','primary',id==='check'?'verify':'role')}${back}</div>`)
    }
    modal(task.title,`<form id="tf-form" class="sk-drill" autocomplete="off">
      <div class="learn-label">${i('GraduationCap',17)} ${task.solved?'Повторение на других данных':'Первая задача'} · ${e(profile.role)}</div>
      <p class="sk-case">${e(task.text)}</p>
      <h3>${e(task.question)}</h3>
      <label>${e(task.label)}<input name="answer" required inputmode="numeric" maxlength="4" placeholder="Целое число"></label>
      <label>Как вы посчитали?<textarea name="method" rows="2" required maxlength="180" aria-describedby="tf-method-note" placeholder="Запишите выражение с числами из условия"></textarea></label>
      <small id="tf-method-note">Подойдут знаки ×, * и −. Текст ответа и расчёт остаются в этом окне. В карте сохраняется только результат.</small>
      <div class="row"><button type="submit" class="primary">${i('Check',18)}Проверить расчёт</button>
        ${task.helped?'':'<button type="button" class="plain" id="tf-hint">'+i('Lightbulb',18)+'Подсказка</button>'}</div>
      <div class="sk-guide" tabindex="-1" ${task.helped?'':'hidden'}>${e(task.hint)}</div>
      <div class="sk-response" role="status" tabindex="-1" hidden></div>
      <small id="tf-effect">${task.missed||task.helped?'Это тренировка с поддержкой. Ранее подтверждённый результат сохранён.':'Для самостоятельного зачёта нужен верный расчёт с первой попытки без подсказки.'}</small>
    </form>`)
    const form=document.querySelector('#tf-form')
    const hint=form.querySelector('#tf-hint')
    function check(input){
      if(s.busy||key!==profileKey(s.thread)||s.thread!==profile||!form.isConnected)return
      const result=growth.change(current=>recordTransfer(profile,current,id,task.solved,input))
      if(!result){
        document.querySelector('#dialog').close()
        redraw()
        return notice('Задача изменилась в другой вкладке. Откройте её заново.')
      }
      const {outcome,message,event}=result
      if(event)redraw()
      if(success[outcome]){
        const info=transferSummary(profile,personal(s)).skills.find(t=>t.id===id)
        const verdict=outcome==='solo'&&task.solved?'Вы самостоятельно справились с новым примером.':'Верно '+success[outcome].toLowerCase()+'.'
        modal(task.title,`<div class="sk-drill"><div role="status" class="sk-response ok" tabindex="-1">
          <b>${verdict}</b><p>${e(message)}</p></div>
          <p>Следующий пример откроется ${e(dueDate(info.dueAt))} по местному времени.</p>
          <div class="row">${back}</div></div>`)
        document.querySelector('#dialog .sk-response').focus()
      }else{
        if(outcome==='hint')hint?.remove()
        const feedback=form.querySelector(outcome==='hint'?'.sk-guide':'.sk-response')
        feedback.textContent=message
        feedback.hidden=false
        feedback.focus()
        if(outcome!=='clarify')form.querySelector('#tf-effect').textContent='Это тренировка с поддержкой. Ранее подтверждённый результат сохранён.'
      }
      if(event)onTransfer?.(event)
    }
    hint?.addEventListener('click',()=>check({hint:true}))
    form.addEventListener('submit',ev=>{
      ev.preventDefault()
      ev.stopPropagation()
      check({answer:form.elements.answer.value,method:form.elements.method.value})
    })
  }
  function show(){
    const a=active
    const row=personal(s),now=row[a.id],d=a.drill
    const rank=stageFor(now,row.fixed)
    const good=!!a.done, feedback=a.done?success[a.done]:now.wrong?'Попробуйте ещё раз':''
    const options=d.options.map((option,j)=>{
      const state=good&&d.correct===j?'right':a.miss===j?'wrong':''
      return `<button type="button" class="sk-answer ${state}" data-act="skill-pick" data-value="${j}" ${good?'disabled':''}>
        <span>${state?i(state==='right'?'Check':'X',16):'АБВГ'[j]}</span>${e(option)}</button>`
    }).join('')
    const tip=now.helped||now.wrong?`<div class="sk-guide">${i('Lightbulb',18)}<span>${e(d.hint)}</span></div>`:
      `<div class="sk-offer"><span>${stepHints[rank]}</span>${btn('skill-hint','Подсказка','Lightbulb','plain')}</div>`
    modal(a.title,`<div class="sk-drill">
      <div class="learn-label">${i('GraduationCap',17)} Ситуация ${a.index+1} · ${e(s.thread.role)}</div>
      <p class="sk-case">${e(d.scenario)}</p>
      <h3>${e(d.prompt)}</h3>
      <div class="sk-options">${options}</div>
      ${feedback?`<div role="status" tabindex="-1" class="sk-response ${good?'ok':''}"><b>${feedback}</b><p>${good?e(d.explain):'Сверьте этот вариант с условием. Полная подсказка снова доступна.'}</p>
          ${good?`<small>${a.done==='solo'?'Самостоятельно подряд · '+now.series+(now.series===10?' и больше':''):'Учтено как практика. Следующая ситуация начнёт новую серию.'}</small>`:''}</div>`:''}
      ${good?`<div class="row">${btn('skill-next','Другая ситуация','ArrowRight','primary',a.id)}${btn('skill-map','К карте','Route','button')}</div>`:tip}
      ${!good&&!now.helped&&!now.wrong?'<small>Подсказку можно открыть в любой момент. Тогда задача зачтётся как практика с поддержкой.</small>':''}
    </div>`)
    const target=document.querySelector('.sk-response')||document.querySelector('.sk-guide')
    if(target){target.setAttribute('tabindex','-1');target.focus();target.scrollIntoView({block:'nearest'})}
  }
  function start(id){
    growth.sync()
    const info=drillsFor(s.thread).find(k=>k.id===id)
    if(!info)return
    const index=personal(s)[id].solved
    const drill=skillDrill(s.thread,id,index)
    if(!drill)return notice('Не удалось подобрать ситуацию. Проверьте рабочий профиль.')
    active={id,index,drill,title:info.title,key:profileKey(s.thread)}
    show()
  }
  function action(act,value){
    if(act==='skill-transfer')return openTransfer(value)
    if(act==='skill-info')return modal('Как устроена карта',`<p>Для каждой должности есть свои задачи. У каждого навыка отдельная серия из последних самостоятельных решений. Полная карта доступна только в этом браузере.</p>
      ${s.progressTemporary?'<p>Сохранение недоступно. После закрытия вкладки вы не сможете вернуться к запланированной задаче.</p>':s.account?.progressId?'<p>Чтобы повторить задачу после следующего входа, на устройстве остаются числовые показатели и дата повторения под кодом вашего профиля. Эти данные не зашифрованы. Можно сбросить их для текущей должности на карте.</p>':''}
      <h3>Как подтвердить самостоятельность</h3>
      <p>Введите число и запишите расчёт. Локальная проверка понимает короткие выражения и простые действия с числами. Непонятную запись можно уточнить без потери попытки. Спустя сутки решите другой пример на ту же тему с первой попытки без подсказки. У каждой темы свой срок повторения.</p>
      <h3>Когда становится меньше подсказок</h3>
      <p>Первые три ситуации сопровождаются подробным ориентиром. После 3 самостоятельных решений пояснения становятся короче, после 6 остаётся наводящий вопрос, после 10 подсказку можно открыть по кнопке.</p>
      <p>Подсказка раскрывает помощь для текущей задачи. После одной подсказки в задаче с выбором объём помощи на следующей задаче меняется максимум на одну ступень. Просьба пояснить ответ в чате сохраняет серию. Решённые задачи и самостоятельные повторения остаются на карте.</p>
      <h3>Что попадает в статистику</h3>
      <p>В серию идут только новые ситуации из практики, решённые с первой попытки. Проверки работы и упражнения из уроков видны отдельно. Галочки плана и результаты автоматической сверки на уровень помощи не влияют.</p>
      <p>Карта помогает учиться. Подтвердить квалификацию по ней нельзя.</p>${btn('close','Понятно','Check','primary')}`)
    if(act==='skill-reset')return modal('Сбросить карту навыков?',`<p>Для роли «${e(s.thread.role)}» удалятся результаты практики, счётчики проверок, карьерная цель, прогресс по маршруту и отметки об освоенных навыках. Подсказки снова станут подробными. Диалоги, памятки и другие роли сохранятся.</p><div class="row">${btn('skill-clear','Сбросить карту','Trash2','danger')+btn('close','Отмена')}</div>`)
    if(act==='skill-clear'){
      growth.change(()=>{delete s.progress[profileKey(s.thread)]})
      s.career?.clear(true)
      s.mastery?.resetRole?.()
      active=null
      document.querySelector('#dialog').close()
      return redraw()
    }
    if(act==='skill-start'||act==='skill-next')return start(value)
    if(act==='skill-map'){
      document.querySelector('#dialog').close()
      if(location.hash!=='#skills')location.hash='#skills'
      else redraw()
      return
    }
    const a=active
    if(!a||a.key!==profileKey(s.thread)||a.done||!['skill-hint','skill-pick'].includes(act))return
    const j=Number(value)
    if(act==='skill-pick'&&(!Number.isInteger(j)||j<0||j>=a.drill.options.length))return
    const event=act==='skill-hint'?'help':a.drill.correct===j?'correct':'wrong'
    const result=growth.change(row=>advance(row[a.id],event,a.index))
    if(!result){start(a.id);return notice('Результат изменился в другой вкладке. Открыта следующая ситуация.')}
    if(event==='correct')a.done=result
    if(event==='wrong')a.miss=j
    redraw()
    show()
  }
  return {action,fixed:value=>{growth.change(row=>{row.fixed=value});redraw();document.querySelector('#sk-fixed')?.focus()}}
}
