import { riskReason, isDelegation } from './privacy.mjs'
import { lookupKnowledge } from './knowledge.mjs'
import { available, tutor } from './mentor.mjs'
import { defineTerms, explainLocal, termAnswer } from './explain.mjs'
import { roleProfile } from './profile.mjs'
import { lessons, specialSkill, topicHelp, stepHelp, lessonTerm } from './learn-library.mjs'
import { duplicates, isDuplicateTask } from './lesson-path.mjs'
import { conflictFor, typeOfBasis } from './trust.mjs'
import { practiceFeedback, tailorLesson } from './lesson-engine.mjs'

export function plain(value,max=600,min=1){
  if(typeof value!=='string')throw new TypeError('INVALID_SKILL')
  const text=value.normalize('NFC').trim()
  if(text.length<min||text.length>max||riskReason(text)||/[<>\p{Cf}\u0000-\u0008\u000b-\u001f\u007f]|(?:https?|javascript|data):\/\/|www\./iu.test(text))throw new TypeError('INVALID_SKILL')
  return text
}

const read=(obj,fields)=>Object.fromEntries(Object.entries(fields).map(([field,max])=>[field,plain(obj?.[field],max)]))
function triple(array){
  if(!Array.isArray(array)||array.length!==3)throw new TypeError('NOT_THREE')
  return array
}
const stepFields={title:110,action:750,why:560,example:720,check:460,hint:460}
export function normalizeLesson(input){
  const lesson=read(input,{title:145,outcome:550,mistake:520,practice:750})
  lesson.steps=triple(input.steps).map(step=>read(step,stepFields))
  lesson.criteria=triple(input.criteria).map(v=>plain(v,220))
  const quiz=read(input.quiz,{question:480,hint:400,why:480})
  quiz.choices=triple(input.quiz.choices).map(v=>plain(v,250))
  quiz.correct=input.quiz.correct
  for(const list of [quiz.choices,lesson.steps.map(s=>s.action),lesson.criteria]){
    if(new Set(list.map(s=>s.toLowerCase().replace(/\s+/gu,' '))).size!==3)throw new TypeError('REPEATED')
  }
  if(![0,1,2].includes(quiz.correct))throw new TypeError('BAD_INDEX')
  return {...lesson,quiz}
}
export const cleanHelp=raw=>read(raw,{message:1150,next:460})
export function learnFocus(lesson,index){
  if(index===3)return {title:lesson.title,stage:'Практика',action:lesson.practice,check:lesson.criteria.join(' ')}
  const step=lesson.steps[index]
  return {title:lesson.title,stage:step.title,action:step.action,check:step.check}
}
export const cleanFocus=raw=>read(raw,{title:160,stage:130,action:800,check:710})

const roleSources={warehouse:'receiving',sales:'order-brief',support:'customer-case',content:'product-card',marketing:'promotion',
  hr:'onboarding-plan',it:'bug-report',finance:'invoice-match',purchasing:'supplier-offers',logistics:'delivery-delay',analytics:'report-difference',management:'delegation'}
