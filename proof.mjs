import { e, btn, describeIssue } from './views.mjs'
import { primary,group,note } from './teacher-tools.mjs'
import { guard } from './teacher-logic.mjs'
import { tracks,exercise,estimate,validDraft,gaps } from './proof-tasks.mjs'
import { blankBook,readBook,command,dueAt,summary,proofFocus,publicSpec,recent,objections } from './proof-book.mjs'
import { tokenText } from './proof-view.mjs'

const prefix='happy-mentor:skill-check:1:'
const el=id=>document.getElementById('tc-pf-'+id)
const empty=()=>({prompt:'',selected:[],fix:'',changed:'',independence:''})
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]%1000000000+1
export const manages=s=>['manager','admin'].includes(s.account?.rights)
const matches=(state,key)=>state?.key===key

export function installProof({s,render,post,notice,modal,trackProvider,draw,error,current,copy}){
 let p,timer,confirmation
 const key=()=>prefix+JSON.stringify([s.account?.progressId||'local',s.thread.dept,s.thread.role])
 const active=x=>p===x&&matches(p,key())
 const visible=()=>s.page==='teacher'&&['proof','report'].includes(current()?.tab)
 function prepare(){
  if(!matches(p,key())){
   clearTimeout(timer)
   confirmation=null
   p={key:key(),draft:empty(),step:0,busy:false,book:null,offset:0,show:0,filter:'all'}
   if(s.account)load(p)
   else{
    try{setBook(p,readBook(s.prefs.history?localStorage.getItem(p.key):null))}
    catch(err){
     if(err.name==='SecurityError'){p.temporary=true;p.book=blankBook()}
     else p.error='Местная запись повреждена. Она не перезаписана. Проверьте данные в другой вкладке или сбросьте только эти проверки.'
    }
   }
  }
  schedule()
  return p
 }
 function schedule(){
  clearTimeout(timer)
  p.now=Date.now()+p.offset
  s.proofDue=p.book?summary(p.book,p.now).due+(p.appeals||[]).filter(x=>x.assignment&&x.assignment.status!=='passed').length:0
  if(!p.book)return
  const next=Object.values(p.book.rows).map(dueAt).filter(at=>at>p.now).sort((a,b)=>a-b)[0]
  if(next)timer=setTimeout(()=>{
   if(!matches(p,key()))return
   schedule()
   if(s.page==='teacher'&&!document.querySelector('.tc :focus')&&!p.busy)render()
   else badge()
  },Math.min(next-p.now+60,2147483647))
 }
 function badge(){
  const link=document.querySelector('.sidebar a[href="#teacher"]')
  if(!link)return
  link.querySelector('.pf-badge')?.remove()
  if(s.proofDue){
   const b=document.createElement('small')
   b.className='pf-badge';b.textContent=s.proofDue;b.title='Пора повторить'
   link.append(b)
  }
 }
 function setBook(x,book){
  const before=x.book?.active
  x.book=book
  if(before?.seed!==book.active?.seed||before?.round!==book.active?.round){
   x.draft=empty();x.step=0
  }
  if(book.active?.assisted)x.draft.independence='help'
  x.error=''
  schedule();badge()
 }
 async function load(x,op){
  if(x.busy)return
  const {dept,role}=s.thread
  x.busy=true
  try{
   const data=await post('proof',{dept,role,...(op?{...op,confirmed:true}:{action:'read'})})
   if(!active(x))return
   x.offset=data.now-Date.now()
   x.appeals=data.appeals||[]
   setBook(x,readBook(JSON.stringify(data.book)))
   return true
  }catch(err){
   if(active(x))x.error=err.status===409?'Задание изменилось в другой вкладке. Обновите результаты. Повторной сдачи не будет.':err.status===400?'Проверьте поля и уберите из текста закрытые сведения. Обновите задание.':'Не удалось проверить состояние на сервере. Обновите данные. Для командной проверки требуется сервер 0.14 или новее.'
  }finally{
   x.busy=false
   if(!op&&active(x)){
    if(visible())render()
    else if(s.page==='teacher'&&current()?.tab==='home'&&!document.querySelector('.tc :focus'))render()
   }
  }
 }
 async function update(data){
  const x=p
  if(!x.book||x.busy||x.error)return
  const op={serial:x.book.serial,...(x.book.active?{seed:x.book.active.seed}:{}),...data}
  if(s.account){
   const ok=await load(x,op)
   if(!active(x))return
   if(!ok){if(visible())draw();return}
  }else{
   const next=command(x.book,s.thread.dept,op,Date.now(),random)
   if(s.prefs.history&&!x.temporary){
    try{
     if(JSON.stringify(readBook(localStorage.getItem(x.key)))!==JSON.stringify(x.book)){
      x.error='В другой вкладке уже есть изменения. Обновите данные перед продолжением.'
      draw();return
     }
     localStorage.setItem(x.key,JSON.stringify(next))
    }catch{ x.temporary=true;notice('Нет доступа к хранилищу. До перезагрузки результаты останутся в памяти.') }
   }
   setBook(x,next)
  }
  return true
 }
 async function report(){
  if(!manages(s)||p.busy)return
  const x=p,{dept,role}=s.thread
  x.busy=true;x.reportError='';x.report=null
  draw()
  try{
   const result=await post('proof',{dept,role,action:'report'})
   if(active(x))x.report=result
  }catch{if(active(x))x.reportError='Не удалось загрузить отчёт. Проверьте сеанс и версию сервера.'}
  finally{x.busy=false;if(active(x)&&visible())draw()}
 }
 function input(field){
  if(!matches(p,key())||!p.book?.active||p.busy)return
  const k=field.dataset.tc.slice(3)
  if(k==='source')p.draft.selected=[...document.querySelectorAll('[data-tc=pf-source]:checked')].map(e=>Number(e.value))
  else if(['prompt','fix','changed','independence'].includes(k))p.draft[k]=field.value
  if(k==='prompt'){
   const c=exercise(s.thread.dept,p.book.active)
   el('count').textContent=tokenText(c,field.value)
   el('bar').value=estimate(field.value)
  }
  const alert=document.getElementById('tc-warn')
  if(alert)alert.hidden=true
 }
 function preview(d,task){
  const result=p.result
  if(!result||result.row.round!==p.show||result[task]||!s.status.online||!s.status.proof||!s.status.teacher||!s.status.model)return
  const {dept,role}=s.thread
  const exercise=publicSpec(result.row)
  const topic=result.row.misses[0]?gaps[result.row.misses[0]][0]:tracks[exercise.skill].title
  const question=task==='review'?result.answer.prompt:'Составь задание с другими условиями. Хочу потренироваться по теме «'+topic+'».'
  const req={dept,role,mode:d.mode,vendor:d.vendor,topic:exercise.skill,task,level:0,question,exercise}
  const focus=proofFocus(req)
  confirmation={req,model:s.status.model,result}
  modal(task==='review'?'Разбор после сдачи':'Персональное упражнение',`<div class="tc tc-pop">${note('Один платный запрос · '+s.status.model,'До 850 токенов на выходе. Вход тарифицируется отдельно. Передаются показанный ниже запрос, режим и учебный контекст. Сверка, оценки, личность и история в OpenAI не отправляются.','tc-warm')}
   ${note('Ваш запрос',req.question)}<details><summary>Посмотреть учебный контекст</summary><pre>${e(JSON.stringify({mode:req.mode,focus},null,2))}</pre></details>
   ${group(primary('pf-send','Подтвердить отправку','Send'),btn('close','Отмена','','tc-button'))}</div>`)
 }
 async function send(d){
  const x=p,t=confirmation,dialog=document.getElementById('dialog')
  if(!dialog.open||!t||x.result!==t.result||x.show!==t.result.row.round||d.vendor!==t.req.vendor||d.mode!==t.req.mode||!s.status.online||s.status.model!==t.model)return
  confirmation=null;dialog.close();x.busy=true;draw()
  let response
  try{response=await post('teacher',{...t.req,confirmed:true,online:true})}catch{response={fallback:true,issue:'network'}}
  x.busy=false
  if(!active(x)||x.result!==t.result)return
  trackProvider(response)
  const feedback=x.result[t.req.task]={usage:response.usage}
  if(response.provider==='openai')feedback.reply=response.reply
  else feedback.issue=response.issue==='private'?'В запросе может быть закрытый материал. Передача остановлена.':describeIssue(response.issue)+' Автоматического повтора не будет.'
  if(visible())draw('pf-review-output')
 }
 async function action(act,val,d){
  if(!matches(p,key()))return
  if(p.busy)return notice('Дождитесь обновления данных.')
  if(act==='report'&&d.tab==='report')return report()
  if(act==='assign'&&d.tab==='report'&&manages(s)){
   const [id,days]=val.split('|').map(Number)
   const row=p.report?.decisions?.find(x=>x.id===id)
   if(!row||row.owner===s.account.id||row.decision!=='repeat'||row.assignment||![1,3,7].includes(days))return
   if(!confirm('Назначить сотруднику '+row.owner+' новые данные по попытке № '+row.round+'? Срок в днях — '+days+'. Исходная оценка сохранится.'))return
   const x=p,{dept,role}=s.thread
   x.busy=true
   try{await post('proof',{dept,role,action:'assign-repeat',confirmed:true,id,days})}
   catch{notice('Не удалось подтвердить назначение. Сверьте статус в журнале решений.')}
   finally{x.busy=false;if(active(x)&&d.tab==='report')await report()}
   return
  }
  if(act==='resolve'&&d.tab==='report'&&manages(s)){
   const [id,decision]=val.split('|')
   if(!p.report?.appeals?.some(item=>item.id===Number(id)&&item.owner!==s.account.id))return
   if(!confirm('Сохранить решение после личного разбора? Автоматическая оценка и дата повторения сохранятся.'))return
   const x=p,{dept,role}=s.thread
   x.busy=true
   try{await post('proof',{dept,role,action:'resolve',confirmed:true,id:Number(id),decision})}
   catch{notice('Не удалось подтвердить решение. Проверьте очередь.')}
   finally{x.busy=false;if(active(x)&&d.tab==='report')await report()}
   return
  }
  if(act==='filter'&&d.tab==='report'&&['all','due','retry','retained'].includes(val)){p.filter=val;return draw('',true)}
  if(d.tab!=='proof')return
  if(act==='reload'){
   if(s.account){await load(p);return}
   p=null;return draw()
  }
  if(act==='reset'&&!s.account&&confirm('Удалить все результаты проверки навыков и даты повторения для этой должности в браузере?')){
   try{localStorage.removeItem(p.key)}catch{if(!p.temporary)return notice('Не удалось очистить местные результаты.')}
   p=null;return draw()
  }
  if(!p.book||p.error)return
  if(act==='home'){p.show=0;return draw()}
  if(act==='take'&&s.account&&!p.book.active){
   const id=Number(val)
   if(!p.appeals?.some(x=>x.id===id&&['assigned','retry'].includes(x.assignment?.status)))return
   if(await update({action:'take-repeat',id})){p.show=0;p.result=null;if(visible())draw()}
   return
  }
  if(act==='contest'&&Object.hasOwn(objections,val)){
   const row=recent(p.book).find(x=>x.round===p.show)
   if(!row?.misses.length||p.book.active)return
   if(!s.account)return copy(['Запрос на пересмотр · '+tracks[row.skill].title,objections[val],new Date(row.at).toLocaleString('ru-RU'),'Критерии для обсуждения — '+row.misses.map(id=>gaps[id][0]).join(', '),'Давайте разберём решение вместе.'].join('\n'))
   if(!confirm('Передать руководителю номер попытки и выбранную причину без текста решения?'))return
   if(await update({action:'contest',round:row.round,reason:val}))draw('',true)
   return
  }
  if(act==='result'){p.show=Number(val);return draw()}
  if(act==='review'||act==='drill')return preview(d,act)
  if(act==='send')return send(d)
  if(act==='start'&&Object.hasOwn(tracks,val)&&!p.book.active){
   if(await update({action:'start',skill:val})){
    p.show=0;p.result=null
    if(visible())draw()
   }
   return
  }
  const a=p.book.active
  if(!a)return
  if(act==='cancel'&&confirm('Закрыть попытку без оценки и удалить черновик? Срок повторения не изменится.')){
   if(await update({action:'cancel'}))draw()
   return
  }
  if(act==='hint'&&!a.assisted){
   if(await update({action:'hint'}))draw('pf-help',true)
   return
  }
  const x=p.draft,c=exercise(s.thread.dept,a)
  if(act==='back'){p.step=0;return draw('pf-prompt')}
  if(act==='next'){
   if(guard(x.prompt,650))return error(guard(x.prompt,650))
   if(c.skill==='context'&&!x.selected.length)return error('Отметьте строки сводки для запроса.')
   p.step=1;return draw()
  }
  if(act==='submit'&&p.step){
   if(guard(x.fix,60))return error(guard(x.fix,60))
   if(!/^\d{1,6}$/u.test(x.changed))return error('Для нового условия введите только целое число.')
   if(!x.independence)return error('Отметьте, решали ли вы сами или с помощью.')
   if(!validDraft(x,c))return error('Проверьте инструкцию и поля ответа.')
   if(await update({action:'submit',answer:x})){
    p.show=a.round
    p.result={row:p.book.rows[a.skill].history.at(-1),answer:x}
    if(visible())draw()
   }
  }
 }
 function clear(){
  clearTimeout(timer);p=null;confirmation=null
  if(s.account)return
  try{
   for(let n=localStorage.length-1;n>=0;n--){
    const k=localStorage.key(n)
    if(k?.startsWith(prefix))localStorage.removeItem(k)
   }
  }catch{}
 }
 return {prepare,action,input,report,clear,busy:()=>p?.busy,resetView(){if(p)p.show=0}}
}
