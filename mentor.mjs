import { departments, knowledge, normalizeTitle, lookupKnowledge, relatedStep, isCurrent } from './knowledge.mjs'
import { asksForDocument, documentReminder, periodQuestion } from './dialogue.mjs'
import { attemptFeedback, readAttempt } from './attempts.mjs'
import { riskReason, isDelegation } from './privacy.mjs'
import { explainLocal, guideText, modelResult, termAnswer } from './explain.mjs'
import { analyzeTask, checkAnswer } from './quality.mjs'
import { roleProfile } from './profile.mjs'
import { detectIssue,obstacle } from './obstacles.mjs'
import { conflictFor } from './trust.mjs'

export const integrations = [
  { id:'1c', title:'1С:Предприятие', short:'1С', prompt:'Как проверить остатки в 1С?', topics:['one-c','stock','access'], description:'Поиск документов, отборы, остатки и резервы.' },
  { id:'excel', title:'Excel', short:'Excel', prompt:'Как отфильтровать данные в Excel?', topics:['excel','access'], description:'Выгрузка, фильтры и проверка таблицы.' },
  { id:'erp', title:'ERP-панель', short:'ERP', prompt:'Как запросить доступ к разделу ERP?',topics:['access','stock','start'], description:'Права доступа и проверка отчёта. Названия разделов зависят от настройки ERP.' },
  { id:'ai', title:'ChatGPT', short:'ChatGPT', prompt:'Как составить запрос к ИИ?',topics:['ai','access'], description:'Постановка задачи и проверка утверждений в ответе.' },
]

export const findDept = id => departments.find(d=>d.id===id)
export const findApp = id => integrations.find(a=>a.id===id)
export const available = (dept,extra=[]) => [...knowledge,...extra].filter(k=>k&&isCurrent(k)&&(k.status===undefined||k.status==='published')&&(k.dept==='all'||k.dept===dept))
export const getTopic = (id,dept,extra) => available(dept,extra).find(k=>k.id===id)
export const freshContext = () => ({topic:'',step:0,trouble:0,offered:false,awaitingLesson:false})
const normal = text => text.trim().toLowerCase().replaceAll('ё','е')
const bookmarkRe = /^(?:(?:пожалуйста|можешь)[, ]+)?(?:сохрани(?:ть|те)?|перенес(?:и|ти|ите)|добав(?:ь|ить|ьте)|запиш(?:и|ите)|отправь|положи|закинь)(?:\s+(?:это|ответ|последний ответ|весь ответ|совет|команду|вс[её]|его|е[её]|эту подсказку|эту команду|мне))?\s+в\s+(?:мои\s+)?закладки(?=$|[\s.!?:,–—-])(.*)$/isu
export function bookmarkIntent(query) {
  if(typeof query!=='string') return null
  const match=bookmarkRe.exec(query.trim())
  if(!match) return null
  // Распознаём команду без изменения регистра, «ё» и переносов в самом тексте.
  return match[1].trim().replace(/^(?:[:–—]|[.,!?-](?=\s|$))\s*/u,'')
    .replace(/^(?:это|ответ|пожалуйста|последний ответ|вс[её])[.!?]*$/iu,'')
}
// Описание сбоя программы само по себе не означает ошибку ученика.
const confused = /^(?:(?:а|я|мне|у меня|все еще|снова|опять|так и|теперь|пока|ничего|тут|совсем|можно|давай|пожалуйста)[ ,]+)*(?:не (?:понял[аи]?|понимаю|знаю|вижу|нашел|нашла|получилось|получается|выходит|могу|разобрал(?:ся|ась)|работает|ясно|открывается)|непонятно|запутал(?:ся|ась)|ошиб(?:ся|лась|ка)|неверно|повтори(?:те)?|(?:объясни(?:те)? )?(?:попроще|проще|еще раз|снова)|куда (?:жать|нажать)|что это значит|что не так)(?: (?:это|здесь|там|дальше|сделать|нажать|на этом шаге|этот шаг|пожалуйста))*[.!?, ]*$/
const moveOn = /^(?:а |и )?(?:дальше|далее|продолж(?:ить|и|им|ай)|что дальше|следующий шаг|готово|сделал[аи]?|проверил[аи]?|получилось|нашел|нашла|открыл[аи]?|да)(?:[, ]+(?:давай |что )?(?:далее|дальше|продолжим|следующий шаг))?[?!. ]*$/
const learn = /(?:мини[ -]?)?урок|обучи меня|научи меня|дай практику|хочу потренироваться|разбери по шагам/
const decline = /без (?:мини[ -]?)?урок|не (?:хочу|надо|нужен|предлагай).*урок|обойдемся без|^(?:нет|(?:пока )?не надо|не хочу)(?:,? спасибо)?[.! ]*$/
const agree = /^(?:да|давай(?:те)?|хочу|согласен|согласна|можно|хорошо)(?:,? (?:давай(?:те)?|пожалуйста|хочу|начнем))?[.!, ]*$/
// Уточнение без темы ссылается на прежний ответ. Новый вопрос с неизвестным
// предметом не получает ответ из прежней темы только из-за слова «когда».
const same = /^(?:а )?(?:почему|зачем|когда|какой|куда|как|где|можно подробнее|подробнее|объясни подробнее|что дальше|что если|объясни|поясни|еще|повтори|на каком шаге)(?: именно)?(?: так| это| подробнее| еще раз| дальше| это нужно| это важно| это делать)?[.!? ]*$/
const genericLesson = /^(?:(?:дай|покажи|хочу|давай|начать|можно) )?(?:короткий )?(?:мини[ -]?)?урок(?: по (?:этой теме|примеру))?[.!? ]*$|^(?:дай практику|хочу потренироваться|разбери по шагам|научи меня|обучи меня)[.!? ]*$/
const selfCheck = /^(?:а )?(?:как (?:проверить результат|себя проверить|проверить себя)|самопроверка|проверь меня|(?:какой )?критерий(?: проверки| успеха)?)[?.! ]*$/
const greeting = /^(?:привет|приветствую|добрый день|здравствуйте|здравствуй|доброе утро|хай|что ты умеешь|кто ты)[\s!?.]*$/
const sourceMeta = item => ({id:item.id,title:item.title,source:item.source,kind:item.kind,url:item.url,
  ...(item.casebook?{version:item.version,casebook:true}:item.external?{version:item.version}:{})})