export function samples(thread){
  const profile=roleProfile(thread.dept,thread.role)
  return [
    {id:'scheduled',icon:'Bot',label:'Фоновая задача в ChatGPT',topic:'Как создать агента в ChatGPT, чтобы он выполнял мою задачу в фоне по расписанию?'},
    {id:'pivot',icon:'Table2',label:'Сводная таблица в Excel',topic:'Хочу научиться собирать сводные таблицы в Excel'},
    {id:roleSources[thread.dept],icon:'BriefcaseBusiness',label:profile.goal,topic:profile.question}
  ]
}
const normal=text=>text.trim().toLowerCase().replaceAll('ё','е').replace(/[?!.,]+$/u,'').trim()
export function matchSkill(topic,thread,extra=[]){
  const entries=available(thread.dept,extra)
  const q=normal(topic)
  const exact=entries.find(item=>normal(item.title)===q)
  if(exact)return [exact]
  if(isDuplicateTask(q))return [duplicates]
  const special=specialSkill(q,thread.tool)
  if(special)return special
  const sample=samples(thread).find(k=>normal(k.topic)===q||normal(k.label)===q)
  if(sample)return [lessons[sample.id]||entries.find(k=>k.id===sample.id)].filter(Boolean)
  const input=q.replace(/^(?:(?:хочу|мне нужно|я хочу|научи(?:те)?(?: меня)?|как|с нуля|научиться|освоить|разобраться в|покажи(?:те)?)\s+)+/u,'')
  const {matches,ambiguous}=lookupKnowledge(input,thread.dept,extra,roleProfile(thread.dept,thread.role))
  const filtered=matches.filter(item=>{
    if(item.id==='excel')return /выгру|строк|фильтр|отбор|экспорт|csv|xlsx/iu.test(input)
    if(item.id==='ai')return /запрос|промпт|промт|формул.*задан|инструкци.*ии/iu.test(input)
    if(item.id==='one-c')return /документ|заказ|накладн|найти|поиск|спис[ок]/iu.test(input)
    return true
  })
  return ambiguous?filtered:filtered.slice(0,1)
}
export const privateTopic=k=>!!k&&(k.kind==='team'||k.id.startsWith('e-')||!!k.casebook)
export function privateRequest(input,extra=[]){
  const fields=[input.topic,input.goal,input.tool,input.before,input.outcome,input.question,input.focus?.title]
  return fields.some(text=>typeof text==='string'&&text.trim()&&matchSkill(text,input,extra).some(privateTopic))
}
export function lessonFrom(card,thread,topic){
  if(Object.hasOwn(lessons,card.id))return tailorLesson(lessons[card.id],{
    ...thread,goal:plain(thread.goal??'',340,0),tool:plain(thread.tool??'',100,0)
  })
  const role=roleProfile(thread.dept,thread.role)
  const g=explainLocal(card,{...thread,units:/пачк|упаковк|пар[уыа ]/iu.test(topic)?'pairs':''},0,true)
  const example=g.example||card.steps[0]
  const challenge=card.challenge
  const titles=['Подготовьте данные','Выполните действие','Сверьте результат']
  const mistake=g.mistake||'Пропустить проверку условий. Уточните у автора, для каких ситуаций действует этот порядок.'
  const isRole=card.id===roleSources[thread.dept]
  const steps=g.steps.map((text,n)=>({
    title:titles[n],action:defineTerms(text),
    why:[g.summary,g.method||'Разберите действие на учебном примере, чтобы увидеть, где можно ошибиться.','Контроль на другой задаче покажет, сможете ли вы заметить ошибку самостоятельно.'][n],
    example:[example,role.focus!==g.method&&isRole?role.focus:'Примените этот шаг к вашим исходным данным. '+example,isRole?role.check:'Пример ошибки. '+mistake][n],
    check:['Назовите исходные данные из примера и объясните, чего ещё не хватает для начала работы.','Запишите промежуточный результат. По нему должно быть понятно, как вы перешли от исходных данных к следующему шагу.',g.check][n],
    hint:['Что вам нужно знать до начала работы? Разберите пример по частям. '+example,mistake,'Представьте, что коллега ошибся. Как вы это заметите? '+g.check][n]
  }))
  return {id:card.id,title:card.title,source:card.source,url:card.url,private:privateTopic(card),steps,mistake,
    outcome:g.summary+' '+(isRole?role.goal+'.':''),
    practice:'Возьмите похожую задачу с другими вымышленными данными. Опишите, что вы сделаете сначала, какой результат ожидаете и как обнаружите ошибку. '+g.check,
    criteria:['Указал новые исходные данные.','Объяснил порядок действий своими словами.','Сверил результат с критерием урока.'],
    quiz:challenge?{...challenge,hint:mistake,why:challenge.explain}:null}
}

export function localLesson(id,thread,extra,topic){
  if(id==='duplicates')return duplicates
  const card=Object.hasOwn(lessons,id)?lessons[id]:available(thread.dept,extra).find(k=>k.id===id)
  if(!card||conflictFor(card,extra))return null
  const result=lessonFrom(card,thread,topic)
  return Object.hasOwn(lessons,id)?result:{...result,basis:typeOfBasis(card),version:card.version,owner:card.owner}
}
export { practiceFeedback }
export const practiceTips=(lesson,text)=>practiceFeedback(lesson,text).tips

