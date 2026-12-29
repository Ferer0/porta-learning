import { e, btn, describeIssue } from './views.mjs'
import { vendors, directory, categories, walkthrough } from './teacher-guide.mjs'
import { fresh, minimal, hydrate, marketing, buildLesson, startRow } from './teacher-state.mjs'
import { baseCosts,leanCosts,prices,compactFacts,pack,lessons,quiz,progress,decideLevel,questionFor,findLesson,localPrompt,nextHelp,complete } from './teacher-core.mjs'
import { tasks, guard, instructions, coachFocus, recommend, roleCase, currentVariant } from './teacher-logic.mjs'
import { fields, html, tabs } from './teacher-display.mjs'
import { primary,B,S,group,note,settingsRows,checkCaption,packPreview,totals } from './teacher-tools.mjs'
import { riskReason } from './privacy.mjs'
import { installProof,manages } from './proof.mjs'
import {selectPaper} from './instructions.mjs'
import { installWorkshop } from './workshop.mjs'
import { keepTurn,contextSummary,localConversation } from './training.mjs'
const keyRoot='happy-mentor:teacher:1:'
const el=id=>document.getElementById('tc-'+id)
const target=()=>document.getElementById('content')
const dialog=()=>document.getElementById('dialog')
function download(file,data){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download=file
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
const meter=u=>u?.tokens?'Учтено '+u.tokens+' токенов'+(u.input!=null?' · вход '+u.input+' (из них в кэше '+u.cached+'), выход '+u.output:''):''
export function installTeacher({s,storage,render,modal,copy,post,notice,startImport,trackProvider,serverMode}){
 let d,key='',saved=true,ticket=null,requestNo=0
 const proof=installProof({s,render,post,notice,modal,trackProvider,draw,error,current:()=>d,copy})
 const vault=()=>storage||window.sessionStorage
 const scope=()=>keyRoot+JSON.stringify([s.account?.id||'local',s.thread.dept,s.thread.role])
 const workshop=installWorkshop({s,post,modal,copy,notice,trackProvider,draw,error,current:()=>d,save,scope,vault})
 function init(){
  if(key===scope())return
  workshop.reset();key=scope();saved=true;requestNo++;ticket=null
  d=fresh(s.thread.mode)
  if(document.querySelector('meta[name=happy-start][content=talk]'))d.tab='talk'
  if(s.prefs.history)try{const raw=vault().getItem(key);if(raw)d=hydrate(raw,s.thread.mode)}catch{saved=false}
  if(document.querySelector('meta[name=happy-start][content=proof]'))d.tab='proof'
 }
 function info(){
  return !s.prefs.history?'История отключена. Перед перезагрузкой сохраните отметки в файл.':saved?'Черновики хранятся в этой вкладке. Файл прогресса содержит только отметки.':'Нет доступа к хранилищу. До перезагрузки скачайте отметки.'
 }
 function save(){
  if(s.prefs.history){
   try{vault().setItem(key,JSON.stringify(d,(k,v)=>k==='pending'?false:k==='room'||k==='context'?undefined:typeof v==='string'&&(riskReason(v)||/[<>\p{Cf}]|https?:|www\./iu.test(v))?'':v));workshop.persist();saved=true}catch{saved=false}
  }
  if(el('save')&&el('save').textContent!==info())el('save').textContent=info()
 }
 function clear(){
  proof.clear();workshop.reset()
  requestNo++;key='';ticket=null;d=null
  try{
   const target=vault()
   const keys=typeof target.keys==='function'?target.keys():Object.keys(target)
   for(const k of keys)if(k.startsWith(keyRoot))target.removeItem(k)
  }catch{saved=false}
 }
 function page(){init();const w=workshop.state();return html({...d,continued:w.continued},s,info(),proof.prepare(),w)}
 function draw(id='',keep=false){
  const scroll=target()?.scrollTop||0
  if(!d||key!==scope())return
  save();if(s.page!=='teacher')return
  const targetKey=d.tab==='setup'&&workshop.state().setup.step===2?'/'+workshop.state().setup.space:''
  const hash='#'+({proof:'proof',report:'proof',setup:'setup',guide:'guide',cost:'cost',create:'create',lab:'lab',talk:'talk'}[d.tab]||'teacher')+targetKey
  if(location.hash!==hash)history.replaceState(null,'',hash)
  render()
  const main=target()
  main.scrollTop=keep?scroll:0
  const destination=id?el(id):null
  const chosen=destination||main
  chosen.focus({preventScroll:true})
  if(destination)chosen.scrollIntoView({block:'nearest'})
 }
 function error(text,id='warn'){
  const dest=el(id)
  if(!dest)return notice(text)
  dest.hidden=false;dest.textContent=text;dest.focus({preventScroll:true});dest.scrollIntoView({block:'nearest'})
 }
 function input(field){
  if(s.page!=='teacher'||!d)return
  const k=field.dataset.tc,val=field.value
  if(k.startsWith('ws-'))return workshop.input(field)
  if(k.startsWith('pf-'))return proof.input(field)
  if(k==='search'){
   d.query=val.slice(0,100);d.ref=''
   document.querySelectorAll('[data-act=tc-filter]').forEach(x=>x.setAttribute('aria-pressed',String(!d.query&&x.dataset.value===d.filter)))
   el('list').innerHTML=settingsRows(d)
   return
  }
  if(k==='keep'){
   d.keep=[...document.querySelectorAll('[data-tc=keep]:checked')].map(x=>Number(x.value))
   d.checked=false;el('packed').innerHTML=packPreview(d)
  }else if(k.includes('.')){
   const [key,name]=k.split('.')
   if(!['base','lean','prices'].includes(key)||!Object.hasOwn(d[key],name))return
   d[key][name]=val.trim()&&Number.isFinite(field.valueAsNumber)?field.valueAsNumber:null
   el('result').innerHTML=totals(d)
  }else{
   const warn=el(k==='text'?'error':'warn')
   if(warn){
    const why=riskReason(val)||(/[<>\p{Cf}]|https?:|www\./iu.test(val)?'Уберите разметку и ссылки.':'')
    warn.textContent=why;warn.hidden=!why
   }
   if(k==='writing'&&d.rows[d.lesson]){
    const r=d.rows[d.lesson]
    r.writing=val;r.examined=false
    if(el('marks'))el('marks').hidden=true
    const step=document.querySelector('[data-act=tc-commit]')
    if(step)step.hidden=true
   }else if(k==='text')d.text=val
   else if(k.startsWith('maker-')&&fields.some(x=>'maker-'+x[0]===k))d.maker[k.slice(6)]=val
   else return
  }
  save()
 }
 function enter(id,again=false){
  if(!findLesson(id))return
  const old=d.rows[id]
  if(again||!old||!old.active&&old.step!==5){
   d.rows[id]=startRow(old)
   if(old?.passed)d.rows[id].step=3
  }
  d.lesson=id;d.testing=false;d.tab='home'
  draw()
 }
 function respond(input,result){
  const online=result?.provider==='openai'
  if(online)keepTurn(workshop.state(),input,result)
  const reply=online?result.reply:localConversation(input,d)
  const ref=online?coachFocus(input).reference:null
  if(ref)reply.ref=directory.find(x=>x.path===ref.path&&x.title===ref.title)?.id
  const issue=result?.fallback?(result.issue==='private'?'Материал может быть закрытым. Запрос к модели не выполнялся.':describeIssue(result.issue)+' Показана местная подсказка.'):''
  d.log=[...d.log.slice(-7),{...reply,room:input.room,lesson:input.lesson,via:online?'OpenAI · учебная подсказка':'Локально · учебная база',topic:input.topic,service:vendors[input.vendor],vendor:input.vendor,issue,meter:meter(result?.usage),name:tasks[input.task],text:input.question}]
  if(d.text.trim()===input.question)d.text=''
  if(d.lesson&&d.rows[d.lesson]?.active)d.rows[d.lesson].help++
  draw('response',true)
 }
 function requestData(){
  const {dept,role}=s.thread
  const topic=d.lesson||'start',r=d.rows[d.lesson]
  const ctx=contextSummary(workshop.state(),{topic,vendor:d.vendor,lesson:!!d.lesson})
  return {dept,role,mode:d.mode,topic,...(ctx.room?{...ctx,lesson:!!d.lesson}:{}),vendor:d.vendor,task:d.task,variant:currentVariant(r),
   level:Math.min(2,(r?.help||0)+(r?.misses||0)+d.log.filter(x=>x.topic===topic&&x.vendor===d.vendor).length),
   question:d.text.trim()||(d.task==='drill'?'Предложи дополнительное задание на других учебных данных.':'')}
 }
 function ask(online){
  if(d.pending)return
  const req=requestData()
  if(guard(req.question))return error(guard(req.question),'error')
  if(!online)return respond(req)
  if(!serverMode||!s.status.teacher||!s.status.model||!s.status.online){
   return modal('Как включить ответы ИИ в уроках',`<div class="tc tc-pop">
    <p>Локальные задания и справочник работают без ключа. Для живого диалога нужна серверная версия и разрешённый ключ OpenAI. Платные вызовы выполняются только после подтверждения.</p>
    <p>На компьютере распакуйте архив, установите Node.js 24 и запустите Start-Mentor.cmd. Ключ задаётся на сервере. В настройках Happy Mentor включите ответы OpenAI.</p>
    <p>Не вставляйте ключ в учебный чат. При выборе Claude или Grok меняются тема и справочник. Подсказку онлайн формирует OpenAI.</p>
    ${group(btn('close','Закрыть','','tc-button'),s.status.model?btn('settings','Настройки портала','Settings','tc-button'):'',B('fallback','Ответить локально','BookOpen'))}</div>`)
  }
  if(req.room&&!s.status.workshop)return error('Для продолжения онлайн нужен сервер 0.17 или новее. Можно отключить продолжение или ответить локально.','error')
  const f=coachFocus(req)
  if(req.previous?.length)f.previous=req.previous.map(({question,reply})=>({question,reply}))
  ticket={key,req,model:s.status.model}
  modal('Один запрос в OpenAI',`<div class="tc tc-pop">
    ${note('Возможны расходы API · '+s.status.model,'Лимит ответа — 850 токенов, включая возможное рассуждение. Вход оплачивается отдельно. Подписка приложения не задаёт тариф этого запроса.','tc-warm')}
    <p>Проверьте передаваемые данные. Модель получит ваш текст, учебный режим, тему, текущую подсказку и вымышленный пример. ${req.previous?.length?`В контексте ниже показаны также предыдущие пары реплик — ${req.previous.length}.`:'История не передаётся.'} Ключи тестов и другие документы не передаются.</p>
    ${note(tasks[req.task],req.question)}
    <details ${req.previous?.length?'open':''}><summary>Посмотреть учебный контекст</summary><pre>${e(JSON.stringify({mode:req.mode,focus:f},null,2))}</pre></details>
    <small>При ошибке автоматического повтора не будет.</small>
    ${group(primary('confirm','Подтвердить отправку','Send'),btn('close','Отмена','','tc-button'))}</div>`)
 }
 async function send(){
  if(!ticket||d.pending||!dialog().open||ticket.key!==key||!s.status.online||s.status.model!==ticket.model)return
  const {req}=ticket;ticket=null
  if(JSON.stringify(req)!==JSON.stringify(requestData()))return notice('Текст или настройки изменились. Проверьте отправку повторно.')
  dialog().close()
  const current=++requestNo,oldKey=key
  d.pending=true;draw('response',true)
  let result
  try{result=await post('teacher',{...req,confirmed:true,online:true})}catch{result={fallback:true,issue:'network'}}
  if(current!==requestNo||!d)return
  d.pending=false
  if(oldKey!==scope())return
  trackProvider(result)
  respond(req,result)
 }
 function records(){
  const status=progress(d.rows)
  modal('Мой прогресс',`<div class="tc tc-pop">
  <p>Проверено тем — ${status.passed} из ${lessons.length}. Пора повторить — ${status.due.length}.</p>
  ${lessons.map(t=>{const r=d.rows[t.id];return `<div class="tc-line"><b>${e(t.name)}</b><small>${r?.passed?'Успешных этапов '+r.passed+' из 3 · '+(r.passed===3?'повторения пройдены':dateFormatLocal(r.at+(r.passed===1?86400000:604800000))):r?.active?'В процессе':'Ещё не пройдено'}</small></div>`}).join('')}
  <p>Экспорт сохраняет только отметки уроков, даты, число попыток, уровень и изучаемый сервис. Он не содержит тексты, ответы и имя. Результаты раздела «Проверка навыков» хранятся отдельно и не меняются при импорте.</p>
  ${primary('export','Скачать отметки','Download')}
  <label class="tc-field">Загрузить отметки из JSON<input type="file" id="tc-upload" accept="application/json,.json"></label>
  <small>Загрузка заменит текущий учебный маршрут и очистит черновики преподавателя только после подтверждения. Эти отметки предназначены для самопроверки.</small>
  ${group(B('load','Загрузить отметки','FolderOpen'),btn('close','Закрыть','','tc-button'))}</div>`)
 }
 function dateFormatLocal(ms){return ms<=Date.now()?'пора повторить':new Date(ms).toLocaleString('ru-RU')}

 async function action(act,val){
  if(s.page!=='teacher')return
  init()
  const t=findLesson(d.lesson),r=d.rows[d.lesson]
  if(act.startsWith('ws-'))return workshop.action(act.slice(3),val)
  if(act.startsWith('pf-'))return proof.action(act.slice(3),val,d)
  if(proof.busy()&&['report','proof'].includes(d.tab))return notice('Дождитесь обновления данных.')
  if(d.pending&&['online','confirm','local','load','diagnose','vendor','mode','tab','task','lesson','continue','overview','grade','pick','next','advance','revisit','pass','clearlog','erase','fallback','card'].includes(act))return notice('Дождитесь ответа на текущий вопрос.')
  if(act==='tab'&&val==='report'&&manages(s)){
   if(proof.busy()||d.pending)return notice('Дождитесь загрузки данных.')
   d.tab=val;return proof.report()
  }
  if(act==='tab'&&Object.hasOwn(tabs,val)){
   if(val==='proof')proof.resetView()
   if(val==='setup'&&[1,3].includes(workshop.state().setup.step))workshop.state().setup.step=2
   d.tab=val;return draw()
  }
  if(act==='vendor'&&Object.hasOwn(vendors,val)){d.vendor=val;d.ref='';d.filter='start';d.query='';return draw()}
  if(act==='style'){d.style=val;const y=target().scrollTop;draw();document.querySelector('.tc-shell details').open=true;target().scrollTop=y;return}
  if(act==='limit'){d.filter='start';d.query='';d.ref=directory.find(x=>x.vendor===d.vendor&&x.priority&&x.group==='cost').id;d.tab='guide';draw();el(d.ref)?.scrollIntoView();return}
  if(act==='filter'&&(Object.hasOwn(categories,val)||['all','start'].includes(val))){d.filter=val;d.query='';d.ref='';return draw('',true)}
  if(act==='mark'&&directory.some(x=>x.id===val)){
   const active=!d.marks.includes(val),b=el(val).querySelector('button')
   d.marks=active?[...d.marks,val]:d.marks.filter(x=>x!==val)
   b.setAttribute('aria-pressed',String(active));b.lastChild.textContent=active?'Проверено':'Отметить проверенным'
   el('counter').textContent=checkCaption(d)
   el(val).querySelector('summary span').textContent=active?'✓':'○'
   return save()
  }
  if(act==='card'){
   const entry=directory.find(x=>x.id===val);if(!entry)return
   Object.assign(d,{tab:'guide',vendor:entry.vendor,query:'',filter:'all',ref:val});draw();el(val)?.scrollIntoView({block:'center'});return
  }
  if(act==='unmark'&&confirm('Снять отметки в справочнике '+vendors[d.vendor]+'? Настройки сервиса не изменятся.')){
   d.marks=d.marks.filter(x=>!x.startsWith(d.vendor+'-'));return draw('',true)
  }
  if(act==='pack'||act==='restore'){
   d.checked=act==='pack'
   if(!d.checked){
    d.keep=compactFacts.map((_,n)=>n)
    document.querySelectorAll('[data-tc=keep]').forEach(x=>x.checked=true)
   }
   el('packed').innerHTML=packPreview(d);el('packed').scrollIntoView({block:'nearest'});return save()
  }
  if(act==='defaults'){d.prices={...prices};d.base={...baseCosts};d.lean={...leanCosts};return draw('',true)}
  if(act==='copy'){
   if(val==='settings')return copy(instructions(s.thread.role,d.style))
   if(val==='demo')return copy(walkthrough[d.vendor].prompt)
   if(val==='context'){
    const result=pack(d.keep)
    if(result.missing.length||result.extra.length)return action('pack')
    return copy(result.text)
   }
   if(!t)return
   if(val==='example')return copy(t.ask+'\n\nУчебные данные\n'+t.example)
   if(guard(r.writing))return notice('Сначала проверьте текст запроса.')
   const facts=roleCase(s.thread.dept,currentVariant(r))[1]
   if(val==='peer')return copy(['Практика с ИИ · '+t.name,facts,r.writing,'Какие факты надо проверить? Измените одно условие и дайте мне новую задачу.'].join('\n\n'))
   if(val==='writing')return copy(r.writing+'\n\nУчебные данные\n'+facts)
  }
  if(act==='mode'&&['new','pro'].includes(val)){d.mode=val;return draw('',true)}
  if(act==='task'&&Object.hasOwn(tasks,val)){d.task=val;return draw('text',true)}
  if(act==='preset'){d.text=val==='memory'?'Где настроить память?':'Как расходовать меньше токенов?';return draw('text',true)}
  if(act==='clearlog'){workshop.forgetRoom();d.log=d.log.filter(x=>x.vendor!==d.vendor||x.topic!==(t?.id||'start'));return draw('',true)}
  if(act==='local'||act==='online')return ask(act==='online')
  if(act==='fallback'){dialog().close();return ask(false)}
  if(act==='confirm')return send()
  if(act==='diagnose'){d.testing=true;d.temp=[];return draw()}
  if(act==='cancel'){d.testing=false;d.temp=[];return draw()}
  if(act==='prev'){d.temp.pop();return draw()}
  if(act==='test'&&d.testing&&/^[012]$/u.test(val)){
   d.temp.push(Number(val))
   if(d.temp.length===quiz.length){d.answers=[...d.temp];d.testing=false;d.temp=[];d.mode=decideLevel(d.answers);d.lesson=''}
   return draw()
  }
  if(act==='records')return records()
  if(act==='export')return download('Happy-Mentor-Progress.json',minimal(d))
  if(act==='load'){
   const file=el('upload')?.files?.[0]
   if(!file||file.size>30000)return notice('Выберите JSON с отметками до 30 КБ.')
   const scopeKey=key
   try{
    const next=hydrate(await file.text(),s.thread.mode,true)
    const oldTotal=progress(d.rows).passed,newTotal=progress(next.rows).passed
    if((oldTotal||d.marks.length)&&!newTotal&&!next.marks.length)return notice('Файл без отметок не заменит ваш прогресс. Для очистки есть кнопка «Сбросить».')
    if(!dialog().open||scopeKey!==scope()||!confirm('Пройденные темы — '+oldTotal+' → '+newTotal+'. Настройки — '+d.marks.length+' → '+next.marks.length+'. Заменить отметки и удалить текущие черновики уроков?'))return
    dialog().close();workshop.reset();d=next;ticket=null;requestNo++;return draw()
   }catch{return notice('Не удалось прочитать файл прогресса. Ваш маршрут сохранён.')}
  }
  if(act==='erase'){
   if(!confirm('Сбросить уроки, переписку и все тексты инструкций ИИ для текущей роли в этой вкладке?'))return
   workshop.reset(true);d=fresh(s.thread.mode);ticket=null;requestNo++;return draw()
  }
  if(act==='fill'||act==='blank'){
   if(Object.values(d.maker).some(Boolean)&&!confirm('Заменить заполненные поля конструктора?'))return
   d.maker=act==='fill'?{...marketing}:{};return draw('maker-skill',true)
  }
  if(['preview','save-lesson','launch'].includes(act)){
   let lesson
   try{lesson=buildLesson(d.maker)}catch(ex){return error(ex instanceof TypeError?'Сократите текст, уберите ссылки и личные данные. Проверьте критерий.':ex.message)}
   if(act==='save-lesson')return download('Happy-Mentor-Lesson.json',lesson)
   if(act==='launch'){dialog().close();return startImport(lesson)}
   return modal('Проверьте урок',`<div class="tc tc-pop"><h3>${e(lesson.title)}</h3>${lesson.steps.map(step=>note(step.title,step.example)).join('')}${note('Самостоятельная практика',lesson.practice)}${note('Проверка',lesson.criteria[1],'tc-good')}
   <p>Урок откроется в разделе «Урок по своей задаче». При включённой истории он сохранится как личный урок. Проверьте его содержание перед показом коллегам.</p>
   ${group(primary('launch','Пройти свой урок','BookOpen'),btn('close','Исправить','','tc-button'))}</div>`)
  }
  if(act==='overview'){d.lesson='';d.tab='home';return draw()}
  if(act==='continue'){d.tab='home';return draw()}
  if(act==='lesson'){
   const row=d.rows[val],due=progress(d.rows).due.includes(val)
   return enter(val,!!row&&due&&!row.active)
  }
  if(!t||!r)return
  if(act==='retry')return enter(t.id,true)
  if(act==='next'){
   if(lessons.every(x=>d.rows[x.id]?.passed)){d.lesson='';return draw()}
   return enter(recommend(d))
  }
  if(act==='previous'){r.step=Math.max(0,r.step-1);return draw()}
  if(act==='advance'&&r.step<=2){r.step=d.mode==='pro'?3:r.step+1;r.helpText='';return draw()}
  if(act==='revisit'){if(r.passed)r.help++;r.step=0;r.choice=-1;r.ready=false;r.examined=false;return draw()}
  if(act==='hint'){
   r.helpText=nextHelp(t,Math.min(2,r.help++))
   return draw('',true)
  }
  if(act==='inspect'||act==='commit'||act==='move'){
   const issue=guard(r.writing)
   if(issue)return error(issue)
   if(act==='move'){
    if(d.text.trim()&&d.text!==r.writing&&!confirm('Заменить текущий вопрос текстом запроса?'))return
    d.task='review';d.text=r.writing;return draw('text',true)
   }
   if(new Set(r.writing.toLowerCase().match(/\p{L}{2,}/gu)||[]).size<5)return error('Уточните действие, данные и ожидаемый результат своими словами.')
   if(act==='inspect'){r.examined=true;return draw('',true)}
   if(!r.examined||localPrompt(r.writing).count<3)return error('Проверьте запрос и добавьте недостающие ориентиры. Для практики нужно хотя бы три признака.')
   r.ready=true;r.choice=-1;return draw()
  }
  if((r.step===3&&r.ready||r.step===4)&&['pick','pass'].includes(act)){
   const q=questionFor(t,r.runs+(r.step===4?1:0))
   if(act==='pick'&&/^[012]$/u.test(val)){
    r.choice=Number(val)
    if(r.choice!==q.key){r.misses++;r.feedback=q.hint;r.helpText=''}
    return draw('verdict',true)
   }
   if(r.choice!==q.key)return
   r.choice=-1;r.helpText=''
   if(r.step===3)r.step=4
   else{complete(r);r.step=5;r.active=false}
   return draw()
  }
 }
 return {page,input,action,clear,prepare:proof.prepare,openTab(tab,direct=''){
  init();if(Object.hasOwn(tabs,tab))d.tab=tab
  if(tab==='setup'&&direct){
   const w=workshop.state();selectPaper(w,direct,s.thread.role);w.setup.step=2;save()
  }
 }}
}