// Для текущего навыка используется только ступень самостоятельности.
function taskFor(input,result,kind='chat'){
  const personal=knowledge.some(k=>k.id===result.source?.id && k.dept===input.dept)
  return analyzeTask({question:input.question,mode:input.mode,pace:input.pace,context:result.context,
    level:personal?input.level:0,kind:result.clarification?'step':kind})
}
export function tutor(input,extra=[],history=[]){
  const result=localAnswer(input,extra,history)
  if(result.guide||result.canAskModel){
    const {complexity,depth}=taskFor(input,result)
    result.task={complexity,depth}
  }
  return result
}

function localAnswer({question,mode,dept,role,context,app='',lesson=false,practice=true,pace,excludedId=''},extra=[],history=[]) {
  const department = findDept(dept)
  if (!department || !department.roles.includes(role) || !['new','pro'].includes(mode) ||
      typeof question!=='string' || !question.trim() || question.length>1200 || riskReason(question)) throw new TypeError('INVALID_MESSAGE')
  const profile=roleProfile(dept,role)
  const query = normal(question)
  // Отказ от темы действует только на этот запрос, в том числе при уточнении
  // предыдущего шага, выборе интеграции и автоматическом подборе урока.
  const prior = context?.topic===excludedId ? undefined : getTopic(context?.topic,dept,extra)
  const awaitingLesson = prior && context.awaitingLesson===true
  let ctx = prior ? {topic:prior.id,step:Math.min(2,Math.max(0,Number(context.step)|0)),
    trouble:Math.max(0,Math.min(3,Number(context.trouble)|0)),offered:context.offered===true,awaitingLesson:false} : freshContext()
  const previous = prior && readAttempt(prior.id,context.attempt)
  if(previous)ctx.attempt=previous
  const respond = (text,attrs={}) => ({text,context:ctx,provider:'local',...attrs})
  const {matches,ambiguous,retrieval} = lookupKnowledge(question,dept,extra,profile,excludedId)
  let [match] = matches
  const flagConflict=k=>{
    const other=conflictFor(k,extra)
    if(!other)return
    ctx=freshContext()
    return respond('В материалах «'+k.title+'» и «'+other.title+'» есть разные указания. Остановитесь и уточните у эксперта, какое правило действует для вашего случая.',{missing:true,conflict:true,privateSource:true})
  }
  const conflict=flagConflict(match||prior)
  if(conflict)return {...conflict,obstacle:'conflict'}
  if(!match&&/^(?:моя задача|моя работа|что мне делать|чем (?:я )?занимаюсь|что важно (?:на работе|для меня|в моей работе)|что входит в мои обязанности)[?.! ]*$/u.test(query))
    match=knowledge.find(k=>k.dept===dept)
  const selectedNote = match && extra.includes(match) && normalizeTitle(match.title)===normalizeTitle(query)
  if(!selectedNote && !lesson && asksForDocument(query,prior?.id)) {
    return respond(documentReminder(query,history),{source:sourceMeta(prior),reminder:true})
  }
  const term=termAnswer(question)
  if(!selectedNote&&term&&!lesson)return respond(term,{definition:true})
  if(!selectedNote && greeting.test(query)) return respond(`Я помогу разобрать рабочую задачу по шагам. Выбраны отдел «${department.name}» и роль «${role}». ${profile.focus} Например, можно спросить «${profile.question}»`)
  if (!selectedNote && /^(спасибо|все понятно|разобрался|разобралась|понятно)[\s!?.]*$/.test(query)){
    ctx.trouble=0
    return respond('Хорошо. Попробуйте повторить те же действия на другом примере. Если результат разойдётся с ожиданиями, напишите, на каком шаге.')
  }
  const declined = !selectedNote && decline.test(query)
  const accepted = !selectedNote && awaitingLesson && agree.test(query)
  const repeatLesson = !selectedNote && (accepted || genericLesson.test(query))
  const wantsLesson = !declined && (lesson || accepted || (!selectedNote && learn.test(query)))
  const stuck = !selectedNote && confused.test(query)
  const calendar = !selectedNote && periodQuestion(query,prior?.id)
  const related = !match && !calendar && !wantsLesson && !stuck ? relatedStep(query,prior) : -1
  const askingHow = /^(?:а )?(?:что делать дальше|дальше что делать)[?.! ]*$/u.test(query)
  const next = !selectedNote && !accepted && !stuck && (moveOn.test(query) || (!previous && askingHow) ||
    /^(?:дальше|далее)[.,! ]+/.test(query) && (!match || match.id===prior?.id))
  const check = !selectedNote && selfCheck.test(query)
  const followUp = !selectedNote && (same.test(query) || askingHow)
  const selected = findApp(app)
  const target=match||prior
  const delegated=isDelegation(query)
  const feedback=target && !ambiguous && !selectedNote && !wantsLesson && !declined && !delegated && !next &&
    attemptFeedback(query,target.id,prior?.id===target.id?previous:undefined,{practice,help:stuck||followUp||check})
  if(feedback)match=target
  else if(prior && (repeatLesson || declined || next || check || calendar || related>=0 || stuck || followUp)) match=prior
  else if(ambiguous && !delegated) {
    ctx=freshContext()
    return respond('Подходят несколько материалов. Какую задачу разберём первой?',{
      choices:matches.map(k=>k.id),missing:true,privateSource:true})
  }
  if(selected && !selectedNote && ((!match && (repeatLesson || stuck || next)) || /^(как начать|с чего начать|работа)[? ]*$/.test(query))) match=getTopic(selected.topics[0],dept,extra)
  if(!match && repeatLesson) match=mode==='new'?getTopic('start',dept,extra):knowledge.find(k=>k.dept===dept)
  if(match?.id===excludedId)match=undefined
  if(match&&match!==matches[0]){
    const changed=flagConflict(match)
    if(changed)return changed
  }
  if(delegated && !wantsLesson) {
    if(previous && !match && /^(?:пожалуйста[, ]+)?(?:посчитай|реши|рассчитай|сделай)(?:те)?(?: за меня| это| сам| вместо меня)*[?.! ]*$/u.test(query)){
      const help=attemptFeedback(query,prior.id,previous,{practice,help:true})
      return respond('Попробуйте выполнить этот шаг самостоятельно. '+help.text,{source:sourceMeta(prior),attempt:'hint',clarification:true})
    }
    if(match) ctx={...freshContext(),topic:match.id}
    return respond('Выполнить работу нужно самостоятельно. Я могу подсказать первый шаг и помочь проверить ваш результат.\n\n'+
      (match?match.steps[0]:'Что вам поручили и какой результат от вас ждут?'),match?{source:sourceMeta(match)}:{})
  }
  const barrier=related<0&&!calendar&&!selectedNote&&!next&&!repeatLesson&&!feedback&&!declined&&!wantsLesson&&!stuck&&!followUp&&!check&&detectIssue(query,match?.id)
  if(barrier && (!match?.external || barrier!=='approval') && (match||!['access','privacy'].includes(barrier))){
    const old=prior&&match?.id===prior.id
    ctx=old?{...ctx}:{...freshContext(),topic:match?.id||''}
    const {text,ask}=obstacle(barrier,query)
    const result=(!match?'В материалах отдела нет подтверждённого ответа. ':'')+text+(mode==='pro'?'\n\n'+ask:'')
    return respond(result,{...(match?{source:sourceMeta(match)}:{missing:true}),obstacle:barrier,privateSource:true,canAskModel:false})
  }
  if(!match){
    ctx=freshContext()
    return respond(`В материалах отдела «${department.name}» не нашёл подтверждённого ответа. Начните с одного примера. Назовите программу, нужное действие и что вы уже пробовали. Опишите ожидаемый результат и сравните его с тем, что получилось. Пришлите первое расхождение без личных данных — разберём следующий шаг. Если это внутреннее правило, уточните его у руководителя.`,{missing:true})
  }
  const k=match
  const isSame=prior?.id===k.id
  if(!isSame) ctx={...freshContext(),topic:k.id}
  if(k.id==='receiving'){
    const unit=feedback?.state?.unit || (isSame && feedback?.attempt==='correct' ? previous?.unit : undefined)
    if(unit==='pairs'||!unit&&/(?<!\p{L})пар(?:а|ы|у|ах|ами)?(?!\p{L})/u.test(query))ctx.units='pairs'
    else if(!unit&&isSame&&context?.units==='pairs'&&(next||stuck||followUp||repeatLesson||check||declined))ctx.units='pairs'
  }
  const source=sourceMeta(k)
  if(retrieval && matches[0]===k)source.retrieval=retrieval
  if(!feedback && !declined)delete ctx.attempt
  if(declined && prior){
    ctx.offered=true;ctx.trouble=0
    const help=previous && attemptFeedback(query,prior.id,previous,{practice,help:true})
    return respond('Продолжим без урока. '+(help?.text || k.steps[ctx.step]),{source})
  }
  if(wantsLesson){
    ctx.offered=true;ctx.trouble=0
    const guide=explainLocal(k,{dept,role,units:ctx.units},0,true)
    return respond(guideText(guide),{guide,source,lesson:true,challenge:!!k.challenge})
  }
  if(next && isSame && ctx.step===2) return respond('Проверьте себя. '+k.check+'\n\nЧто у вас получилось?',{source})
  if(next && isSame){ctx.step++;ctx.trouble=0}
  const needsHelp=!!(isSame && stuck || feedback?.attempt==='retry')
  if(needsHelp)ctx.trouble=Math.min(3,ctx.trouble+1)
  if(feedback?.attempt==='correct')ctx.trouble=0
  const offer=practice!==false && needsHelp && ctx.trouble>=3 && !ctx.offered
  if(offer) {ctx.offered=true;ctx.awaitingLesson=true}
  const curious=isSame && followUp && !next && !stuck
  const meta={source,offer,...(needsHelp?{needsHelp}:{}),...(curious?{curious}:{}),
    canAskModel:k.kind!=='team' && !k.casebook && !k.id.startsWith('e-')}
  // Отвечаем локально, чтобы ни модель, ни встроенная иллюстрация к теме
  // случайно не раскрыли результат вместо подсказки для новой попытки.
  if(feedback){
    if(feedback.state)ctx.attempt=feedback.state
    else delete ctx.attempt
    return respond(feedback.text,{...meta,attempt:feedback.attempt,clarification:true,canAskModel:false})
  }
  if(related>=0) return respond(k.steps[related],{...meta,clarification:true})
  if(calendar) {
    const text=k.id==='one-c'
      ? 'Проверьте период в списке документов. Если дата документа не входит в него, расширьте период списка до нужной даты. Дату самого документа оставьте без изменений. Если строки по-прежнему нет, проверьте отборы и повторите поиск по номеру.'
      : 'Проверьте дату отчёта об остатках. Сверьте склад и отборы, затем сформируйте отчёт на нужную дату.'
    return respond(text,{...meta,clarification:true})
  }
  if(check) return respond(k.check,meta)
  if(stuck && isSame) {
    const part=k.steps[ctx.step].split(/(?<=[.!?])\s+/)
    const hints=[
      `Давайте упростим. ${part[0]}\n\nКакое слово или действие здесь непонятно?`,
      `Остановимся на одном действии. ${part.at(-1)}\n\nЧто вы видите на экране? Не присылайте личные данные.`,
      `Сверимся с ожидаемым результатом. ${k.check}`
    ]
    return respond(hints[Math.max(0,ctx.trouble-1)],meta)
  }
  const all=(pace==='outline'||mode==='pro'&&pace!=='step')&&!next
  const guide=explainLocal(k,{dept,role,units:ctx.units},ctx.step,all)
  if(curious){
    const reason=/^(?:а )?почему/u.test(query) ? [guide.summary,guide.mistake && 'Типичная ошибка — '+guide.mistake[0].toLowerCase()+guide.mistake.slice(1)]
      : /^(?:а )?зачем/u.test(query) ? [guide.method||guide.summary,guide.steps[all?ctx.step:0]]
      : [guide.method,guide.steps[all?ctx.step:0],guide.example]
    return respond([...reason,guide.check].filter(Boolean).join('\n\n'),{...meta,clarification:true})
  }
  return respond(guideText(guide),{...meta,guide})
}

