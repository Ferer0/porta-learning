// Изменения общей работы применяются и на сервере, и в автономном режиме.
// Входные поля перечислены явно. Письма, ключи тестов и личные чаты сюда не попадают.
import { cleanText,exact,requireValid as ok,uuid } from './exchange.mjs'
import { riskReason } from './privacy.mjs'
import { departments } from './knowledge.mjs'
import { withEvidence } from './work-evidence.mjs'

export const seats={anna:'Анна',boris:'Борис',vera:'Вера',denis:'Денис',mentor:'Наставник',irina:'Ирина'}
export const limit=12
export const verbs={
  teach:'Добавлен групповой урок',unteach:'Урок отменён до начала',
  create:'Создано пространство',invite:'Приглашение',join:'Присоединился',decline:'Приглашение отклонено',withdraw:'Приглашение отменено',
  save:'Сохранён этап работы',mark:'Создана контрольная точка',restore:'Восстановлена версия',offer:'Предложена передача',
  recover:'Возврат роли редактора',
  cancel:'Передача отменена',refuse:'Передача отклонена',accept:'Работа принята',post:'Сообщение',study:'Пройден этап урока',
  submit:'Практика отправлена',approve:'Практика принята коллегой',revise:'Нужны исправления',finish:'Работа завершена',reopen:'Работа возобновлена'
}
const num=(n,max,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<=max
const time=n=>num(n,8640000000000000,1)
const validUser=id=>typeof id==='string'&&/^[a-z][a-z0-9-]{1,39}$/.test(id)
const group=(xs,max=limit)=>Array.isArray(xs)&&xs.length<=max&&xs.every(validUser)&&new Set(xs).size===xs.length
const deny=()=>{throw Error('PILOT_DENIED')}
const conflict=()=>{throw Error('REVIEW_CONFLICT')}
const writable=r=>!r.finished&&!r.offer
function rows(arr,max){ok(Array.isArray(arr)&&arr.length<=max);return arr}
function indices(arr,n){
  ok(rows(arr,n).every(i=>num(i,n-1))&&new Set(arr).size===arr.length)
  return [...arr].sort((a,b)=>a-b)
}
function raw(t,max){
  cleanText(t,max)
  return t // Включая отступ, пустые строки и пробел перед продолжением.
}
export function readSpec(s){
  exact(s,['title','kind','source','steps','criterion','practice'])
  ok(['work','lesson'].includes(s.kind))
  ok(s.kind==='lesson'||s.practice==='')
  const steps=rows(s.steps,12).map(v=>{
    exact(v,['name','guide','check'])
    return {name:cleanText(v.name,700,1),guide:cleanText(v.guide,2400),check:cleanText(v.check,750)}
  })
  ok(steps.length)
  return {title:cleanText(s.title,150,2),kind:s.kind,source:cleanText(s.source,300),steps,
    criterion:cleanText(s.criterion,1400,3),practice:cleanText(s.practice,1400,s.kind==='lesson'?5:0)}
}
export function cursorField(d,k=d.focus){
  if(k==='stepNote')return d.notes[d.step]
  if(/^answer(?:[0-9]|1[01])$/.test(k))return d.questions[Number(k.slice(6))]?.answer
  return ['text','brief','next','blocker','deadline'].includes(k)?d[k]:undefined
}
export function readDoc(d,n){
  exact(d,['brief','text','step','done','notes','questions','next','blocker','deadline','focus','cursor'])
  ok(num(d.step,n-1)&&rows(d.notes,n).length===n&&typeof d.focus==='string')
  const out={brief:raw(d.brief,10000),text:raw(d.text,16000),step:d.step,done:indices(d.done,n),
    notes:d.notes.map(x=>raw(x,1600)),next:raw(d.next,900),blocker:raw(d.blocker,900),deadline:raw(d.deadline,120),
    questions:rows(d.questions,12).map(x=>{
      exact(x,['ask','answer','blocking'])
      ok(typeof x.blocking==='boolean')
      return {ask:cleanText(x.ask,480,1),answer:raw(x.answer,600),blocking:x.blocking}
    }),focus:d.focus,cursor:d.cursor}
  const target=cursorField(out)
  ok(typeof target==='string'&&num(d.cursor,target.length))
  ok(!riskReason([out.brief,out.text,...out.notes,out.next,out.blocker,out.deadline,...out.questions.flatMap(q=>[q.ask,q.answer])].join(' ')))
  return out
}
export function emptyDoc(n){
  return {brief:'',text:'',step:0,done:[],notes:Array(n).fill(''),questions:[],next:'',blocker:'',deadline:'',focus:'text',cursor:0}
}
export const seat=(room,id)=>room.members.includes(id)?'active':room.invited.includes(id)?'invited':''
export function statusOnly(value){
 const plain=value.toLowerCase().replace(/[^а-яёa-z0-9]+/gu,' ').trim()
 return /^(?:(?:всё|все|работа|задача|проект|результат) )?(?:готов[аоы]?|выполнен[аоы]?|сделан[аоы]?|завершен[аоы]?|завершён[аоы]?|ок|ok|done)$/.test(plain)
}
export function equationConflict(work){
  if(!work.includes('='))return false
  // Проверяем отдельно каждую строку, чтобы лимит подсказок не скрыл ошибку в конце.
  return work.split(/\n|(?<=[.!?;])\s+/u).some(part=>part.includes('=')&&
    withEvidence({brief:'',work:part},{items:[]}).checks?.some(x=>x.state==='conflict'&&x.key.startsWith('equation:')))
}
export const reviewable=x=>x.state==='waiting'||x.state==='accepted'&&equationConflict(x.answer)
export function signoff(r,{legacy=false}={}){
  const issues=[]
  if(r.doc.done.length!==r.spec.steps.length)issues.push('Проверьте все шаги плана.')
  if(!r.doc.text.trim())issues.push('Заполните общий результат.')
  else if(!legacy&&statusOnly(r.doc.text))issues.push('В общем результате пока только отметка о готовности. Добавьте сам результат или укажите, где его найти и что проверено.')
  else if(!legacy&&equationConflict(r.doc.text))issues.push('В общем результате неверное равенство. Исправьте расчёт до завершения.')
  if(r.doc.blocker.trim()||r.doc.questions.some(x=>x.blocking&&!x.answer.trim()))issues.push('Снимите препятствие и закройте обязательные вопросы.')
  if(r.invited.length)issues.push('Дождитесь ответов на приглашения или отмените оставшиеся.')
  if(r.spec.kind==='lesson'){
    if(r.members.length<2)issues.push('Для групповой практики нужен ещё один участник.')
    if(r.members.some(id=>!r.learners.find(x=>x.id===id&&x.state==='accepted')))issues.push('Каждому участнику нужна принятая практика.')
    if(!legacy&&r.learners.some(x=>x.state==='accepted'&&equationConflict(x.answer)))issues.push('В принятой практике есть неверный расчёт. Верните её на доработку.')
  }
  return issues
}
function student(id,done=[]){
  return {id,done,answer:'',state:'learning',reviewer:'',feedback:'',attempts:0}
}
function record(r,user,op,detail=''){
  const entry={seq:r.seq,time:r.updated,user,op,step:r.doc.step,detail}
  r.events=[entry,...r.events].slice(0,100)
}
function point(r,user,label){
  const p={seq:r.seq,user,time:r.updated,label,doc:r.doc}
  r.points=[p,...r.points].slice(0,6)
}
export function createRoom(owner,dept,input,allowed,now=Date.now()){
  exact(input,['spec','doc','invite'])
  const spec=readSpec(input.spec),doc=readDoc(input.doc,spec.steps.length)
  ok(group(input.invite,limit-1)&&validUser(owner)&&departments.some(d=>d.id===dept))
  if(!allowed(owner)||input.invite.some(id=>id===owner||!allowed(id)))deny()
  const r={id:crypto.randomUUID(),dept,owner,editor:owner,seq:1,revision:1,created:now,updated:now,finished:false,addedLesson:false,
    members:[owner],invited:[...input.invite],offer:null,spec,doc,points:[],events:[],posts:[],
    learners:spec.kind==='lesson'?[student(owner,doc.done)]:[]}
  record(r,owner,'create',input.invite.join(', '))
  point(r,owner,'При создании')
  return r
}
// При передаче редактор меняется только после явного принятия.
// Публикации и личные упражнения не меняют версию редактора.
export function advance(r,user,op,data,allowed,now=Date.now()){
  if(!allowed(user)||!seat(r,user))deny()
  const invited=r.invited.includes(user)
  if(invited&&!['join','decline'].includes(op))deny()
  if(!invited&&['join','decline'].includes(op))conflict()
  if(r.finished&&op!=='reopen')conflict()
  const editor=r.editor===user,host=r.owner===user
  const mustEdit=()=>{if(!editor)deny();if(!writable(r))conflict()}
  const keys=(...fields)=>exact(data,fields)
  const next={...r,seq:r.seq+1,updated:now}
  const change=doc=>{next.doc=doc;next.revision=next.seq}
  const done=(what='')=>{record(next,user,op,what);return next}
  const n=r.spec.steps.length
  switch(op){
    case 'invite':case 'withdraw':{
      keys('id')
      if(!host&&!editor)deny()
      const {id}=data
      if(op==='invite'){
        if(!validUser(id)||!allowed(id))deny()
        if(seat(r,id))conflict()
        ok(r.members.length+r.invited.length<limit)
        next.invited=[...r.invited,id]
      }else{
        if(!r.invited.includes(id)||r.offer?.to===id)conflict()
        next.invited=r.invited.filter(x=>x!==id)
      }
      return done(id)
    }
    case 'join':case 'decline':{
      keys()
      next.invited=r.invited.filter(x=>x!==user)
      if(op==='join'){
        next.members=[...r.members,user]
        if(r.spec.kind==='lesson')next.learners=[...r.learners,student(user)]
      }
      return done()
    }
    case 'save':case 'mark':case 'offer':{
      mustEdit()
      if(op==='offer')keys('doc','to','message')
      else if(op==='mark')keys('doc','label')
      else keys('doc')
      change(readDoc(data.doc,n))
      if(op==='offer'){
        if(data.to===user||!r.members.includes(data.to)||!allowed(data.to))deny()
        next.offer={to:data.to,message:cleanText(data.message,600,3),time:now}
        point(next,user,'Передача → '+data.to)
        return done(data.to+' · '+next.offer.message)
      }
      if(op==='mark'){
        const label=cleanText(data.label,100,1)
        point(next,user,label)
        return done(label)
      }
      // Объединяем фоновые сохранения, чтобы не вытеснять решения и передачи.
      if(r.events[0]?.op==='save'&&r.events[0].user===user&&r.events[0].step===next.doc.step)
        next.events=r.events.slice(1)
      return done()
    }
    case 'recover':{
      if(!host||editor)deny()
      keys('editor','confirmed','reason')
      if(data.editor!==r.editor||data.confirmed!==true)conflict()
      const reason=cleanText(data.reason,360,8)
      point(next,user,'До возврата роли редактора')
      next.editor=user
      next.revision=next.seq
      next.offer=null
      return done(r.editor+' → '+user+' · '+reason)
    }
    case 'restore':{
      mustEdit();keys('seq')
      const previous=r.points.find(x=>x.seq===data.seq)
      if(!previous)conflict()
      point(next,user,'Перед восстановлением')
      change(previous.doc)
      return done(previous.label)
    }
    case 'accept':case 'cancel':case 'refuse':{
      keys()
      if(!r.offer)conflict()
      if(op==='cancel'?!editor:r.offer.to!==user)deny()
      next.offer=null
      next.revision=next.seq
      if(op==='accept')next.editor=user
      return done(op==='cancel'?r.offer.to:r.editor)
    }
    case 'finish':
      mustEdit();keys()
      if(signoff(r).length)conflict()
      next.finished=true;next.revision=next.seq
      point(next,user,'Итог работы')
      return done()
    case 'reopen':
      keys()
      if(!host&&!editor)deny()
      if(!r.finished)conflict()
      next.finished=false;next.revision=next.seq
      return done()
    case 'post':{
      keys('step','text')
      ok(num(data.step,n-1))
      const post={user,time:now,step:data.step,text:cleanText(data.text,1000,1)}
      next.posts=[...r.posts,post].slice(-60)
      return done()
    }
    case 'teach':{
      mustEdit();keys('practice')
      if(r.spec.kind!=='work')conflict()
      next.spec=readSpec({...r.spec,kind:'lesson',practice:data.practice})
      next.addedLesson=true
      next.learners=r.members.map(id=>student(id))
      next.revision=next.seq
      return done()
    }
    case 'unteach':{
      mustEdit();keys()
      if(r.spec.kind!=='lesson'||!r.addedLesson||r.learners.some(x=>x.done.length||x.attempts))conflict()
      next.spec={...r.spec,kind:'work',practice:''}
      next.addedLesson=false
      next.learners=[]
      next.revision=next.seq
      return done()
    }
    case 'study':case 'submit':case 'approve':case 'revise':{
      if(r.spec.kind!=='lesson')deny()
      const review=op==='approve'||op==='revise'
      const id=review?data?.id:user
      const old=r.learners.find(x=>x.id===id)
      if(!old||review&&id===user)deny()
      const learner={...old}
      if(review){
        keys('id','feedback')
        if(!reviewable(old)||op==='approve'&&equationConflict(old.answer))conflict()
        learner.feedback=cleanText(data.feedback,600,5)
        learner.reviewer=user
        learner.state=op==='approve'?'accepted':'revise'
      }else{
        if(!['learning','revise'].includes(old.state))conflict()
        if(op==='study'){
          keys('step')
          ok(num(data.step,n-1))
          if(old.done.includes(data.step))conflict()
          learner.done=[...old.done,data.step].sort((a,b)=>a-b)
        }else{
          keys('answer')
          if(old.done.length!==n)conflict()
          learner.answer=cleanText(data.answer,3000,12)
          learner.attempts++
          learner.reviewer='';learner.feedback='';learner.state='waiting'
        }
      }
      next.learners=r.learners.map(x=>x.id===id?learner:x)
      return done(review?id:op==='study'?String(data.step+1):'')
    }
    default:throw new TypeError('UNKNOWN_ROOM_OPERATION')
  }
}
export function summary(r,user){
  const access=seat(r,user)
  if(!access)deny()
  const short={id:r.id,owner:r.owner,access,title:r.spec.title,kind:r.spec.kind,seq:r.seq,updated:r.updated}
  if(access==='invited')return short
  return {...short,finished:r.finished,editor:r.editor,step:r.doc.step,done:r.doc.done.length,total:r.spec.steps.length,
    people:r.members.length,waiting:r.offer?.to||'',label:r.spec.steps[r.doc.step].name}
}

// Пакет автономной версии содержит только общие данные и учебные псевдонимы.
export function readRoom(r,dept){
  exact(r,['id','dept','owner','editor','seq','revision','created','updated','finished','addedLesson','members','invited','offer','spec','doc','points','events','posts','learners'])
  ok(uuid(r.id)&&r.dept===dept&&departments.some(d=>d.id===dept)&&num(r.seq,Number.MAX_SAFE_INTEGER-1,1)&&num(r.revision,r.seq,1)&&time(r.created)&&time(r.updated)&&typeof r.finished==='boolean')
  const known=id=>typeof id==='string'&&Object.hasOwn(seats,id)
  const active=id=>known(id)&&r.members.includes(id)
  ok(Array.isArray(r.members)&&Array.isArray(r.invited)&&group([...r.members,...r.invited])&&[...r.members,...r.invited].every(known))
  ok(active(r.owner)&&active(r.editor))
  const spec=readSpec(r.spec),n=spec.steps.length
  ok(typeof r.addedLesson==='boolean'&&(!r.addedLesson||spec.kind==='lesson'))
  const doc=readDoc(r.doc,n)
  if(r.offer!==null){
    exact(r.offer,['to','message','time'])
    ok(!r.finished&&active(r.offer.to)&&r.offer.to!==r.editor&&time(r.offer.time))
    cleanText(r.offer.message,600,3)
  }
  for(const p of rows(r.points,6)){
    exact(p,['seq','time','user','doc','label'])
    ok(num(p.seq,r.seq,1)&&time(p.time)&&active(p.user))
    cleanText(p.label,100,1);readDoc(p.doc,n)
  }
  for(const p of rows(r.posts,60)){
    exact(p,['step','user','time','text'])
    ok(num(p.step,n-1)&&time(p.time)&&active(p.user))
    cleanText(p.text,1000,1)
  }
  for(const p of rows(r.events,100)){
    exact(p,['step','op','user','time','seq','detail'])
    ok(num(p.step,n-1)&&time(p.time)&&known(p.user)&&num(p.seq,r.seq,1)&&typeof p.op==='string'&&Object.hasOwn(verbs,p.op))
    cleanText(p.detail,700)
  }
  ok(rows(r.learners,limit).length===(spec.kind==='lesson'?r.members.length:0)&&new Set(r.learners.map(x=>x.id)).size===r.learners.length)
  for(const x of r.learners){
    exact(x,['id','done','state','answer','feedback','reviewer','attempts'])
    ok(active(x.id)&&num(x.attempts,100000)&&['learning','waiting','accepted','revise'].includes(x.state))
    indices(x.done,n)
    const marked=x.state==='accepted'||x.state==='revise'
    ok(marked?active(x.reviewer)&&x.reviewer!==x.id:x.reviewer==='')
    cleanText(x.feedback,600,marked?5:0)
    cleanText(x.answer,3000,x.state==='learning'?0:12)
    if(x.state!=='learning')ok(x.done.length===n)
  }
  // Старые завершённые документы должны по-прежнему открываться.
  if(r.finished)ok(!signoff(r,{legacy:true}).length)
  return {...r,spec,doc}
}
export function readSpaceFile(text,dept){
  ok(typeof text==='string'&&text.length<=2400000&&new TextEncoder().encode(text).length<=2400000)
  const data=JSON.parse(text)
  exact(data,['format','room'])
  ok(data.format==='happy-workspace-1')
  return readRoom(data.room,dept)
}
