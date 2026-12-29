import { e, btn } from './views.mjs'
import { icon as i } from './icons.mjs'
import { departments, knowledge } from './knowledge.mjs'
import { lessons } from './learn-library.mjs'
import { profileKey } from './growth.mjs'
import { careerSkills } from './career-path.mjs'
import { reviewTask, assessReview } from './mastery-tasks.mjs'

const key='happy-legacy:mastery:1'
const day=86400000
const limit=128
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu.test(value)
const validDate=t=>Number.isSafeInteger(t)&&t>=0&&t<8640000000000000-8*day
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000
const labels={lesson:'Первое занятие',again:'Новое занятие',practice:'Тренировка',solo:'Самостоятельная проба',day:'Повтор через сутки',week:'Повтор через неделю'}
const lanes=['ms-practice','ms-repeat','ms-solo']
const catalog=new Map([
  ...[...knowledge,...Object.values(lessons),...careerSkills()].map(k=>[k.id,k]),
  ...Object.entries({
    duplicates:'Поиск и удаление дублей в Excel',simulator:'Сверка накладных в 1С',
    'mistake-trend':'Направление изменения','mistake-percent':'Проценты и процентные пункты',
    'mistake-equation':'Проверка расчёта','mistake-units':'Единицы измерения','mistake-bound':'Числовые условия ТЗ',
    'mistake-deadline':'Проверка срока','mistake-coverage':'Полнота ответа по ТЗ','mistake-proof':'Проверка по источнику'
  }).map(([id,title])=>[id,{id,title}])
])
const sourceAllowed=(source,dept)=>catalog.has(source)&&[undefined,'all',dept].includes(catalog.get(source).dept)
const personal=source=>source==='generated'||source==='custom'
const statusOf=(x,source)=>x.status==='expert'?'expert':x.verified===true&&!personal(source)?'verified':'self'
function mark(at,status,solo,helped=false,missed=false){
  return {at,status,solo:solo===true&&!helped&&!missed&&status!=='expert',helped,missed}
}
function cleanMark(x,source){
  if(!validDate(x?.at)||!['self','expert','verified'].includes(x.status)||personal(source)&&x.status==='verified')return
  return mark(x.at,x.status,x.solo,x.helped===true,x.missed===true)
}
const due=row=>row.passed.length===2?0:row.retryAt?row.retryAt+day:row.passed.length?row.passed[0].at+7*day:row.initial.at+day
const round=row=>row.passed.length?'week':'day'
// Признак изменения содержания, не способ авторизации. Закрытые источники
// по-прежнему проверяет архив по действующим правам перед каждой попыткой.
function revision(lesson){
  if(!lesson)return null
  const content=[lesson.id,lesson.version,lesson.title,lesson.practice,lesson.criteria,
    lesson.steps?.map(x=>[x.title,x.action,x.check]),lesson.quiz?.question,lesson.quiz?.choices]
  let hash=2166136261
  for(const char of JSON.stringify(content))hash=Math.imul(hash^char.codePointAt(0),16777619)
  return hash>>>0
}

// В хранилище только ссылка на учебный архив и отметки. Названия,
// условия, ключи заданий, текст ответа и объяснение сюда не попадают.
function restoreRow(x,dept){
  if(!x||!uuid(x.uid)||x.studyId!==''&&!uuid(x.studyId))return
  const {uid,studyId,source,retryAt,stamp}=x
  if(personal(source)?!studyId:!sourceAllowed(source,dept))return
  if(studyId?!Number.isSafeInteger(stamp)||stamp<0||stamp>4294967295:stamp!==null)return
  const initial=cleanMark(x.initial,source)
  if(!initial||!validDate(retryAt)||!Array.isArray(x.passed)||x.passed.length>2)return
  if(!Array.isArray(x.tries)||x.tries.length!==lanes.length||!x.tries.every(count)||x.tries[1]<x.passed.length)return
  if(!Array.isArray(x.flags)||x.flags.length!==lanes.length||!x.flags.every(v=>[0,1,2,3].includes(v)))return
  const row={uid,studyId,source,stamp,initial,retryAt:0,passed:[],tries:x.tries.slice(),flags:x.flags.slice(),history:[]}
  for(const raw of x.passed){
    const solved=cleanMark(raw,source)
    if(!solved?.solo||solved.at<due(row))return
    row.passed.push(solved)
  }
  if(retryAt&&(row.passed.length===2||retryAt<due(row)))return
  row.retryAt=retryAt
  if(Array.isArray(x.history))for(const raw of x.history.slice(-8)){
    const result=cleanMark(raw,source)
    if(result&&['again','day','week','practice','solo'].includes(raw.kind))row.history.push({...result,kind:raw.kind})
  }
  return row
}
function restore(raw){
  const boards={}
  let data
  try{data=JSON.parse(raw)}catch{return boards}
  for(const dept of departments)for(const role of dept.roles){
    const id=profileKey({dept:dept.id,role}),item=data?.[id]
    if(!Array.isArray(item?.rows))continue
    const seen=new Set(),rows=[]
    for(const x of item.rows.slice(0,limit)){
      const row=restoreRow(x,dept.id)
      if(!row||seen.has(row.uid))continue
      seen.add(row.uid)
      rows.push(row)
    }
    boards[id]={paused:item.paused===true,rows}
  }
  return boards
}