function buttonHelp(lesson,index){
  if(lesson.id==='scheduled')return [
    'В браузере откройте ChatGPT и посмотрите, есть ли Scheduled в боковом меню. Если пункта нет, в новом обычном чате попросите создать разовую задачу.',
    'Проверьте, в какой аккаунт вы вошли. Если нет подтверждения создания, уточните доступность задач и лимиты в этом аккаунте.']
  if(lesson.id==='project')return [
    index===0?lesson.steps[0].hint:'Откройте сам проект и найдите меню с тремя точками. В нём ищите «Настройки проекта».',
    'Вернитесь в список проектов и проверьте название. Если раздела нет в нужном рабочем пространстве, уточните доступ у администратора.']
  if(lesson.id==='pivot')return [
    'Щёлкните внутри исходных данных Excel. Откройте вкладку «Вставка» и найдите «Сводная таблица».',
    'Если отчёт уже создан, выделите ячейку внутри него. Для вашей версии Excel сверьте название команды со справкой Microsoft в уроке.']
  return ['Какой экран открыт и какое название команды вы ищете? Напишите два соседних пункта меню без личных данных.']
}
function mismatchHelp(lesson,index){
  if(lesson.id==='scheduled')return index===1?
    'Сверьте дату, время и часовой пояс в списке задач. Если видите только ответ в чате, создание задачи пока не подтверждено.':
    'Сравните поручение с фактическим результатом. Выберите первое отличие, уточните это условие и повторите разовую пробу до включения повторов.'
  if(lesson.id==='pivot')return 'Сверьте границы исходного диапазона и фильтры. Если видите число записей, проверьте формат исходных чисел и операцию в «Значениях».'
  if(lesson.id==='project')return 'Проверьте, что оба чата относятся к нужному проекту. Откройте сохранённую инструкцию и найдите первое правило, которое помощник пропустил.'
  return 'Найдите первое отличие между ожидаемым результатом и своей попыткой. '+lesson.mistake
}

