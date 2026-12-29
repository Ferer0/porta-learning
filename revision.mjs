import { riskReason } from './privacy.mjs'
import { questionTitles, normalizeBriefText } from './review-local.mjs'
import { briefPlan, briefSource } from './brief.mjs'
import { modelResult } from './explain.mjs'

// Уже написанное задание открываем без ещё одной платной отправки.
// Вопрос про сам термин «ТЗ» остаётся вопросом наставнику.
export function briefIntent(value) {
  const text = value.trim()
  const direct = /^(?:(?:пожалуйста|можешь|помоги|давай|нужно)[, ]+){0,3}(?:(?:доработа(?:й(?:те)?|ть)|улучш(?:и(?:те)?|ить)|исправ(?:ь(?:те)?|ить)|проверь(?:те)?|разбери(?:те)?|проанализируй(?:те)?|допиши(?:те)?|дополни(?:те)?|отредактируй(?:те)?|доработка|разбор)(?:\s+(?:мне|это|мое|моё|наше|данное|следующее|вот|мое|текущее)){0,3}|(?:вот|моё|мое|наше|есть|вот моё|вот мое|получил|получила))\s+(?:т\.?\s*з\.?|техническо(?:е|го) задани[ея])(?=$|[\s:,.!–—-])/iu
  const label = /^(?:тз|техзадание|техническое задание)(?:\s*[:–—-]\s*|[ \t]*\r?\n+|$)/iu
  const match = text.match(direct) || text.match(label)
  if(match){
    const body=text.slice(match[0].length).replace(/^[\s:,.!–—-]+/u,'').replace(/^и (?:разбей (?:его )?на (?:шаги|пункты)|исправь (?:в нем |в нём )?ошибки|дополни его)[:.\s]+/iu,'').trim()
    if(!body || /^(?:(?:из|в) (?:моего |этом )?(?:предыдущего сообщения|чате)|выше|пожалуйста)[.?!]*$/iu.test(body))return {open:true}
    return {question:body}
  }
  const fields=text.match(/(?:^|[\n;.!?]\s*)\s*(?:цель|задача|задачи|исходные данные|дано|результат|требования|срок(?:и| сдачи)?|ограничения|формат|критерии(?: при[её]мки)?|на выходе)\s*[:–—-]/giu)
  if(fields?.length>=2 && !/^(?:почему|зачем|когда|как |что |объясни|чем |где |покажи)/iu.test(text))return {question:text}
  if(/^(?:задача|задание|задача от руководителя|требования)\s*[:–—-]\s*\S/iu.test(text)&&!text.endsWith('?'))return {question:text}
  if(/^тз\s+(?:на\s+|нужно|сдела|провер|по\s+|созда|подготов|для\s+|разработ|собра|улучш|запусти)/iu.test(text)&&!text.endsWith('?'))return {question:text}
  return null
}

export function reviewCommand(text) {
  const q=text.trim().toLowerCase().replaceAll('ё','е').replace(/[.!? ]+$/u,'')
  if(/^(?:что (?:можно |важно |надо |еще )?(?:уточнить|спросить)|какие вопросы (?:нужно )?задать)(?: (?:у )?(?:руководителя|руководства|начальника|заказчика|руководству|руководителю|заказчику))?(?: по (?:этому )?тз)?$/u.test(q))return {act:'questions'}
  if(/^(?:что (?:нужно )?(?:уточнить|спросить)(?: у (?:руководителя|руководства|начальника|заказчика))?|(?:покажи |дай |составь )?(?:список )?вопрос(?:ы|ов)(?: (?:для |к )?(?:руководителю|руководству|руководителя|руководства|заказчику))?|чего не хватает в тз)$/u.test(q))return {act:'questions'}
  if(/^(?:готовый текст тз|покажи (?:доработанное |исправленное )?тз|вернись к тз)$/u.test(q))return {act:'text'}
  if(/^(?:покажи план|к плану|вернись к плану|по шагам|начать|начнем|с чего начать|поехали|давай начнем|(?:помоги |начать |давай |продолжить )?(?:выполнять |выполнение |выполнить |по |с )?(?:это |этим |этого )?тз)$/u.test(q))return {act:'plan'}
  if(/^(?:дальше|далее|продолжим|что дальше|что делать дальше|следующий (?:пункт|шаг))$/u.test(q))return {act:'next'}
  if(/^(?:назад|предыдущий (?:пункт|шаг))$/u.test(q))return {act:'back'}
  if(/^(?:закрыть тз|выйти из тз|закончить разбор|обычный чат|выйти из плана)$/u.test(q))return {act:'leave'}
  const word=q.match(/^(?:(?:помоги|перейди|объясни|разбери|подскажи|покажи)(?: мне)?(?: с| к| по)? )?(перв|втор|трет|четверт|пят|шест)(?:ый|ой|ий|ым|им|ому|ьему|ьим) (?:шаг|пункт)(?:ом|у)?$/u)
  if(word)return {act:'step',step:['перв','втор','трет','четверт','пят','шест'].indexOf(word[1])}
  const which=q.match(/^(?:(?:помоги|перейди|объясни|разбери|подскажи|покажи)(?: мне)?(?: с| к| по)? )?(?:шаг(?:ом|у|е)?|пункт(?:ом|у|е)?)\s*№?\s*(\d{1,2})$/u)
  return which ? {act:'step',step:Number(which[1])-1}:null
}

