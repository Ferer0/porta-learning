import { exercise, grade, tracks, trackIds, gaps, checkKeys, promptKeys, validSpec, publicSpec } from './proof-tasks.mjs'
import { quiz } from './teacher-core.mjs'
import { coachFocus } from './teacher-logic.mjs'

export const week=7*86400000
export const objections={wording:'Другая формулировка',values:'Числа и единицы верны',logic:'Равнозначное решение'}
export const blankBook=()=>({version:1,serial:0,active:null,rows:{}})
export const stageNames={initial:'Первая проверка',practice:'Дополнительная практика',repeat:'Проверка через неделю'}
export const promptScore=row=>5-promptKeys(row.skill).filter(k=>row.misses.includes(k)).length
export const score=row=>Math.round(100*(1-row.misses.length/checkKeys(row.skill).length))
export const passed=row=>!row.assisted&&!row.misses.length
export function dueAt(record){
 return record?.first&&!record.retained?record.first+week:0
}
export function statusOf(record,now){
 const last=record?.history.at(-1),due=dueAt(record)
 if(!last)return 'new'
 if(due&&due<=now)return 'due'
 if(!passed(last))return last.misses.length?'retry':'help'
 return record.retained?'retained':'wait'
}
export const statusLabels={new:'Нет попыток',due:'Пора повторить',retry:'Есть ошибки',help:'С поддержкой',retained:'Повторено без подсказок',wait:'Без подсказок'}
export const recent=book=>trackIds.flatMap(k=>book.rows[k]?.history||[]).sort((a,b)=>b.at-a.at||b.round-a.round)
// Учитываем только затруднения, остающиеся в последней проверке критерия.
export function difficulties(book){
 const history=recent(book)
 return Object.keys(gaps).flatMap(id=>{
  const rows=history.filter(x=>checkKeys(x.skill).includes(id)).slice(0,5)
  if(!rows[0]?.misses.includes(id))return []
  return [{id,skill:rows[0].skill,n:rows.filter(x=>x.misses.includes(id)).length,total:rows.length}]
 }).sort((a,b)=>b.n-a.n)
}
export const weakLabel=row=>row.misses.length?gaps[row.misses[0]][0]:row.assisted?'Попытка с помощью':'Все критерии выполнены'
export function priority(book,diagnosis,now){
 if(book.active)return {skill:book.active.skill,reason:'Сохранено начатое задание. Закончите его или возьмите новое.'}
 const due=trackIds.filter(k=>statusOf(book.rows[k],now)==='due').sort((a,b)=>dueAt(book.rows[a])-dueAt(book.rows[b]))
 if(due.length)return {skill:due[0],reason:'Прошло семь дней. Изменилась сводка, для повторного зачёта решите её без подсказок.'}
 const recurring=difficulties(book).find(x=>x.n>=2)
 if(recurring){
  const [label,hint]=gaps[recurring.id]
  return {skill:recurring.skill,reason:label+' · ошибок в последних проверках — '+recurring.n+' из '+recurring.total+'. '+hint}
 }
 const latest=recent(book).filter(x=>book.rows[x.skill].history.at(-1)===x)
 const issue=latest.find(x=>!passed(x))
 if(issue){
  const gap=issue.misses[0]
  return {skill:issue.skill,reason:gap?'В прошлой попытке возникло затруднение. '+gaps[gap][1]:'В прошлый раз вы использовали помощь. Теперь попробуйте самостоятельно.'}
 }
 const test=quiz.find((q,n)=>diagnosis?.answers?.length===quiz.length&&q[1]!==diagnosis.answers[n]&&tracks[q[3]]&&!book.rows[q[3]])
 if(test)return {skill:test[3],reason:'Входная проверка показала затруднение по этой теме. Проверьте себя на рабочем примере.'}
 const lesson=trackIds.find(k=>!book.rows[k]&&diagnosis?.rows?.[k]?.misses)
 if(lesson)return {skill:lesson,reason:'В уроке возникали ошибки. Попробуйте применить навык на новых данных.'}
 const next=trackIds.find(k=>!book.rows[k])
 if(next)return {skill:next,reason:latest.length?'Ещё нет самостоятельного решения по этой теме.':'Начните с поручения для ИИ. По ответу преподаватель подберёт следующую задачу.'}
 return {skill:latest.at(-1).skill,reason:'Все четыре темы проверены. Дополнительная практика не сдвинет дату повторения.'}
}