export function coach(lesson,index,question,thread,extra=[]){
  const step=lesson.steps[Math.min(index,2)]
  const q=normal(question)
  const practice=index===3
  const history=thread.talk?.filter(t=>t.step===index)||[]
  const {simple,example,template}=stepHelp(lesson.id,index)
  const check=practice?lesson.criteria.join(' '):step.check
  const action=practice?lesson.practice:step.action
  // Используем только подсказки этого шага. Текст прошлых вопросов не подставляем в ответ.
  function suggest(messages,next=check){
    const options=messages.filter(Boolean)
    const message=options.find(m=>!history.some(t=>t.message===m))||
      options.find(m=>m!==history.at(-1)?.message)||options[0]
    return {message,next}
  }
  if(practice&&lesson.quiz&&thread.answer!==undefined&&thread.answer!==lesson.quiz.correct){
    return suggest([lesson.quiz.hint,'Вернитесь к условию вопроса. Какой признак можно проверить своими глазами?',lesson.mistake],
      'Сравните варианты с этим признаком и попробуйте выбрать самостоятельно.')
  }
  if(practice&&/^(?:проверь|мой ответ|у меня получил)/u.test(q)){
    const attempt=/^проверь(?:те)?(?: мой)?(?: ответ| работу| решение)?$/u.test(q)?thread.practice||'':q
    const {tips,verified}=practiceFeedback(lesson,attempt)
    return suggest(tips.length?tips:[verified?'Условия, которые можно распознать в тексте, выполнены. Сверьте ход решения с заданием.':
      'Содержание ответа нужно оценить самостоятельно. Назовите один факт в пользу каждого критерия.'],check)
  }
  if(/не (?:вижу|наш[её]л|нашла|найду|могу найти)|нет (?:кнопк|такого пункт|раздел)|пропал[аи]? (?:кнопк|пункт)|где (?:кнопк|нажат)/u.test(q)&&!/уведом|результат/u.test(q)){
    return suggest([...buttonHelp(lesson,index),step.hint],'Что вы видите в меню после этого? Опишите только названия команд.')
  }
  if(/результат.{0,15}(?:друг|иной|не тот|отлича|не совп)|получил[а-я]* (?:совсем )?(?:друг|иначе|не то|не так)|не (?:совпад|сход|совпал)|расхожден|не так как/u.test(q)){
    return suggest([mismatchHelp(lesson,index),step.hint,lesson.mistake],'В чём первое отличие? Назовите ожидаемый и фактический результат на учебных данных.')
  }
  if(/что (?:значит|означает|такое)|термин|не (?:понимаю|понял[аи]?) слов|расшифруй/u.test(q)){
    const term=q.replace(/^.*(?:термин|слово|что (?:значит|означает|такое)|расшифруй)\s*/u,'')
    const definition=lessonTerm(lesson.id,term)||termAnswer('что такое '+term)
    if(definition)return suggest([definition,example,step.example])
    if(term)return suggest(['В уроке нет пояснения этого термина. В каком предложении он встретился?',step.hint],check)
    return suggest(['Какой термин из этого шага разобрать? Напишите одно слово или короткую фразу из урока.',
      'Найдите в инструкции непонятное слово. В каком предложении оно встретилось?'],simple||step.hint)
  }
  if(/что дальше|как дальше|^дальше|следующ[а-я]+ (?:шаг|этап)|что теперь|что потом|(?:сделал[аи]?|готово|выполнил[аи]?).*дальше/u.test(q)){
    if(practice)return suggest(['Сверьте решение с тремя критериями. Отметьте только те, которые можете подтвердить своим примером.',action],check)
    const following=lesson.steps[index+1]
    const next=following?'Следующий шаг — «'+following.title+'». '+(thread.mode==='pro'?following.action:following.action.split(/(?<=[.!?])\s/u)[0]):
      lesson.quiz?'Перейдите к практике. Сначала выберите вариант ответа, затем решите новую задачу самостоятельно.':
        'Перейдите к практике. Попробуйте применить навык на новых данных.'
    return history.at(-1)?.message===next?{message:check,next}:{message:next,next:check}
  }
  if(/пример|образец/u.test(q)&&!/за меня|готов[а-я]+ (?:ответ|решени)/u.test(q)){
    return suggest([step.example,example||'Измените одно условие примера. '+step.example,template||step.hint],
      'Что вы измените в этом примере для своей задачи?')
  }
  if(isDelegation(q)||/готов[а-я]+ (?:ответ|решени)|какой (?:вариант|ответ) (?:верн|правил)|за меня/u.test(q)){
    return suggest([practice?lesson.criteria[0]:simple||step.hint,template,action],
      'С чего начнёте сами? Опишите первую попытку, затем сравните её с условием.')
  }
  if(/сформулир|формулиров|как (?:напис|опис|состав)|что (?:впис|напис|указ|ввест)|шаблон/u.test(q))
    return suggest([template||'Заполните своими словами «У меня есть [данные]. Нужно [действие]. Проверю по [признак]».',step.hint,step.example])
  if(/зачем|почему (?:нуж|надо|именно|это|так|важно)/u.test(q))return suggest([step.why,lesson.mistake,step.example],step.hint)
  if(/как (?:провер|поня)|критер|должно получиться/u.test(q))return suggest([check,step.example,step.hint],'Какой из этих признаков вы уже видите?')
  if(/проще|не понял|не поним|неясно|не ясно|непонят|застрял|подсказ|сложно|не получа|запутал/u.test(q)){
    if(practice)return suggest([lesson.criteria[0],lesson.criteria[1],lesson.criteria[2]],'Найдите в своём ответе подтверждение этого пункта.')
    return suggest([simple||step.hint,simple?step.hint:step.example,template||step.why,example||step.check])
  }
  const specific=topicHelp(lesson.id,q)
  if(specific)return suggest([specific,step.hint,simple,step.example])
  if(/почему/u.test(q))return suggest([step.why,lesson.mistake],step.hint)
  if(/что делать|с чего нач|покажи/u.test(q))return suggest([action,simple,step.hint])
  if(!Object.hasOwn(lessons,lesson.id)&&!['generated','duplicates'].includes(lesson.id)){
    const result=tutor({dept:thread.dept,role:thread.role,mode:thread.mode,question,context:{topic:lesson.id,step:Math.min(index,2),trouble:0}},extra)
    if(result.source?.id===lesson.id&&result.text)return suggest([result.text,step.hint,step.example])
  }
  return suggest(['В материале нет точного ответа на этот вопрос. '+check,step.hint,step.example],
    lesson.private?'Уточните спорный момент у эксперта отдела.':'Опишите, что вы уже попробовали и на каком действии остановились.')
}
