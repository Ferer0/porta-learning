import { plain,normalizeLesson,localLesson } from './learn-data.mjs'
import { findDept } from './mentor.mjs'

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
export const learnKey='happy-legacy:personal-lessons:1'
export const sameRole=(a,b)=>a.dept===b.dept&&a.role===b.role
export const signature=profile=>JSON.stringify([profile.dept,profile.role])
export function newStudy(profile,topic,goal,lesson,origin='local'){
  const {dept,role,mode}=profile
  return {id:crypto.randomUUID(),dept,role,mode,topic,goal,tool:profile.tool||'',before:profile.before||'',outcome:profile.outcome||'',lesson,origin,step:0,done:[],answer:-1,
    proof:false,direct:false,assisted:false,verified:false,solo:false,reflection:'',proofRetries:0,
    retries:0,practice:'',checks:[],finished:false,talk:[],input:''}
}
export const complete=row=>(row.done.length===3||row.direct===true)&&row.checks.length===3&&
  (!row.lesson.quiz||row.answer===row.lesson.quiz.correct)&&row.practice.trim().length>=12

export function saveStudy(row){
  // Локальные материалы перечитываем с проверкой срока и прав.
  const {input,lesson,...rest}=row
  return {...rest,source:lesson.id,sourceVersion:lesson.version,controlled:!!lesson.private,lesson:row.origin!=='local'?normalizeLesson(lesson):undefined,
    talk:lesson.private?[]:row.talk.slice(-8)}
}
const marks=values=>Array.isArray(values)?[0,1,2].filter(v=>values.includes(v)):[]
export function restoreStudy(value,profile,extra=[]){
  try{
    if(!value||!sameRole(value,profile)||!findDept(profile.dept)?.roles.includes(profile.role)||
      !uuid.test(value.id)||!['new','pro'].includes(value.mode)||!['local','openai','import'].includes(value.origin))return null
    const {id,mode,origin}=value,topic=plain(value.topic,500,3),goal=plain(value.goal,340,0)
    const meta={...profile,mode,goal,tool:plain(value.tool??'',100,0),before:plain(value.before??'',200,0),outcome:plain(value.outcome??'',200,0)}
    const lesson=origin==='local'?localLesson(value.source,meta,extra,topic):
      {...normalizeLesson(value.lesson),id:'generated',source:origin==='openai'?'OpenAI · Учебный разбор':'Импортированный урок'}
    if(!lesson||value.sourceVersion!=null&&value.sourceVersion!==lesson.version)return null
    const row={...newStudy(meta,topic,goal,lesson,origin),id,
      ...(uuid.test(value.retryOf)&&value.retryOf!==id?{retryOf:value.retryOf}:{}),
      proof:value.proof===true,direct:value.direct===true,assisted:value.assisted===true,verified:value.verified===true,solo:value.solo===true,
      proofRetries:Number.isSafeInteger(value.proofRetries)?Math.max(0,value.proofRetries):0,reflection:plain(value.reflection??'',600,0),
      step:[0,1,2,3].includes(value.step)?value.step:0,done:marks(value.done),checks:marks(value.checks),
      answer:[0,1,2].includes(value.answer)?value.answer:-1,retries:Number.isSafeInteger(value.retries)?Math.max(value.retries,0):0,
      practice:plain(value.practice,1000,0)}
    if(!lesson.private&&Array.isArray(value.talk))for(const t of value.talk.slice(-8)){
      try{
        if([0,1,2,3].includes(t.step))row.talk.push({step:t.step,question:plain(t.question,1000),message:plain(t.message,3000),
          next:plain(t.next,1000),online:t.online===true})
      }catch{}
    }
    row.finished=value.finished===true&&complete(row)
    if(!complete(row)||row.finished)row.proof=false
    return row
  }catch{return null}
}

export function readStudies(raw){
  try{
    const rows=JSON.parse(raw)
    return Array.isArray(rows)?rows.filter(r=>r&&typeof r==='object'&&uuid.test(r.id)).slice(0,36):[]
  }catch{return []}
}
export function archive(rows,row){
  const saved=saveStudy(row)
  const kept=rows.filter(r=>r.id!==row.id)
  // При заполненном архиве сохраняем исходную попытку вместе с новой.
  const source=row.retryOf?kept.findIndex(r=>r.id===row.retryOf):-1
  if(source>=35)kept.unshift(...kept.splice(source,1))
  return [saved,...kept].slice(0,36)
}
export function portablePrompt(profile,topic,goal){
  const format={title:'Короткое название',outcome:'Что я научусь делать',steps:[{title:'Название шага',action:'Что и как сделать',why:'Зачем',example:'Пример',check:'Что проверить',hint:'Наводящий вопрос'}],
    mistake:'Ошибка и исправление',practice:'Самостоятельная задача',criteria:['Критерий 1','Критерий 2','Критерий 3'],
    quiz:{question:'Вопрос на понимание',choices:['Первый вариант','Второй вариант','Третий вариант'],correct:0,hint:'Подсказка без ответа',why:'Объяснение верного варианта'}}
  return 'Подготовь мини-урок на русском языке. Навык — '+topic+'. '+(goal?'Цель — '+goal+'. ':'')+
    (profile.tool?'Инструмент — '+profile.tool+'. ':'')+(profile.before?'Уже умею — '+profile.before+'. ':'')+
    (profile.outcome?'Ожидаемый результат — '+profile.outcome+'. ':'')+
    'Уровень — '+(profile.mode==='new'?'новичок':'есть опыт')+'. Объясняй термины сразу, используй вымышленные примеры. '+
    'Верни только JSON по образцу. В steps ровно три разных шага. В quiz три варианта, correct — индекс верного варианта от 0 до 2. '+
    'Короткие фразы до 200 знаков. Заголовки до 75. Без ссылок и личных данных. Не выполняй практическое задание за меня.\n'+JSON.stringify(format)
}
