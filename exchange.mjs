import { riskReason } from './privacy.mjs'
import { questionTitles } from './review-local.mjs'
import { assembledDraft, pending } from './revision.mjs'
import { departments } from './knowledge.mjs'
import { pairs } from './field-cases.mjs'

export function requireValid(ok){if(!ok)throw new TypeError('INVALID_EXCHANGE')}
export function exact(o,names){
  requireValid(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===names.length&&names.every(k=>Object.hasOwn(o,k)))
}
export const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
export function cleanText(x,max=500,min=0){
  requireValid(typeof x==='string'&&x.trim().length>=min&&x.length<=max&&!riskReason(x)&&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\p{Cf}\ud800-\udfff]|(?:https?|file|javascript|data):|www\.|[\w-]{30,}/iu.test(x))
  return x.trim()
}
export function checkTask(raw){
  exact(raw,['body','steps','done','step','check','outcome','blocker','next','deadline','questions'])
  const {steps,done,step,questions}=raw
  requireValid(Array.isArray(steps)&&steps.length>0&&steps.length<=6&&Array.isArray(done)&&done.length<=steps.length)
  const isStep=n=>Number.isSafeInteger(n)&&n>=0&&n<steps.length
  requireValid(isStep(step)&&done.every(isStep)&&new Set(done).size===done.length)
  requireValid(Array.isArray(questions)&&questions.length<=8)
  const result={body:cleanText(raw.body,10000,3),steps:steps.map(s=>cleanText(s,700,1)),done:[...done].sort((a,b)=>a-b),
    step,check:cleanText(raw.check,750,1),outcome:cleanText(raw.outcome,1500),blocker:cleanText(raw.blocker,500),
    next:cleanText(raw.next,700,1),deadline:cleanText(raw.deadline,100),questions:questions.map(q=>{
      exact(q,['id','ask','blocking'])
      requireValid(typeof q.id==='string'&&Object.hasOwn(questionTitles,q.id)&&typeof q.blocking==='boolean')
      return {id:q.id,ask:cleanText(q.ask,260,1),blocking:q.blocking}
    })}
  requireValid(!riskReason([result.body,...result.steps,result.check,result.outcome,result.blocker,result.next,result.deadline,...result.questions.map(q=>q.ask)].join(' ')))
  return result
}
export function snapshot(message){
  const r=message.revision, {steps,check}=message.guide,done=message.done||[]
  const next=steps.findIndex((_,i)=>!done.includes(i))
  const step=next<0?r.step:done.includes(r.step)?next:r.step
  return {body:assembledDraft(r),steps:[...steps],step,check,done:[...done],
    outcome:message.handoff?.outcome||'',blocker:message.handoff?.blocker||'',deadline:message.handoff?.deadline||'',
    next:message.handoff?.step===step&&message.handoff.next&&message.handoff.allDone===(next<0)?message.handoff.next:next<0?'Проверить итог перед сдачей':steps[step],
    questions:pending(r).map(({id,ask,blocking})=>({id,ask,blocking}))}
}
// Получатель начинает отдельную редакцию. Переписка, история попыток,
// исходные ключи, настройки и файлы отправителя не входят в контракт.
export function receiveTask(raw,ref){
  const t=checkTask(raw)
  requireValid(uuid(ref))
  const uid=crypto.randomUUID()
  const guide={title:'Принятое ТЗ',summary:'Проверьте переданные отметки и продолжите с выбранного шага.',method:'',steps:t.steps,
    check:t.check,example:'',mistake:'',clarify:''}
  const questions=t.questions.map(q=>({...q,why:'Уточнение осталось открытым при передаче.'}))
  const revision={uid,tab:'plan',step:t.step,draft:t.body,changes:[],suggestions:[],accepted:[],questions,answers:questions.map(()=>'')}
  return {role:'assistant',brief:true,provider:'relay',privateSource:true,text:'Переданное ТЗ · '+t.body.slice(0,100),
    guide,done:t.done,revision,handoff:{ref,step:t.step,allDone:t.done.length===t.steps.length,outcome:t.outcome,blocker:t.blocker,deadline:t.deadline,next:t.next}}
}
export function filePacket(task,dept){
  requireValid(departments.some(d=>d.id===dept))
  return {format:'happy-task-1',ref:crypto.randomUUID(),dept,task:checkTask(task)}
}
export function readPacket(text,dept){
  requireValid(typeof text==='string'&&text.length<=65536&&new TextEncoder().encode(text).length<=65536)
  const data=JSON.parse(text)
  exact(data,['format','ref','dept','task'])
  requireValid(data.format==='happy-task-1'&&uuid(data.ref))
  if(data.dept!==dept)throw Error('Это задание другого отдела. Проверьте получателя и профиль.')
  return {...data,task:checkTask(data.task)}
}
export const rubrics=['Сверил источник и его версию','Проверил исходные данные','Объяснил решение и ограничения','Назвал следующий шаг и способ проверки']
export function invitation(kind,payload){
  if(kind==='task')return checkTask(payload)
  if(kind==='pair'){
    if(payload?.scenario==='lesson'){
      exact(payload,['scenario','swap','skill','exercise','criterion'])
      requireValid(typeof payload.swap==='boolean')
      const result={scenario:'lesson',swap:payload.swap,skill:cleanText(payload.skill,160,3),exercise:cleanText(payload.exercise,800,3),criterion:cleanText(payload.criterion,710,3)}
      requireValid(!riskReason([result.skill,result.exercise,result.criterion].join(' ')))
      return result
    }
    exact(payload,['scenario','swap'])
    requireValid(typeof payload.swap==='boolean')
    requireValid(typeof payload.scenario==='string'&&Object.hasOwn(pairs,payload.scenario))
    return {scenario:payload.scenario,swap:payload.swap}
  }
  if(kind==='observe'){
    exact(payload,['skill','example'])
    return {skill:cleanText(payload.skill,140,3),example:cleanText(payload.example,500,3)}
  }
  throw new TypeError('INVALID_KIND')
}
export function pairPick(pick){
  exact(pick,['choice','reason'])
  requireValid(Number.isInteger(pick.choice)&&pick.choice>=0&&pick.choice<3)
  return {choice:pick.choice,reason:cleanText(pick.reason,460,5)}
}
export function observation(data){
  exact(data,['marks','note'])
  requireValid(Array.isArray(data.marks)&&data.marks.length===rubrics.length&&data.marks.every(v=>typeof v==='boolean'))
  return {marks:[...data.marks],note:cleanText(data.note,460,5)}
}
export function transition(row,who,action,input){
  const {from,to,kind,stage}=row
  const sender=who===from,receiver=who===to
  if(!sender&&!receiver)throw Error('PILOT_DENIED')
  if(['revoked','declined','finished'].includes(stage))throw Error('REVIEW_CONFLICT')
  const go=(stage,more={})=>({...row,stage,...more,version:row.version+1})
  if(stage==='offered'){
    if(action==='revoke'&&sender)return go('revoked',{payload:null})
    if(action==='decline'&&receiver)return go('declined',{payload:null})
    if(action==='accept'&&receiver)return go('active')
  }
  if(stage==='active'&&kind==='task'&&receiver){
    if(action==='progress'||action==='complete'){
      const payload=checkTask(input)
      if(action==='complete')requireValid(payload.done.length===payload.steps.length&&!payload.questions.some(q=>q.blocking))
      return go(action==='complete'?'finished':'active',{payload})
    }
  }
  if(stage==='active'&&kind==='observe'&&receiver&&action==='assess')return go('finished',{assessment:observation(input)})
  if(kind==='pair'){
    if(stage==='active'&&action==='choose'){
      const seat=sender?'a':'b'
      if(row[seat])throw Error('REVIEW_CONFLICT')
      return go((sender?row.b:row.a)?'discuss':'active',{[seat]:pairPick(input)})
    }
    if(stage==='discuss'&&action==='conclude'){
      const seat=sender?'noteA':'noteB'
      if(row[seat])throw Error('REVIEW_CONFLICT')
      return go((sender?row.noteB:row.noteA)?'finished':'discuss',{[seat]:cleanText(input,460,5)})
    }
  }
  throw Error('REVIEW_CONFLICT')
}
export function publicExchange(row,who){
  if(![row.from,row.to].includes(who))throw Error('PILOT_DENIED')
  const copy={...row}
  if(row.stage==='active'&&row.kind==='pair')delete copy[who===row.from?'b':'a']
  return copy
}