export const validText=(s,max,optional=false)=>typeof s==='string' && s.length<=max && (optional||!!s.trim()) &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s) && !riskReason(s)

export const reviewLimits={draft:10000,change:240,suggestion:350,ask:260,why:220,answer:480}
const validList=(items,count,size)=>Array.isArray(items)&&items.length<=count&&items.every(x=>validText(x,size))
const indices=(arr,n)=>Array.isArray(arr)?[...new Set(arr.filter(x=>Number.isSafeInteger(x)&&x>=0&&x<n))]:[]
const validId=s=>typeof s==='string'&&/^[a-z0-9-]{8,50}$/i.test(s)
export function cleanReview(r) {
  if(!r||!validText(r.draft,reviewLimits.draft)||!validList(r.changes,6,reviewLimits.change)||
    !validList(r.suggestions,8,reviewLimits.suggestion)||!Array.isArray(r.questions)||r.questions.length>8)return
  const questions=[]
  for(const q of r.questions){
    if(!q||typeof q.id!=='string'||!Object.hasOwn(questionTitles,q.id)||typeof q.blocking!=='boolean'||
       !validText(q.ask,reviewLimits.ask)||!validText(q.why,reviewLimits.why))return
    questions.push({id:q.id,ask:q.ask.trim(),why:q.why.trim(),blocking:q.blocking})
  }
  return {draft:r.draft.trim(),changes:[...new Set(r.changes)],suggestions:[...new Set(r.suggestions)],questions}
}

export function restoreRevision(value,guide) {
  const base=cleanReview(value)
  if(!base||!validId(value.uid)||!guide?.steps?.length)return
  const answers=base.questions.map((_,i)=>validText(value.answers?.[i],reviewLimits.answer)?value.answers[i].trim():'')
  return {...base,...(value.gapHints===true?{gapHints:true}:{}),uid:value.uid,answers,accepted:indices(value.accepted,base.suggestions.length),
    tab:['text','questions','plan'].includes(value.tab)?value.tab:'text',
    step:indices([value.step],guide.steps.length)[0]??0}
}

export function revisionOwner(t,uid) {
  if(!t||t.branch)return
  const index=t.messages.findLastIndex(m=>m.role==='assistant'&&m.brief&&m.guide&&m.revision&&(!uid||m.revision.uid===uid))
  if(index<0)return
  const message=t.messages[index]
  return {index,message,r:message.revision}
}
export const coachingFor=t=>t?.coach?revisionOwner(t,t.coach):undefined
export function pending(r) {
  return r.questions.map((q,i)=>({...q,i})).filter(q=>!r.answers[q.i]).sort((a,b)=>Number(b.blocking)-Number(a.blocking))
}

// Ограничение относится к конкретному действию. Сбор вопросов и подготовку
// черновика можно начать, даже пока зависимый шаг недоступен.
const neededFor={
  quantity:/сверьте количество|сравните (?:общее )?количество|рассчитайте (?:объём|число|количество)|пересчитайте|закажите/iu,
  budget:/распределите бюджет|оплатите|запустите реклам|составьте смету|рассчитайте стоимость/iu,
  source:/загрузите (?:данные|выгрузку)|перенесите данные|выгрузите|рассчитайте по (?:отч[её]ту|данным)/iu,
  format:/экспортируйте|сохраните (?:результат|файл) в|передайте готов/iu,
  owner:/отправьте (?:отч[её]т|результат)|передайте (?:отч[её]т|результат)/iu,
  deadline:/назначьте дату|установите срок|передайте к сроку/iu,
  criteria:/подтвердите готовность|примите работу|сдайте (?:работу|результат)/iu
}
export function stepBlockers(r,step){
 return pending(r).filter(q=>q.blocking&&neededFor[q.id]?.test(step))
}

