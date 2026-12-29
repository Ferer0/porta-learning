import { readPapers,sizeLimit,destinations } from './instructions.mjs'
import { cases,byDept,source,examples,checkAnswer,challenge,modes,defaults,setupOptions,experimentsFor,experiments } from './workshop-core.mjs'
import { guard,localReply } from './teacher-logic.mjs'
import { vendors } from './teacher-guide.mjs'

const small=(v,max=650)=>typeof v==='string'&&v.length<=max&&!guard(v,Math.max(max,3))?v:''
const valid=(map,v)=>typeof v==='string'&&Object.hasOwn(map,v)
const choose=(map,v,fallback)=>valid(map,v)?v:fallback
const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:0
export const startTalk=(id,mode='together')=>({id,mode,turns:[],text:'',external:'',hint:false})
export const startLab=(vendor,id,type='model')=>({id,type,slots:experimentsFor(type,vendor,id),selected:0,rounds:[]})
export function initTraining(dept,mode,vendor){
 const id=byDept(dept)
 return {setup:{...defaults(),task:'other',level:mode},trial:0,testAnswer:'',talk:startTalk(id),lab:startLab(vendor,id),
  versions:[],notes:[],useful:'',continued:false,room:crypto.randomUUID(),last:[]}
}
export const hard=t=>['exam','hard'].includes(t.mode)
export const endAt=t=>hard(t)?4:3
export function promptFor(t){
 const c=cases[t.id]
 return [t.mode==='error'?'Исправьте черновик по сводке.':'Сформулируйте задание для '+c.audience+'.',c.change,hard(t)?c.test:'Откройте новый чат и передайте задачу с актуальными фактами. Впишите готовый результат и нерешённый вопрос.',
  'Подготовьте передачу в новый чат. Укажите актуальные факты, результат и нерешённый вопрос.'][t.turns.length]
}
function follows(id,v,step){
 const re={
 ad:[/море/iu,/15\s*%/iu],
 stock:[/16\s*пар/iu,/19\s*пар/iu],
 support:[/север/iu,/подтвер|принят/iu]}
 return re[id][step-1].test(v)&&/измени|обнов|замен|исправ|теперь|пересч|укаж|актуа|поменя|вместо|сохрани/iu.test(v)
}
export function makeTurn(t){
 const k=t.turns.length,n=hard(t)?2:1,final=k===endAt(t)-1,stage=Math.min(k,n)
 const text=t.text.trim()
 if(k>=endAt(t)||guard(text,650)||t.external.trim()&&guard(t.external,1200))throw new TypeError('INVALID_TURN')
 const c=cases[t.id]
 let missed=[]
 if(!k){
  missed=challenge(t.id,text).filter(x=>!x[1]).map(x=>x[2])
  if(t.mode==='lean'&&text.length>160)missed.push('Уберите повторы и сократите запрос до 160 знаков.')
  if(t.mode==='error'&&!/исправ|ошиб|убери|убрать|невер|вместо|неточ/iu.test(text))missed.push('Укажите, что именно неверно в черновике.')
 }else if(!final){
  if(!follows(t.id,text,k))missed.push('Назовите новое значение и действие, которое нужно выполнить.')
  if(!/остальн|сохран|только|не меня|без измен|пересч|прежн/iu.test(text))missed.push('Уточните, что меняется и какие условия нужно сохранить.')
 }
 const answer=final?text:t.external.trim()||(!k&&missed.length?c.weak:k&&!follows(t.id,text,k)?t.turns.at(-1).answer:examples(t.id,stage))
 const result=checkAnswer(t.id,answer,stage)
 const errors=result.checks.filter(x=>!x.ok).map(x=>x.label)
 const from=final?'Передача':t.external.trim()?'Из внешнего чата':'Учебная имитация'
 return {text,answer,from,missed,errors,stage}
}
export function finish(t){
 const last=t.turns.at(-1)
 return {id:t.id,mode:t.mode,at:Date.now(),help:t.hint||['explain','show','together'].includes(t.mode),
  misses:t.turns.reduce((n,x)=>n+x.missed.length+x.errors.length,0),saved:!!last&&!last.errors.length,
  changes:t.turns.map(x=>x.text.length),real:t.turns.some(x=>x.from==='Из внешнего чата')}
}
export function nextTraining(t,x){
 const copy={...t,text:'',external:'',turns:[...t.turns,x]}
 return copy
}
export function transferPrompt(t){
 const c=cases[t.id]
 return [t.text.trim(),...(!t.turns.length?[source(t.id),...(t.mode==='error'?['Черновик для исправления\n'+c.weak]:[])]:[])].join('\n\n')
}
export function withPaper(lab,paper){
 if(lab.type!=='prompt'||!valid(destinations,paper.key)||guard(paper.text,sizeLimit))throw new TypeError('INVALID_PAPER')
 lab.fromPaper={key:paper.key,text:paper.text}
 lab.slots[0].prompt=lab.slots[1].prompt
 lab.slots[0].setting='До · без инструкции'
 lab.slots[1].setting='После · с инструкцией'
 return lab
}
export function changedChecks(rows){
 const [before,after]=rows
 if(!before||!after)return []
 return after.report.checks.flatMap((check,j)=>{
  const old=before.report.checks[j]
  if(!old||old.label!==check.label||old.ok===check.ok)return []
  return [(check.ok?'Теперь выполнено':'Перестало выполняться')+' — '+check.label]
 })
}
export function promptLab(lab,k){
 const item=lab.slots[k]
 const q=!lab.fromPaper&&['size','prompt'].includes(lab.type)?item.prompt:lab.slots[0].prompt
 const prefix=lab.fromPaper&&k===1?lab.fromPaper.text.trim()+'\n\n':''
 return prefix+q.trim()+'\n\nУчебные данные\n'+item.info
}
export function labName(x){return x.origin==='api'?'OpenAI API · '+x.model:vendors[x.v]+(x.model?' · '+x.model:'')}
export function measure(lab){
 return lab.slots.map((x,k)=>{
  if(!x.answer.trim())return null
  const report=checkAnswer(lab.id,x.answer)
  const values=[x.input,x.output]
  const total=values.every(v=>v!=null&&String(v).trim()!==''&&Number.isSafeInteger(Number(v))&&Number(v)>=0)
   ?Number(x.input)+Number(x.output):x.total
  return {k,report,total,chars:promptLab(lab,k).length,source:x.origin==='api'?'API':x.origin==='demo'?'Пример':'Вставлено вручную'}
 })
}
// Сравниваем только фактически заполненные показатели у актуальных ответов.
export function compareMeasures(rows,slots){
 const fit=rows.filter(r=>r?.report.ok&&slots[r.k].origin!=='demo'&&!slots[r.k].stale&&!slots[r.k].problem)
 if(fit.length<2)return []
 return ['tokens','seconds','cost','changes'].flatMap(key=>{
  const values=fit.map(r=>key==='tokens'?r.total:slots[r.k][key])
  if(values.some(v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))||Number(v)<0))return []
  const min=Math.min(...values),max=Math.max(...values)
  return [{key,min,max,winners:fit.filter((r,i)=>Number(values[i])===min).map(r=>r.k+1)}]
 })
}
export function localConversation(req,d){
 const prev=d.log.filter(x=>x.room===req.room&&x.lesson===req.lesson&&x.vendor===req.vendor&&x.topic===req.topic).at(-1)
 if(!prev||!req.room||req.task!=='ask'||!/(?:проще|подробнее|продолж|что дальше|почему так|ещ[её] пример|и дальше|как это|объясни ещё|как проверить это)/iu.test(req.question))return localReply(req)
 const next=localReply({...req,question:prev.context||prev.text,level:Math.min(2,req.level+1)})
 return {...next,context:prev.context||prev.text,point:'Продолжим тему «'+(prev.context||prev.text).slice(0,115)+'». '+next.point,
  action:/пример/iu.test(req.question)?localReply({...req,task:'drill'}).point:next.action,
  question:'Попробуйте применить этот шаг к своей учебной задаче. '+next.question}
}
export function contextSummary(state,req){
 if(!state.continued)return {}
 const previous=state.last.filter(t=>t.topic===req.topic&&t.lesson===req.lesson&&t.vendor===req.vendor)
 return {room:state.room,previous:previous.slice(-2).map(t=>t.value)}
}
export function keepTurn(state,req,result){
 if(req.room!==state.room||!result?.receipt||result.provider!=='openai')return
 state.last=[...state.last.slice(-5),{topic:req.topic,lesson:req.lesson,vendor:req.vendor,value:{
  question:req.question,reply:[result.reply.point,result.reply.action,result.reply.question].join('\n').slice(0,620),receipt:result.receipt}}]
}
// Внешние ответы, модельные квитанции и черновики лаборатории остаются только в памяти страницы.
const surveyFields=['position','goalSkill','daily','hobby']
const surveyValues=x=>Object.fromEntries(surveyFields.map(k=>[k,small(x?.[k],80)]))
export function savedPapers(raw){
 const result={}
 for(const key of Object.keys(destinations)){
  const item=raw?.[key],text=small(item?.text,sizeLimit)
  if(text&&Number.isSafeInteger(item.at)&&item.at>0&&item.at<=8640000000000000)result[key]={text,at:item.at}
 }
 return result
}
export function trainingSnapshot(w){
 const {setup,notes,useful,lab,talk}=w
 return {setup:{...setup,...surveyValues(setup),paperVersions:savedPapers(setup.paperVersions),papers:readPapers(setup),draft:small(setup.draft,sizeLimit)},notes,useful,labRounds:lab.rounds,mode:talk.mode,id:talk.id}
}
export function restoreTraining(raw,dept,mode,vendor){
 const w=initTraining(dept,mode,vendor)
 if(typeof raw!=='string'||raw.length>48000)return w
 let a
 try{a=JSON.parse(raw)}catch{return w}
 const x=w.setup
 if(!a||typeof a!=='object')return w
 for(const [k,[,opts]] of Object.entries(setupOptions))x[k]=choose(opts,a.setup?.[k],x[k])
 Object.assign(x,surveyValues(a.setup))
 x.profileDirty=a.setup?.profileDirty===true
 x.paperVersions=savedPapers(a.setup?.paperVersions)
 x.papers=readPapers(a.setup)
 x.draft=small(x.papers[x.space]??a.setup?.draft,sizeLimit)
 for(const target of Object.keys(destinations)){
  const checks=a.setup?.checks?.[target]
  if(checks)x.checks[target]=Object.fromEntries([0,1,2].filter(j=>['ok','retry'].includes(checks[j])).map(j=>[j,checks[j]]))
 }
 x.step=integer(a.setup?.step,3)
 if(x.step===3&&!x.draft)x.step=2
 for(let k=0;k<10;k++)if(['done','missing'].includes(a.setup?.marks?.[k]))x.marks[k]=a.setup.marks[k]
 for(let k=0;k<3;k++)if(['ok','retry'].includes(a.setup?.results?.[k]))x.results[k]=a.setup.results[k]
 w.useful=choose(modes,a.useful,'')
 w.talk=startTalk(choose(cases,a.id,choose(cases,x.task,w.talk.id)),choose(modes,a.mode,'together'))
 if(Array.isArray(a.notes))for(const item of a.notes.slice(-10)){
  if(!item||!valid(cases,item.id)||!valid(modes,item.mode)||!integer(item.at,Date.now()+60000))continue
  w.notes.push({id:item.id,mode:item.mode,at:item.at,help:!!item.help,real:!!item.real,misses:integer(item.misses,60),saved:item.saved===true,changes:Array.isArray(item.changes)?item.changes.slice(0,4).map(n=>integer(n,650)):[]})
 }
 if(Array.isArray(a.labRounds))for(const row of a.labRounds.slice(-8)){
  if(!row||!valid(cases,row.id)||!valid(experiments,row.type)||!integer(row.at,Date.now()+60000)||!Array.isArray(row.scores))continue
  w.lab.rounds.push({id:row.id,type:row.type,at:row.at,scores:row.scores.slice(0,3).map(n=>n===null?null:integer(n,5)),demo:!!row.demo})
 }
 return w
}