export async function serverTutor(input,extra,model,history=[],signal) {
  const result=tutor(input,extra,history)
  if(!model.enabled)return result
  // Keep the usage receipt separate for each request, including filtered responses.
  let usage={}
  const onUsage=tokens=>{if(Number.isSafeInteger(tokens)&&tokens>0)usage={tokens}}
  const fallback=err=>{
    const allowed=['network','auth','access','model','request','quota','rate','service','output']
    const issue=err?.name==='TimeoutError'?'timeout':err?.message==='MODEL_BUSY'?'busy':
      err?.message==='REJECTED'?'output':allowed.includes(err?.issue)?err.issue:'service'
    return {...result,...usage,fallback:true,issue}
  }
  function checked(raw,source,kind,usedHistory,base,task){
    const answer=modelResult(raw)
    const quality=checkAnswer({...answer,question:input.question,mode:input.mode,source,history:usedHistory,kind})
    if(!quality.ok)return {...fallback(Error('REJECTED')),quality}
    return {...base,...answer,task:{complexity:task.complexity,depth:task.depth},quality,provider:'openai',...usage}
  }
  // A separate click permits one general explanation, never an implicit fallback.
  if(result.missing && !result.privateSource && input.general===true && input.online===true &&
     !isDelegation(input.question) && bookmarkIntent(input.question)===null){
    try{
      const task=taskFor(input,result,'general')
      const text=await model.answer({instruction:task.instruction,question:input.question,mode:input.mode,department:findDept(input.dept).name,
        role:input.role,history:[],sources:[],general:true,signal,onUsage,format:'guide'})
      return checked(text,null,'general',[],{general:true,context:freshContext()},task)
    }catch(err){return fallback(err)}
  }
  if(!result.canAskModel)return result
  const topic=knowledge.find(x=>x.id===result.source.id)
  if(!topic || topic.kind==='team') return result
  try {
    const {id,title,source,steps,check}=topic
    const sameTopic=!input.context || input.context.topic===id
    const {focus,goal}=roleProfile(input.dept,input.role)
    const task=taskFor(input,result)
    const usedHistory=sameTopic?history.slice(-6):[]
    const text=await model.answer({instruction:task.instruction,question:input.question,mode:input.mode,pace:input.pace,department:findDept(input.dept).name,role:input.role,
      history:usedHistory,sources:[{id,title,source,steps,check}],step:result.context.step,signal,onUsage,format:'guide',
      ...(topic.dept===input.dept&&!result.clarification?{focus,goal}:{}),clarification:!!result.clarification,simple:result.context.trouble>0})
    const {guide,...base}=result
    return checked(text,topic,'chat',usedHistory,base,task)
  } catch(err) {
    return fallback(err)
  }
}