function summary({row,info}){
  const {id,title,topic}=info,{studyId,passed,tries,initial}=row
  const result=row.history.findLast(x=>['day','week','again'].includes(x.kind))||passed.at(-1)||initial
  return {id,title,topic,studyId,solo:result.solo,verified:result.status==='verified',status:result.status,
    stage:passed.length,dueAt:due(row),attempts:tries.reduce((sum,n)=>sum+n,0)}
}
const localTime=ms=>new Date(Math.ceil(ms/60000)*60000).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
function verdict(mark){
  const check=mark.status==='verified'?'Проверено по условию':mark.status==='expert'?'Нужна оценка эксперта':'Самопроверка'
  const note=mark.missed&&mark.helped?'с подсказкой и исправлением':mark.missed?'после исправления':mark.helped?'с подсказкой':mark.solo?'без подсказки':''
  return [check,note].filter(Boolean).join(' · ')
}
function schedule(row,now){
  const when=due(row)
  if(!when)return 'Оба повтора пройдены'
  return (row.retryAt?'Ещё одна попытка':labels[round(row)])+' · '+(now>=when?'можно начать':localTime(when))
}
const quickButton=({row,info})=>btn('ms-practice','Попробовать на других данных','RefreshCw','button',row.uid,
  'aria-label="Попробовать на других данных · '+e(info.title)+'"')
const soloButton=({row,info})=>btn('ms-solo','Попробовать без подсказок','Target','plain',row.uid,
  'aria-label="Попробовать без подсказок · '+e(info.title)+'"')
