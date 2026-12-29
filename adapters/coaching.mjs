import {Buffer} from '../runtime.mjs'
import { createHash, randomUUID } from '../runtime.mjs'
import { briefSource, briefPlan } from '../brief.mjs'
import { roleProfile } from '../profile.mjs'
import { analyzeTask, checkAnswer } from '../quality.mjs'
import { modelResult } from '../explain.mjs'
import { freshContext, findDept } from '../mentor.mjs'
import { riskReason } from '../privacy.mjs'
import { lookupKnowledge } from '../knowledge.mjs'
import { verifiedRevision, explainStep } from './revision.mjs'
import { localReview, normalizeBriefText } from '../review-local.mjs'

const fail=()=>{throw new TypeError('INVALID_INPUT')}
const checkText=(text,n)=>{
  if(typeof text!=='string'||text.length>n||!text.trim()||riskReason(text))fail()
}
const checkedProfile=({dept,mode,role})=>{
  const department=findDept(dept)
  if(!department?.roles.includes(role)||!['new','pro'].includes(mode))fail()
  return {department:department.name,role,mode}
}
const failure=err=>err.name==='TimeoutError'?'timeout':err.message==='MODEL_BUSY'?'busy':
  err.message==='REJECTED'?'output':['auth','network','rate','service','quota','request','output','access','model'].includes(err.issue)?err.issue:'service'

// Лимит включается до запроса к поставщику. Голос и анализ расшифровки — два отдельных вызова.
export function providerBudget(model,speech) {
  let calls=[],busy=0
  async function run(fn){
    const now=Date.now()
    calls=calls.filter(time=>now-time<60000)
    if(calls.length>=12||busy>=3)throw Error('MODEL_BUSY')
    busy++
    calls.push(now)
    try{return await fn()}finally{busy--}
  }
  return {
    enabled:model.enabled, sound:!!speech?.enabled,
    answer:r=>run(()=>model.answer(r)),
    transcribe:r=>run(()=>speech.transcribe(r)),
    speak:r=>run(()=>speech.speak(r))
  }
}