export function answersFor(r) {
  return r.questions.flatMap((q,i)=>r.answers[i]?[questionTitles[q.id]+' — '+r.answers[i]]:[])
}
export const additionsFor=r=>r.suggestions.filter((_,i)=>r.accepted.includes(i))
// Исходное сообщение неизменно. Убираем из рабочей копии только явно
// заменённые одноимённые строки. Свободные формулировки остаются для сверки.
export function draftBody(r){
  const confirmed=new Set(r.questions.filter((q,j)=>r.answers[j]).map(q=>q.id))
  const labels={deadline:/^(?:срок|срок сдачи|дедлайн)$/iu,format:/^формат$/iu,
    budget:/^бюджет$/iu,quantity:/^количество$/iu}
  const missing=r.questions.filter((q,j)=>q.blocking&&!r.answers[j]).map(q=>'Уточнить — '+q.ask)
  const body=r.draft.split('\n').filter(line=>{
    // У строки с дополнительными требованиями сохраняем и остальное содержание.
    if(line.length>110||/[;!?]|[.]\s+[А-ЯЁ]|(?:не |без |ограничени|только )/iu.test(line))return true
    const name=line.match(/^([^:—\n]{1,24})\s*[:—]/u)?.[1]?.trim()
    return !name||!Object.entries(labels).some(([id,pattern])=>confirmed.has(id)&&pattern.test(name))
  }).join('\n').trim()
  if(!r.gapHints)return body
  return [body,...missing.filter(line=>!body.includes(line))].join('\n')
}
export function assembledDraft(r) {
  const extras=additionsFor(r), answers=answersFor(r)
  return [draftBody(r), extras.length?'Предложенные дополнения\n'+extras.map(x=>'• '+x).join('\n'):'',
    answers.length?'Уточнения руководителя\n'+answers.join('\n'):''].filter(Boolean).join('\n\n')
}

export function refreshLocalPlan(message,profile,sourceText){
  if(message.provider!=='local'||!message.revision||!message.guide||!sourceText)return false
  const r=message.revision,old=message.guide
  const answers=answersFor(r)
  const text=answers.length?[...answers,draftBody(r)].join('\n'):sourceText
  if(!validText(text,8000))return false
  const input={...profile,question:normalizeBriefText(text)}
  let plan
  try{plan=modelResult({...briefPlan(input),clarify:''})}catch{return false}
  const source=briefSource(input)
  if(source)message.source={id:source.id,title:source.title,kind:source.kind}
  else delete message.source
  const steps=plan.guide.steps
  const pos=steps.indexOf(old.steps[r.step])
  const done=(message.done||[]).map(j=>steps.indexOf(old.steps[j])).filter(j=>j>=0)
  const changed=done.length!==(message.done||[]).length
  r.step=pos>=0?pos:Math.min(r.step,steps.length-1)
  Object.assign(message,plan,{done:[...new Set(done)]})
  return changed
}
export function managerNote(r) {
  const open=pending(r)
  if(!open.length)return ''
  const lines=['Помогите, пожалуйста, уточнить условия задания.']
  for(const [block,title] of [[true,'До начала работы'],[false,'До сдачи']]){
    const rows=open.filter(x=>x.blocking===block)
    if(rows.length)lines.push(title+'\n'+rows.map((x,j)=>(j+1)+'. '+x.ask).join('\n'))
  }
  return lines.join('\n\n')
}

export function copyResponse(message){
  if(!message.revision)return message.text
  const {revision:r,guide:g}=message
  const questions=managerNote(r)
  return ['Рабочая редакция ТЗ',assembledDraft(r),questions&&'Вопросы руководителю\n'+questions,
    'План работы\n'+g.steps.map((v,j)=>(j+1)+'. '+v).join('\n'),g.method,
    g.example&&'Учебный пример. '+g.example,g.mistake&&'Частая ошибка. '+g.mistake,'Самопроверка. '+g.check]
    .filter(Boolean).join('\n\n')
}

// Сокращаем старую переписку целыми парами. В длинном разборе оставляем исходник и план.
export function trimThread(t) {
  if(t.messages.length<=60)return
  const owner=coachingFor(t)
  const keep=owner&&owner.index<t.messages.length-59?t.messages.slice(Math.max(0,owner.index-1),owner.index+1):[]
  t.messages=[...keep,...t.messages.slice(keep.length-60)]
}

// Передаём только текст текущего шага и условия из выбранного разбора.
// Заголовки старых чатов, заметки и предыдущие попытки не нужны.
export function stepContext(m){
  const r=m.revision, g=m.guide
  return {title:g.title,step:g.steps[r.step],check:g.check,summary:g.summary,
    constraints:[...answersFor(r),...additionsFor(r)]}
}
export function validStepContext(c){
  if(!c||!validText(c.title,150)||!validText(c.step,700)||!validText(c.check,750)||
    !validText(c.summary,950)||!validList(c.constraints,16,550))return
  return {title:c.title,step:c.step,check:c.check,summary:c.summary,constraints:[...c.constraints]}
}