function tile(entry,now){
  const {row,info}=entry,ready=due(row)&&due(row)<=now
  const last=row.history.at(-1)
  const name=info.id==='generated'&&info.topic!==info.title?'<small>'+e(info.topic)+'</small>':''
  return '<article class="ms-row"><div class="ms-summary"><h3>'+e(info.title)+'</h3>'+name+
    '<strong class="'+(ready?'ms-ready':'')+'">'+e(schedule(row,now))+'</strong>'+
    '<small>'+(last?labels[last.kind]+' · ':'')+verdict(last||row.initial)+'</small></div>'+
    '<div class="row">'+(ready?btn('ms-repeat','Повторить','ArrowRight','primary',row.uid,'aria-label="Повторить · '+e(info.title)+'"'):'')+
    quickButton(entry)+btn('ms-history','История','History','plain',row.uid,'aria-label="История · '+e(info.title)+'"')+'</div></article>'
}
function unavailable(rows){
  if(!rows.length)return ''
  return '<details class="ms-archive"><summary>Устаревшие или недоступные уроки · '+rows.length+'</summary>'+
    '<p>Старые попытки остались в истории. Для актуальной версии пройдите урок заново.</p>'+
    rows.map(({row,info})=>'<div class="row"><small>'+e(localTime(row.initial.at))+' · '+e(info.warning)+'</small>'+
      btn('ms-history','История','History','plain',row.uid)+'</div>').join('')+'</details>'
}
function historyView({info,row},now){
  const events=[{kind:'lesson',...row.initial},...row.history]
  const state=info.warning?info.warning+'. Результаты прежней версии не учитываются в текущей проверке':schedule(row,now)
  return '<div class="ms-history"><p>'+e(state)+'. Время местное.</p>'+
    '<ol>'+events.reverse().map(x=>'<li><b>'+labels[x.kind]+' · '+e(localTime(x.at))+'</b><small>'+verdict(x)+'</small></li>').join('')+
    '</ol><small>Показаны первое занятие и до восьми последних попыток. Тексты решений не сохраняются здесь.</small>'+
    '<div class="row">'+(info.warning?'':soloButton({row,info}))+(info.warning?'':info.id==='simulator'?btn('sim-solo','Открыть симулятор 1С','Monitor'):
      info.lesson?btn('ln-resume','Открыть урок','GraduationCap','button',row.studyId)+
        (info.canRestart?btn('ms-lesson','Начать урок заново','RotateCcw','button',row.uid):''):'')+
    btn('close','Закрыть','','plain')+'</div></div>'
}
function fields(task,q,step){
  if(q.options)return '<fieldset><legend>'+e(q.question)+'</legend>'+q.options.map((option,n)=>
    '<label class="ms-choice"><input type="radio" name="answer" required value="'+n+'"><span>'+e(option)+'</span></label>').join('')+'</fieldset>'
  if(task.open)return '<label>'+e(q.question)+'<textarea name="answer" required rows="3" maxlength="700" placeholder="Напишите своими словами"></textarea></label>'+
    (step?'<div class="ms-criterion">Сверьте оба ответа с критерием урока. '+e(task.criterion)+'</div>'+
      '<label>Ваша оценка<select name="assessment" required><option value="">Выберите после сверки</option>'+
      '<option value="self">Сверил самостоятельно</option><option value="expert">Нужна оценка эксперта</option></select></label>'+
      '<small>Содержание ответа оцениваете вы. Эксперту ничего не отправится.</small>':'')
  return '<label>'+e(q.question)+'<input name="answer" inputmode="numeric" required maxlength="6" placeholder="Целое число"></label>'+
    (q.method?'<label>Как вы посчитали?<input name="method" required maxlength="80" placeholder="Одно действие с двумя числами"></label>'+
      '<small>Используйте уже уточнённые числа и знак +, − или ×.</small>':'')
}
function formView(active,task,flags,previous){
  const {step,token,kind}=active,q=task.steps[step]
  const lead=step?(task.open?'Теперь изменим условие.':'Первый ответ верный. Проверьте другой случай.'):''
  const guide=step&&flags
  return '<form id="ms-form" class="sk-drill ms-drill" autocomplete="off" data-token="'+token+'">'+
    '<div class="learn-label">'+i('GraduationCap',17)+labels[kind]+' · '+(step+1)+' из 2</div>'+
    (lead?'<b>'+lead+'</b>':'')+'<p class="sk-case">'+e(q.story||task.story)+'</p>'+
    (step&&task.open?'<details><summary>Ваш первый ответ</summary><p id="ms-previous">'+e(previous)+'</p></details>':'')+
    fields(task,q,step)+
    '<small>Только вымышленные данные. Ответ остаётся в этом окне.</small>'+
    '<div class="sk-guide" role="status" id="ms-tip" tabindex="-1" '+(guide?'':'hidden')+'>'+(guide?e(q.hint):'')+'</div>'+
    '<div class="row"><button class="primary" type="submit">'+(step?task.open?'Записать мою оценку':'Проверить решение':task.open?'Перейти ко второй части':'Проверить и продолжить')+'</button>'+
    (guide?'':btn('ms-hint',kind==='solo'?'Перейти к разбору с подсказкой':'Подсказка','Lightbulb','plain',token))+'</div>'+
    '<div class="sk-response" role="status" id="ms-feedback" tabindex="-1" hidden></div>'+
    '<small id="ms-support">'+effect(kind,flags)+'</small></form>'
}
function effect(kind,flags){
  const practice=kind==='practice'||kind==='solo'
  const note=practice?'Тренировка не сдвигает дату повтора.':'Для продвижения пройдите обе части с первой попытки без подсказки.'
  return flags?'С поддержкой. '+(practice?note:'Завершите обе части. Через сутки откроется новый пример для самостоятельной проверки.'):note
}

