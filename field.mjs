import { e } from './views.mjs'
import { getTopic,findDept } from './mentor.mjs'
import { outdatedSource } from './trust.mjs'
import { causes } from './obstacles.mjs'
import { labs,roleLab } from './field-cases.mjs'
import { checkEvent,day } from './field-log.mjs'
import { b,row,ok,select,block,info,date } from './field-ui.mjs'
import { installTeam } from './field-team.mjs'
import { installReport } from './field-report.mjs'
import { installPractice } from './field-practice.mjs'

const blank=()=>({pins:[],drills:{},events:[],fixes:[],returns:{},versions:{},share:false,minutes:10})
const storageKey='happy:shift-11'
const safeId=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x)
export function restoreShift(raw){
  const next=blank()
  if(!raw||typeof raw!=='object')return next
  const list=a=>Array.isArray(a)?a.filter(x=>x&&typeof x==='object'):[]
  next.minutes=[5,10,20,30].includes(raw.minutes)?raw.minutes:10
  next.share=raw.share===true
  for(const kind of Object.keys(labs)){
    const value=raw.drills?.[kind]
    if(Number.isSafeInteger(value?.index)&&value.index>=0&&Array.isArray(value.seen)){
      next.drills[kind]={index:value.index,completed:value.index,seen:value.seen.filter(x=>typeof x==='string').slice(0,80),tried:!!value.tried,hint:!!value.hint}
    }
  }
  for(const x of list(raw.events).slice(0,600)){
    try{
      const {id,level,subject,time}=x
      if(Number.isSafeInteger(time)&&time>=Date.now()-day*30&&time<=Date.now())next.events.push({...checkEvent({id,level,subject}),time})
    }catch{}
  }
  next.fixes=list(raw.fixes).filter(r=>Object.hasOwn(causes,r.subject)&&Number.isSafeInteger(r.time)&&Number.isInteger(r.days)).slice(0,8)
  const valid=p=>p&&typeof p==='object'&&(Object.hasOwn(labs,p.lab)||safeId(p.thread)||safeId(p.uid)||safeId(p.lesson))
  next.pins=list(raw.pins).filter(p=>safeId(p.id)&&valid(p)&&Number.isSafeInteger(p.at)).slice(0,24)
  next.returns=Object.fromEntries(Object.entries(raw.returns||{}).filter(([id,p])=>safeId(id)&&valid(p)).slice(-90))
  next.versions=Object.fromEntries(Object.entries(raw.versions||{}).filter(([id,v])=>safeId(id)&&Number.isSafeInteger(v?.version)&&Array.isArray(v.hashes)).slice(-200))
  return next
}
export function installField(ctx){
  const {s,modal,notice,openThread,remember,render,pilot,mastery,action,refresh}=ctx
  let cache={},loaded=false,scope='',tab='plan',pending=null,planned=null,working=false
  const close=()=>document.getElementById('dialog')?.close()
  function state(){
    if(!loaded){
      loaded=true
      try{
        const data=s.prefs.history&&JSON.parse((ctx.storage||localStorage).getItem(storageKey))
        if(data&&typeof data==='object')for(const [k,v] of Object.entries(data))if(k.includes('|'))cache[k]=restoreShift(v)
      }catch{}
    }
    const key=s.thread.dept+'|'+s.thread.role
    if(key!==scope){
      if(scope){team.reset();practice.reset();report.reset();pending=planned=null;tab='plan'}
      scope=key
    }
    return cache[key]||=blank()
  }
  function save(){
    if(!s.prefs.history)return
    try{(ctx.storage||localStorage).setItem(storageKey,JSON.stringify(cache))}
    catch{notice('План смены доступен только в текущей вкладке.')}
  }
  function clear(){
    cache={};scope='';pending=planned=null;team.reset();practice.reset();report.reset()
    try{(ctx.storage||localStorage).removeItem(storageKey)}catch{}
  }
  const team=installTeam({...ctx,close})
  const report=installReport({...ctx,close,state,save,team})
  const practice=installPractice({...ctx,close,state,save,log:report.log,ask,plan})
  const tabs=()=>({plan:'На сегодня',practice:'Тренировки',team:'Передача ТЗ и работа в паре'+(team.received()?' · '+team.received():''),results:'Результаты',...(report.allowed()?{manager:'Руководитель'}:{})})
  function show(next){
    state()
    tab=Object.hasOwn(tabs(),next)?next:'plan'
    close()
    if(s.page!=='shift'){location.hash='shift';return}
    render()
    document.querySelector('#content')?.scrollTo(0,0)
    if(s.account)sync()
  }
  async function sync(draw=true){
    state()
    if(!s.account)return
    await Promise.all([team.load(),tab==='manager'?report.load():null])
    if(draw&&s.page==='shift'&&!document.activeElement?.closest('.fd form'))render()
  }
  function pinFor(n){
    const t=s.thread,m=t.messages[n]
    if(!m)return {thread:t.id}
    if(!m.shiftId){m.shiftId=crypto.randomUUID();remember()}
    return {thread:t.id,anchor:m.shiftId,step:m.revision?.step??m.context?.step??t.context?.step??0}
  }
  const threadFor=p=>[s.thread,...s.state.threads].find(t=>t.dept===s.thread.dept&&t.role===s.thread.role&&t.id===p.thread)
  const findMessage=(t,p)=>p.anchor?t?.messages.find(m=>m.shiftId===p.anchor):t?.messages.at(-1)
  function label(p){
    if(p.lab)return labs[p.lab]?.[0]
    if(p.uid)return mastery.dueList().find(x=>x.uid===p.uid)?.title
    if(p.lesson)return s.learn.recent().find(x=>x.id===p.lesson)?.lesson.title
    const m=findMessage(threadFor(p),p)
    if(!m)return
    if(m.revision)return 'ТЗ · '+(m.done?.length||0)+' из '+m.guide.steps.length+' · '+m.revision.draft.slice(0,62)
    const source=getTopic(m.source?.id,s.thread.dept,s.extra)
    return (outdatedSource(m.source,source)?'Проверить обновление':source?.title||causes[m.obstacle]?.[0]||'Диалог')+' · шаг '+(Number(p.step||0)+1)
  }
  function plan(p){
    planned=p
    modal('В план смены','<form class="fd" id="field-plan">'+info(label(p)||'Продолжить задачу')+
      select('delay','Когда вернуться',[[0,'В этой смене'],[5,'Через 5 минут'],[15,'Через 15 минут'],[30,'Через полчаса'],[60,'Через час'],[120,'Через два часа']])+
      '<small>Напоминание появится в открытой вкладке. Закрытая вкладка не присылает уведомлений.</small>'+ok('Добавить в план')+'</form>')
  }
  function insert(p,delay){
    const db=state(),id=p.id||crypto.randomUUID()
    const other=db.pins.filter(x=>x.id!==id&&!(x.anchor&&p.anchor===x.anchor||x.lab&&p.lab===x.lab||x.lesson&&p.lesson===x.lesson||x.uid&&p.uid===x.uid))
    db.pins=[{...p,id,at:Date.now()+delay*60000,remind:delay>0},...other].slice(0,24)
    save();close();if(s.page==='shift')render();notice('Добавлено в «Мою смену».')
  }
  function wake(){
    if(document.hidden||s.busy||document.getElementById('dialog')?.open)return
    const due=state().pins.filter(p=>p.remind&&p.at<=Date.now())
    if(!due.length)return
    for(const p of due)p.remind=false
    save();notice('Пора вернуться к задаче. Откройте «Мою смену».')
    if(s.page==='shift'&&tab==='plan')render()
  }
  async function resume(p){
    if(!p)return notice('Место возврата недоступно в текущем профиле.')
    close()
    if(p.lab)return practice.act('lab',p.lab)
    if(p.lesson){
      await action('ln-resume',p.lesson)
      if(s.learn.current()?.active?.id===p.lesson&&Number.isInteger(p.step))await action('ln-step',String(p.step))
      return
    }
    if(p.uid)return mastery.action(p.repeat?'ms-repeat':'ms-practice',p.uid)
    const t=threadFor(p),m=findMessage(t,p)
    if(!m)return notice('Диалог или шаг не сохранён. Откройте новый диалог.')
    if(m.source?.id&&!s.status.local)await refresh()
    const k=getTopic(m.source?.id,s.thread.dept,s.extra)
    if(outdatedSource(m.source,k)||s.fieldUnavailable&&(m.source?.casebook||m.source?.id?.startsWith?.('e-')))
      return notice('Источник отозван, изменён или недоступен. Сверьте материал в разделе «Память».')
    if(m.revision){
      m.revision.tab='plan';t.coach=m.revision.uid
      if(Number.isInteger(p.step)&&m.guide.steps[p.step])m.revision.step=p.step
    }else if(m.context&&k)t.context={...m.context}
    openThread(t)
    const anchor=safeId(m.shiftId)&&document.querySelector('[data-shift-anchor="'+m.shiftId+'"]')?.closest('article')
    if(anchor)anchor.scrollIntoView({block:'start'})
    if(anchor){anchor.tabIndex=-1;anchor.focus({preventScroll:true})}
  }
  function ask(target,question){
    const {n,lab,uid,lesson}=target
    pending=lesson?{lesson,step:s.learn.current()?.active?.step}:lab?{lab}:uid?{uid}:pinFor(n)
    const name=lesson?'Задание в уроке':lab?labs[lab]?.[0]:uid?'Самостоятельная практика':s.thread.messages[n]?.revision?'Выполнение ТЗ · шаг '+(pending.step+1):causes[target.code]?.[0]
    pilot.prepare({task:name||'Уточнить рабочий шаг',attempt:'',expected:'Уточнить правильный порядок действий',question})
  }
  function rememberQuestion(id){
    if(!id)return
    const db=state()
    db.returns[id]=pending||pinFor(s.thread.messages.length-1)
    pending=null;save()
  }
  function chat(m,n){
    if(s.thread.branch||m.media||m.note||m.brief||m.branchCell)return ''
    const kind=roleLab(s.thread.dept),code=Object.hasOwn(causes,m.obstacle)?m.obstacle:''
    return '<div class="fd fd-tools" data-shift-anchor="'+e(m.shiftId)+'">'+
      (code?'<strong>'+e(causes[code][0])+'</strong>'+row(b('cause',causes[code][1],code+'|'+n,'button'),b('ask','Подготовить вопрос',code+'|'+n,'plain')):'')+
      '<details><summary>Что мешает? · Проверить условия · В план</summary>'+
      row(b('causes','Выбрать причину',n),b('ready','Хватает ли данных?',kind),b('lab','Когда остановиться','stop'),b('pin','В план смены',n,'plain','Clock3'))+'</details></div>'
  }
  function handoff(m,n){
    const h=m.handoff
    return '<div class="fd fd-tools" data-shift-anchor="'+e(m.shiftId)+'">'+(h?block('Сведения при передаче',
      [['Готово',h.outcome],['Осталось',h.blocker],['Дальше',h.next],['Срок',h.deadline]].map(([k,v])=>v?'<p><b>'+k+' · </b>'+e(v)+'</p>':'').join('')+'<small>Проверьте переданные отметки до продолжения.</small>'):'')+
      row(s.rooms?'<button type="button" class="primary" data-act="rm-new" data-value="brief-'+Number(n)+'">В пространство</button>':'',b('pass','Передать ТЗ',n,'button','Share2'),h?.version&&s.account&&!h.finished?b('back','Обновить прогресс',n,'button','RefreshCw'):'',
        b('pin','В план',n,'plain','Clock3'),b('ask','Задать вопрос','data|'+n,'plain'))+'</div>'
  }
  function planView(){
    const db=state(),pins=[...db.pins].sort((a,b)=>a.at-b.at)
    const due=mastery.dueList().filter(r=>r.dueAt&&r.dueAt<=Date.now())
    const unfinished=s.learn.recent().filter(r=>!r.finished)
    const t=s.thread,role=roleLab(t.dept),pinned=pins.filter(p=>p.at<=Date.now())
    const recent=t.messages.findLast(m=>m.revision&&!m.branchCell)
    const tasks=recent&&recent.done?.length!==recent.guide.steps.length&&!t.branch
    const answered=(s.experts.mine||[]).filter(q=>q.answer&&db.returns[q.id])
    const next=answered.length?['return','К ответу эксперта',answered[0].id]:pinned.length?['resume','К запланированному шагу',pinned[0].id]:
      due.length?['repeat','Повторить навык',due[0].uid]:tasks?['current','Продолжить ТЗ',t.messages.indexOf(recent)]:
      unfinished.length&&db.minutes>=10?['lesson','Продолжить урок',unfinished[0].id]:['lab',labs[role][0],role]
    const slot=(heading,body,actions)=>`<article class="fd-line"><div><small>${e(heading)}</small><b>${e(body)}</b></div>${actions}</article>`
    return `<section class="fd-hero"><div><small>${e(findDept(t.dept).name)} · ${e(t.role)}</small><h2>Следующее действие</h2>
      <p>${answered.length?'Есть ответы эксперта. Вернитесь к своему шагу.':pinned.length?'Пора продолжить отложенную работу.':due.length?'Есть навык для самостоятельного повтора.':tasks?'У вас есть незавершённое задание.':db.minutes===5?'Начните с одного короткого примера.':'Разберите задачу по роли и проверьте себя на новых данных.'}</p>
      ${row(b(...next,'primary','ArrowRight'),b('tab','Передать ТЗ','team','button','Users'))}</div>
      <div><small>Сколько есть времени?</small>${row(...[5,10,20,30].map(v=>b('minutes',v+' мин',v,v===db.minutes?'primary':'button')))}</div></section>`+
      (pins.length?block('В плане · '+pins.length,pins.map(p=>slot(p.at>Date.now()?'Вернуться '+date(p.at):'Доступно сейчас',label(p)||'Шаг недоступен в этом профиле',
        row(b('resume','Открыть',p.id),b('delay','Позже',p.id,'plain'),b('drop','Снять',p.id,'plain')))).join(''),'Clock3'):'')+
      (answered.length?block('Эксперт ответил',answered.map(q=>slot('Проверьте ответ в диалоге',q.question,row(b('return','К шагу',q.id),b('read','Разобрался',q.id,'plain')))).join(''),'Users'):'')+
      block('Продолжить работу',
        (tasks?slot('ТЗ · готово '+(recent.done?.length||0)+' из '+recent.guide.steps.length,recent.guide.steps[recent.revision.step],b('current','К плану',t.messages.indexOf(recent))):'')+
        due.slice(0,3).map(r=>slot('Пора повторить',r.title,b('repeat','Повторить',r.uid))).join('')+
        unfinished.slice(0,3).map(r=>slot('Урок · '+(r.step===3?'практика':'шаг '+(r.step+1)),r.lesson.title,row(b('lesson','Открыть',r.id),b('pin-lesson','В план',r.id,'plain')))).join('')+
        (!tasks&&!due.length&&!unfinished.length?'<p>Здесь появятся прерванные уроки и задания на повторение.</p>':'')+
        row(b('tab','Выбрать тренировку','practice','button','Target'),b('causes','Не могу продолжить','','plain')),'ListChecks')+
      (db.minutes>=20?block('План на '+db.minutes+' минут','<p>5 мин · сверить условие. 10 мин · решить задачу. 5 мин · объяснить решение коллеге.'+(db.minutes===30?' Ещё 10 мин · поменяться ролями и сравнить выводы.':'')+'</p>'+b('pair','Объяснить коллеге','coach','button','Users')):'')+
      report.changes()
  }
  function page(){
    state()
    const options=tabs()
    if(!options[tab])tab='plan'
    return `<div class="fd fd-shell"><div class="rm-between"><h1>План смены</h1><button type="button" class="button" data-act="rm-home">Совместная работа</button></div>
      <div class="fd-tabs" aria-label="Разделы смены">${Object.entries(options).map(([v,t])=>`<button type="button" class="plain" data-act="field-tab" data-value="${v}" aria-pressed="${v===tab}">${e(t)}</button>`).join('')}</div>
      ${!s.prefs.history?info('История выключена. План и результаты доступны временно в этой вкладке.'):''}
      ${({plan:planView,practice:practice.board,team:team.panel,results:report.personal,manager:report.manager})[tab]()}</div>`
  }
  async function act(key,id){
    state()
    const db=state(),p=db.pins.find(x=>x.id===id)
    switch(key){
      case 'tab':return show(id)
      case 'cancel':return close()
      case 'explain':return team.explain(practice.example())
      case 'minutes':db.minutes=Number(id);save();return render()
      case 'pin':return plan(pinFor(id))
      case 'ask-lesson':return ask({lesson:id},'Как проверить этот шаг урока на другом примере?')
      case 'pin-lesson':return plan({lesson:id,step:s.learn.recent().find(r=>r.id===id)?.step})
      case 'drop':db.pins=db.pins.filter(x=>x.id!==id);save();return render()
      case 'delay':return p&&plan(p)
      case 'resume':return resume(p)
      case 'current':return resume(pinFor(id))
      case 'lesson':return resume({lesson:id})
      case 'repeat':return resume({uid:id,repeat:true})
      case 'doubt':return ask({uid:id},'Как проверить спорное условие в этом упражнении?')
      case 'read':delete db.returns[id];save();return render()
      case 'return':{
        const q=s.experts.mine.find(q=>q.id===id&&q.answer)
        if(!q)return notice('Обновите список вопросов.')
        const dest=db.returns[id]||{thread:q.thread}
        if(s.page==='chat')return resume(dest)
        return modal('Ответ эксперта','<div class="fd">'+info(q.answer)+'<p>Сверьте с действующим регламентом.</p>'+b('continue','Вернуться к шагу',id,'primary')+'</div>')
      }
      case 'continue':return resume(db.returns[id])
      case 'diff':return report.diff(id)
      case 'fix':return report.edit(id)
      case 'report':await report.load();return render()
    }
    if(['lab','retry','hint','causes','cause','ready','recheck','ask','ask-lab','later','pin-lab'].includes(key))return practice.act(key,id)
    return team.act(key,id)
  }
  async function submit(form,data){
    if(form.id==='field-plan'&&planned)return insert(planned,Number(data.delay))
    if(['field-solve','field-signal','field-ready'].includes(form.id))return practice.submit(form,data)
    if(['field-diff','field-fix','field-sharing'].includes(form.id))return report.submit(form,data)
    return team.submit(form,data)
  }
  async function guard(fn){
    if(working)return
    working=true
    try{return await fn()}
    catch(err){
      if(err instanceof SyntaxError)return notice('Файл повреждён или имеет другой формат. Запросите экспорт ТЗ.')
      if(err instanceof TypeError)return notice('Проверьте заполнение полей, формат файла и наличие личных данных или ссылок.')
      throw err
    }finally{working=false}
  }
  function progress(event){
    if(!event||event.private||event.origin==='import'||event.status==='expert'||s.thread.branch)return
    report.log(event.helped||event.missed?'supported':event.verified?'checked':'self','lesson')
  }
  setInterval(wake,20000)
  return s.field={calendar:()=>state().pins.map(p=>({id:p.id,at:p.at,title:label(p)})),page,chat,handoff,rememberQuestion,clear,progress,sync,
    cancelQuestion(){pending=null},action:(name,id)=>guard(()=>act(name.slice(6),id)),submit:(form,data)=>guard(()=>submit(form,data))}
}