const check=v=>{if(!v)throw new TypeError('INVALID_SKILL_BOOK')}
const integer=(n,max=1000000)=>Number.isInteger(n)&&n>=0&&n<=max
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join()===keys.split(' ').sort().join()
const timestamp=n=>integer(n,8640000000000000)
const maxHistory=40
// В книге нет текста, разрешений или сведений об учётной записи.
export function readBook(raw){
 if(raw==null)return blankBook()
 check(typeof raw==='string'&&raw.length<=90000)
 const b=JSON.parse(raw)
 check(exact(b,'version serial active rows')&&b.version===1&&integer(b.serial)&&b.rows&&typeof b.rows==='object'&&!Array.isArray(b.rows))
 const spec=x=>validSpec(x)&&x.round<=b.serial&&typeof x.assisted==='boolean'&&timestamp(x.at)&&x.at>0&&typeof x.stage==='string'&&Object.hasOwn(stageNames,x.stage)&&x.repeat===(x.stage==='repeat')
 if(b.active)check(exact(b.active,'skill round seed repeat stage assisted at')&&spec(b.active)&&b.active.round===b.serial)
 else check(b.active===null)
 for(const [skill,r] of Object.entries(b.rows)){
  check(trackIds.includes(skill)&&exact(r,'first retained attempts history')&&integer(r.attempts)&&r.attempts>0&&r.attempts<=b.serial)
  check(timestamp(r.first)&&timestamp(r.retained)&&(!r.retained||r.first&&r.retained>=r.first+week))
  check(Array.isArray(r.history)&&r.history.length===Math.min(r.attempts,maxHistory))
  let previous=0
  for(const entry of r.history){
   check(exact(entry,'skill round seed repeat stage assisted at misses tokens')&&spec(entry)&&entry.skill===skill&&entry.round>previous&&integer(entry.tokens,220)&&entry.tokens>0)
   check(Array.isArray(entry.misses)&&entry.misses.length<=checkKeys(skill).length&&entry.misses.every(k=>checkKeys(skill).includes(k))&&new Set(entry.misses).size===entry.misses.length)
   previous=entry.round
  }
 }
 return b
}
export function command(book,dept,data,now,random){
 const {action}=data
 const conflict=()=>{throw Error('REVIEW_CONFLICT')}
 if(!integer(data.serial)||data.serial!==book.serial)conflict()
 if(action==='start'){
  check(exact(data,'action serial skill')&&trackIds.includes(data.skill))
  if(book.active)conflict()
  const skill=data.skill,row=book.rows[skill]
  const stage=statusOf(row,now)==='due'?'repeat':row?.first?'practice':'initial'
  const round=book.serial+1
  let seed=random()
  check(integer(round)&&integer(seed,1000000000)&&seed>0)
  // Не повторяем сводку из предыдущей попытки, даже если генератор вернул то же число.
  const prev=row?.history.at(-1)
  const next={skill,seed,round,stage,repeat:stage==='repeat',assisted:false,at:now}
  if(prev){
   const old=exercise(dept,prev)
   for(let n=0;n<16;n++){
    const c=exercise(dept,next)
    if(c.answer!==old.answer&&c.changed!==old.changed)break
    next.seed=seed=seed%1000000000+1
   }
  }
  return {...book,serial:round,active:next}
 }
 const active=book.active
 if(!active||data.seed!==active.seed)conflict()
 if(action==='hint'||action==='cancel'){
  check(exact(data,'action serial seed'))
  return {...book,active:action==='cancel'?null:{...active,assisted:true}}
 }
 check(action==='submit'&&exact(data,'action serial seed answer'))
 const c=exercise(dept,active),result=grade(c,data.answer)
 const {skill}=active,old=book.rows[skill]||{attempts:0,history:[],first:0,retained:0}
 const entry={...active,...result,assisted:active.assisted||data.answer.independence==='help',at:now}
 const history=[...old.history,entry]
 if(history.length>maxHistory)history.splice(1,1)
 const row={...old,attempts:old.attempts+1,history}
 if(passed(entry)){
  if(!old.first)row.first=now
  else if(active.repeat&&active.at>=old.first+week&&now>=old.first+week&&!old.retained)row.retained=now
 }
 return {...book,rows:{...book.rows,[skill]:row},active:null}
}
export function summary(book,now){
 const all=Object.values(book.rows)
 return {attempts:all.reduce((a,r)=>a+r.attempts,0),first:all.filter(x=>x.first).length,retained:all.filter(x=>x.retained).length,
  due:all.filter(r=>statusOf(r,now)==='due').length}
}
// Отчёт не включает текущую задачу, номер варианта, вопросы, решения и ключи.
export function reportRows(book,now){
 return trackIds.flatMap(skill=>{
  const r=book.rows[skill]
  if(!r)return []
  const last=r.history.at(-1)
  return [{skill,attempts:r.attempts,first:r.first,retained:r.retained,due:dueAt(r),state:statusOf(r,now),gap:last.misses[0]||'',
   timeline:r.history.map(x=>({at:x.at,score:score(x),assisted:x.assisted,stage:x.stage,prompt:promptScore(x),tokens:x.tokens}))}]
 })
}
export function modelContext(dept,spec){
 const c=exercise(dept,spec)
 return {topic:tracks[c.skill].title,practice:c.title+'. Для '+c.audience+'. '+c.ask+'\n'+c.facts.join('\n'),outcome:tracks[c.skill].goal}
}
export function proofFocus(request){
 const guide=request.task==='drill'?'Предложи одну новую рабочую тренировку на указанную тему. Измени и сюжет, и числа. В point укажи цель, в action дай вымышленные условия и задание, в question спроси, как проверить результат. Ответ не раскрывай.':'Оцени, насколько запрос соответствует сводке. Не решай задачу, предложи одну правку.'
 return {...coachFocus(request),...modelContext(request.dept,request.exercise),guide}
}
export { publicSpec }