// Обновление одной вкладки перечитываем перед изменением во второй.
// Для закрытого сеанса запрещён переход с переданного хранилища на общее.
export function installMastery({s,storage,notice=()=>{},modal,render,onProgress,now=()=>Date.now()}){
  const account=s.account
  const storeKey=account?.progressId&&/^[a-f0-9]{32}$/u.test(account.progressId)?key+':'+account.progressId:key
  const permitted=()=>s.account===account&&(!account?.dept||s.thread.dept===account.dept)&&
    departments.some(d=>d.id===s.thread.dept&&d.roles.includes(s.thread.role))
  const enabled=()=>!!s.prefs?.history&&permitted()
  let raw,boards={},temporary=false,active,instant
  const close=()=>globalThis.document?.querySelector('#dialog')?.close()
  function sync(){
    if(temporary)return
    try{
      if(!account)storage??=globalThis.localStorage
      const value=storage.getItem(storeKey)
      if(value!==raw){raw=value;boards=restore(raw)}
    }catch{temporary=true}
  }
  function board(){
    if(!enabled())return
    sync()
    return boards[profileKey(s.thread)]??={paused:false,rows:[]}
  }
  function save(remove=false){
    try{
      if(!remove&&temporary)throw Error()
      const value=JSON.stringify(boards)
      if(!remove&&Object.keys(boards).length){storage.setItem(storeKey,value);raw=value}
      else{storage.removeItem(storeKey);raw=null}
    }catch{
      temporary=true
      notice(remove?'Не удалось удалить записи из хранилища браузера.':'Браузер не сохранил расписание. Продолжайте в этой вкладке.')
    }
  }
  function clear(remove=false){
    active=instant=undefined
    if(remove){sync();boards={};save(true)}
  }
  function clearLessons(){
    if(active?.studyId)active=undefined
    if(instant?.row.studyId)instant=undefined
    sync()
    for(const [id,board] of Object.entries(boards)){
      board.rows=board.rows.filter(row=>!row.studyId)
      if(!board.paused&&!board.rows.length)delete boards[id]
    }
    save()
  }
  function resetRole(){
    clear()
    if(!permitted())return
    sync()
    delete boards[profileKey(s.thread)]
    save()
  }
  function forget(studyId){
    if(!studyId)return
    if(instant?.row.studyId===studyId)instant=undefined
    const saved=board()
    if(!saved)return
    const row=saved.rows.find(item=>item.studyId===studyId)
    if(!row)return
    if(active?.uid===row.uid)active=undefined
    saved.rows=saved.rows.filter(item=>item!==row)
    save()
  }

  // Архив уроков сам проверяет отдел, срок действия памятки и публикацию.
  // Если материал исчез из архива, его содержание не восстанавливаем из карты.
  function resolve(rows,includeOld=false){
    if(!rows.length)return []
    const archive=new Map()
    if(rows.some(row=>row.studyId)){
      if(enabled())for(const item of s.learn?.recent?.()||[])archive.set(item.id,item)
      if(instant&&rows.includes(instant.row)){
        const current=s.learn?.current?.()?.active
        if(current?.finished&&current.id===instant.row.studyId)archive.set(current.id,current)
      }
    }
    const result=[]
    for(const row of rows){
      const study=archive.get(row.studyId)
      const lesson=study?.lesson
      const missing=!lesson||study.dept!==s.thread.dept||study.role!==s.thread.role||!study.finished
      if(row.studyId&&(missing||row.source!=='custom'&&lesson.id!==row.source||revision(lesson)!==row.stamp)){
        const warning=missing?'Урок недоступен':'Материал изменился'
        if(includeOld)result.push({row,info:{title:'Прежняя попытка',warning}})
        continue
      }
      const title=lesson?.title||catalog.get(row.source)?.title
      if(!title)continue
      const info={id:lesson?.id||row.source,title,topic:study?.topic||title,goal:study?.goal||'',tool:study?.tool||'',
        lesson,origin:study?.origin,private:!!lesson?.private||row.source==='custom',profile:s.thread}
      info.canRestart=!!lesson&&!info.private&&info.origin!=='import'&&enabled()&&!s.learn?.managed?.(row.studyId)&&!!s.learn?.restart
      result.push({row,info})
    }
    return result
  }
  function entries(includeInstant=false,includeOld=false){
    const saved=board()
    if(saved&&!saved.paused)return resolve(saved.rows,includeOld)
    if(includeInstant&&permitted()&&instant?.profile===s.thread)return resolve([instant.row])
    return []
  }
  const list=()=>entries().map(summary)
  function record(event){
    if(!permitted()||!event?.id)return
    const studyId=event.studyId||''
    if(studyId&&(!uuid(studyId)||!event.lesson))return
    const external=studyId&&event.lesson&&!catalog.has(event.id)&&event.id!=='generated'
    const source=event.private||event.lesson?.private||external?'custom':event.id
    if(personal(source)?!studyId:!sourceAllowed(source,s.thread.dept))return
    const initial=mark(now(),statusOf(event,source),event.solo,event.helped===true,event.missed===true)
    const saved=board()
    const stamp=studyId?revision(event.lesson):null
    const candidate={uid:crypto.randomUUID(),source,studyId,stamp,initial,retryAt:0,passed:[],tries:[0,0,0],flags:[0,0,0],history:[]}
    if(!saved||saved.paused){instant={profile:s.thread,row:candidate};return}
    const normalize=text=>String(text||'').trim().toLowerCase().replaceAll('ё','е').replace(/\s+/gu,' ')
    // Один и тот же id generated используется для разных онлайн- и импортированных уроков.
    const existing=studyId?resolve(saved.rows).find(({info,row})=>row.source===source&&row.stamp===stamp&&
      (row.studyId===studyId||!event.retryOf&&info.id===event.id&&normalize(info.topic)===normalize(event.topic)))?.row:
      saved.rows.find(row=>row.source===source&&!row.studyId)
    if(existing&&studyId&&existing.studyId===studyId)return
    const row=existing||candidate
    if(existing){
      row.history=[...row.history,{kind:'again',...initial}].slice(-8)
      if(studyId)row.studyId=studyId
    }
    saved.rows=[row,...saved.rows.filter(item=>item!==row)].slice(0,limit)
    save()
    return due(row)
  }

  function panel(){
    const saved=board()
    const all=saved&&!saved.paused?resolve(saved.rows,true):[]
    const rows=all.filter(item=>!item.info.warning).sort((a,b)=>(due(a.row)||Infinity)-(due(b.row)||Infinity))
    const time=now(),ready=rows.filter(({row})=>due(row)&&due(row)<=time).length
    const renderRows=items=>items.map(item=>tile(item,time)).join('')
    const location=temporary?'Браузер не сохранил расписание. Оно доступно в этой вкладке до перезагрузки.':
      account?'Расписание доступно до выхода из рабочего сеанса.':'Расписание хранится в этом браузере для выбранной должности.'
    return '<section class="ms-panel" aria-labelledby="ms-title"><div class="between"><h2 id="ms-title">Повторение навыков'+
      (ready?' <span>На сегодня · '+ready+'</span>':'')+'</h2>'+
      (saved?'<label class="inline"><input type="checkbox" id="ms-enabled" '+(saved.paused?'':'checked')+'>Планировать повторы</label>':'')+'</div>'+
      (!saved?'<p>История выключена. В конце урока можно сразу потренироваться без записи результата.</p>':
      saved.paused?'<p>Планирование выключено. Прежние даты сохранены, новые занятия в расписание не попадают.</p>':
        '<p>После урока вернитесь через 24 часа, после успешного повтора — через неделю. На других данных можно потренироваться сразу.</p>'+
        renderRows(rows.slice(0,3))+(rows.length>3?'<details><summary>Ещё тем · '+(rows.length-3)+'</summary>'+renderRows(rows.slice(3))+'</details>':'')+
        unavailable(all.filter(item=>item.info.warning))+
        '<small>'+e(location)+' Даты по местному времени. Учебная отметка не подтверждает квалификацию.</small>')+'</section>'
  }
  function quick(studyId){
    const item=entries(true,true).find(({row})=>row.studyId===studyId)
    if(item?.info.warning)return '<small>'+e(item.info.warning)+'. Пройдите актуальный урок заново.</small>'
    return item?quickButton(item)+soloButton(item):''
  }
  function change(field){
    if(field?.id!=='ms-enabled')return
    const saved=board()
    if(!saved)return
    clear()
    saved.paused=!field.checked
    save()
    render?.()
    globalThis.document?.querySelector('#ms-enabled')?.focus()
  }

  function resume(token){
    if(!active||active.token!==token||active.profile!==s.thread)return
    const entry=entries(true).find(item=>item.row.uid===active.uid)
    if(!entry)return
    const {row,info}=entry,{lane,serial}=active
    if(row.tries[lane]!==serial||row.studyId!==active.studyId||lane===1&&(!due(row)||due(row)>now()))return
    return {...entry,task:reviewTask(info,serial*4+lane),lane}
  }
  function expired(){
    active=undefined
    close()
    notice('Задача изменилась или материал больше недоступен. Откройте карту заново.')
  }
  function show(entry,previous=''){
    active.token=crypto.randomUUID()
    const {info,task,row,lane}=entry
    modal(info.title,formView(active,task,row.flags[lane],previous))
  }
  function feedback(entry,message,hint=false){
    const {row,lane}=entry,doc=globalThis.document
    const feedback=doc?.querySelector(hint?'#ms-tip':'#ms-feedback')
    const support=doc?.querySelector('#ms-support')
    if(support)support.textContent=effect(active.kind,row.flags[lane])
    if(feedback){
      feedback.textContent=message
      feedback.hidden=false
      feedback.focus()
    }
    return message
  }
  function flag({row,lane},bit){
    if(row.flags[lane]&bit)return
    row.flags[lane]|=bit
    if(instant?.row!==row)save()
  }
  function action(act,value){
    if(act==='ms-hint'){
      const entry=resume(value)
      if(!entry)return expired()
      flag(entry,1)
      return feedback(entry,entry.task.steps[active.step].hint,true)
    }
    const entry=entries(true,act==='ms-history').find(item=>item.row.uid===value)
    if(!entry)return expired()
    const {row,info}=entry
    if(act==='ms-history')return modal(info.title,historyView(entry,now()))
    if(act==='ms-lesson'){
      if(!info.canRestart)return notice('Для этой темы доступен только сохранённый урок.')
      return s.learn.restart(row.studyId)
    }
    const lane=lanes.indexOf(act)
    if(lane<0)return
    if(lane===1&&(!due(row)||now()<due(row)||instant?.row===row))return notice('Сейчас доступна тренировка на других данных.')
    const kind=['practice',round(row),'solo'][lane]
    active={uid:row.uid,studyId:row.studyId,profile:s.thread,lane,serial:row.tries[lane],kind,step:0}
    const next=resume()
    if(!next)return expired()
    show(next)
  }
  function finish(entry,status){
    const {row,info,lane}=entry,kind=active.kind
    active=undefined
    const result=mark(now(),status,true,!!(row.flags[lane]&1),!!(row.flags[lane]&2))
    row.tries[lane]++
    row.flags[lane]=0
    row.history=[...row.history,{kind,...result}].slice(-8)
    if(lane===1){
      if(result.solo){row.passed.push(result);row.retryAt=0}
      else row.retryAt=result.at
    }
    const paused=instant?.row===row
    if(!paused)save()
    if(s.page==='skills')render?.()
    const message=status==='expert'?'Обсудите спорное условие с экспертом отдела. Ответ ему не передавался.':
      status==='self'?'Вы сами сверили решение. Браузер не проверял его содержание.':
      result.solo?'Обе части решены с первой попытки без подсказок.':'Вы разобрали обе части с поддержкой. Такая попытка остаётся тренировкой.'
    modal(info.title,'<div class="sk-drill ms-drill"><div class="sk-response '+(status==='verified'?'ok':'sk-guide')+'" role="status" tabindex="-1" id="ms-result"><div><b>'+
      verdict(result)+'</b><p>'+message+'</p></div></div><p>'+
      (paused?'Запись повторов выключена. Тренировка доступна, пока открыт урок.':(lane===1?'':'Срок не изменился. ')+e(schedule(row,now()))+'.')+
      '</p><div class="row">'+quickButton(entry)+soloButton(entry)+(status==='expert'&&s.field?btn('field-doubt','Подготовить вопрос','Users','button',row.uid):'')+btn('close','Закрыть','','plain')+'</div></div>')
    globalThis.document?.querySelector('#ms-result')?.focus()
    if(!paused&&!info.private&&info.origin!=='import')onProgress?.({...summary(entry),status,solo:result.solo,
      verified:status==='verified',helped:result.helped||result.missed,missed:result.missed,repeated:lane===1,origin:info.origin,private:false})
    return result
  }
  function submit(form,data){
    if(form?.id!=='ms-form'||form.isConnected===false)return
    const entry=resume(form.dataset?.token)
    if(!entry)return expired()
    const {task}=entry
    const check=assessReview(task,active.step,data,form.querySelector?.('#ms-previous')?.textContent)
    if(check.outcome!=='ok'){
      if(check.outcome==='wrong')flag(entry,2)
      return feedback(entry,check.message)
    }
    if(!active.step){
      active.step=1
      return show(entry,data.answer)
    }
    return finish(entry,check.status||'verified')
  }
  return s.mastery={action,submit,dueList:()=>entries().map(v=>({...summary(v),uid:v.row.uid})),change,clear,clearLessons,record,list,panel,resetRole,forget,quick}
}