export function checkFrames(kind,frames){
  if(!['photo','screen','video'].includes(kind)||!Array.isArray(frames)||!frames.length||frames.length>(kind==='video'?4:1))fail()
  for(const frame of frames){
    if(typeof frame!=='string'||frame.length>734000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(frame))fail()
    const raw=frame.slice(23)
    const b=Buffer.from(raw,'base64')
    if(b.length>550000||b.length<32||b[0]!==255||b[1]!==216||b[2]!==255||b.at(-2)!==255||b.at(-1)!==217||b.toString('base64')!==raw)fail()
    let dimensions=false
    for(let i=2;i+8<b.length;){
      if(b[i]!==255)break
      const code=b[i+1],length=b.readUInt16BE(i+2)
      if(code===0xda||length<2||i+length+2>b.length)break
      if([0xc0,0xc1,0xc2].includes(code)&&length>=8){
        const h=b.readUInt16BE(i+5),w=b.readUInt16BE(i+7)
        if(!h||!w||h>4096||w>4096||h*w>6_000_000)fail()
        dimensions=true
        break
      }
      i+=length+2
    }
    if(!dimensions)fail()
  }
  return frames
}
export async function explainRequest(route,data,provider,signal){
  const profile=checkedProfile(data)
  const brief=route==='brief'
  const revise=brief&&data.revise===true
  const step=route==='brief-step'
  const {question,attachment}=data
  checkText(question,brief?8000:1024)
  if(data.history!==undefined||data.confirmed!==true||data.online!==true||!provider.enabled)fail()
  if(!brief&&!step&&(!attachment||typeof attachment!=='object'))fail()
  const kind=brief||step?undefined:attachment.kind
  const voice=kind==='voice'
  if(voice&&(!provider.sound||attachment.frames!==undefined))fail()
  const frames=brief||step||voice?undefined:checkFrames(kind,attachment.frames)
  const prepared=revise?{...data,question:normalizeBriefText(question)}:data
  const local=brief?briefPlan(prepared):null
  if(revise)local.clarify=''
  const info=brief?briefSource(prepared):undefined
  let usage={},transcript='',quality
  const onUsage=tokens=>{if(Number.isSafeInteger(tokens)&&tokens>0)usage={tokens}}
  try{
    if(step){
      const text=await explainStep(data,profile,provider,signal,onUsage)
      return {text,provider:'openai',...usage}
    }
    if(voice){
      transcript=await provider.transcribe({audio:attachment.audio,signal})
      checkText(transcript,1400)
      signal?.throwIfAborted()
    }
    const prompt=transcript?question+'\nГолосовое сообщение сотрудника. '+transcript:question
    checkText(prompt,brief?8000:2700)
    const lookup=brief?null:lookupKnowledge(prompt.slice(0,1200),data.dept)
    const source=brief?info:lookup.ambiguous?null:lookup.matches[0]
    const allowed=source&&source.kind!=='team'&&!source.id.startsWith('e-')
    const {focus,goal}=roleProfile(data.dept,data.role)
    const related=brief?local.steps.includes(focus):allowed&&source.dept===data.dept
    const taskKind=brief?'brief':'media'
    const {complexity,depth,instruction}=analyzeTask({question:prompt,mode:profile.mode,kind:taskKind})
    const answer=await provider.answer({...profile,instruction,...(related?{focus,goal}:{}),question:prompt,history:[],sources:allowed?[source]:[],general:!allowed,
      format:revise?'revision':brief?'brief':'media',kind,frames,signal,onUsage})
    if(revise&&(!answer?.guide||!answer.revision))throw Error('REJECTED')
    const result=modelResult(revise?{...answer.guide,clarify:''}:answer)
    if(brief&&!result.guide)throw Error('REJECTED')
    if(revise)result.revision=verifiedRevision(answer.revision,data,local)
    quality=checkAnswer({...result,question:prompt,source:brief?prompt:allowed?source:null,kind:taskKind,mode:profile.mode})
    if(revise&&quality.ok){
      const {draft,changes,suggestions,questions}=result.revision
      const parts=[draft,...changes,...suggestions,...questions.flatMap(q=>[q.ask,q.why])]
      for(const text of parts){
        quality=checkAnswer({text,question:prompt,source:prompt,kind:'brief',mode:profile.mode})
        if(!quality.ok)break
      }
    }
    if(!quality.ok)throw Error('REJECTED')
    return {...result,quality,task:{complexity,depth},context:freshContext(),provider:'openai',...usage,
      ...(transcript?{transcript}:{}),...(allowed?{source:{id:source.id,kind:source.kind,title:source.title}}:{general:true})}
  }catch(err){
    if(err instanceof TypeError)throw err
    if(step)return {fallback:true,provider:'local',issue:failure(err),...usage}
    const base=brief?modelResult(local):{text:'Не удалось разобрать вложение. Опишите, что ожидали и что получилось, или попробуйте другой фрагмент.'}
    if(revise)base.revision=localReview(data,local)
    return {...base,...usage,...(quality?{quality}:{}),...(transcript?{transcript}:{}),provider:'local',fallback:true,issue:failure(err),context:freshContext()}
  }
}

// Разрешение на MP3 — только для этого уже сгенерированного ответа. Текст и запись не храним.
export function voiceReceipts(provider){
  const permits=new Map()
  const signature=({dept,role,mode},text)=>createHash('sha256').update(JSON.stringify([dept,role,mode,text])).digest('hex')
  return {
    issue(profile,answer){
      if(provider.sound&&answer.provider==='openai'&&answer.text?.length<=3000&&!riskReason(answer.text)){
        for(const [key,p] of permits)if(p.until<Date.now())permits.delete(key)
        while(permits.size>=100)permits.delete(permits.keys().next().value)
        const ticket=randomUUID()
        permits.set(ticket,{hash:signature(profile,answer.text),until:Date.now()+30*60000})
        return {...answer,ticket}
      }
      return answer
    },
    async speak(data,signal){
      checkedProfile(data)
      const {ticket,text}=data
      checkText(text,3000)
      const receipt=permits.get(ticket)
      if(data.confirmed!==true||data.online!==true||!receipt||receipt.until<Date.now()||receipt.hash!==signature(data,text))fail()
      permits.delete(ticket)
      try{return {audio:await provider.speak({text,signal})}}
      catch(err){return {issue:failure(err)}}
    }
  }
}
