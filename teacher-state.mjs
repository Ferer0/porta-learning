import { lessons, findLesson, quiz, compactFacts, baseCosts, leanCosts, prices } from './teacher-core.mjs'
import { vendors, directory } from './teacher-guide.mjs'
import { guard, tasks } from './teacher-logic.mjs'
import { normalizeLesson } from './learn-data.mjs'
import { riskReason } from './privacy.mjs'
export function fresh(mode='new'){
 return {mode,tab:'home',vendor:'chatgpt',rows:{},answers:[],testing:false,temp:[],lesson:'',marks:[],style:'learn',
 filter:'start',ref:'',query:'',task:'ask',text:'',log:[],maker:{},keep:compactFacts.map((_,n)=>n),checked:false,
 base:{...baseCosts},lean:{...leanCosts},prices:{...prices},pending:false}
}
export const startRow=(old={})=>({passed:old.passed||0,at:old.at||0,runs:old.runs||0,step:0,help:0,misses:0,choice:-1,active:true,writing:'',ready:false,helpText:'',feedback:'',examined:false})
const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
const safe=(v,n=850)=>typeof v==='string'&&v.length<=n&&!riskReason(v)&&!/[<>\p{Cf}]|https?:|www\./iu.test(v)?v:''
const select=(v,set,def)=>typeof v==='string'&&set.includes(v)?v:def
const ids=directory.map(v=>v.id)
export function minimal(d){
 const rows={}
 for(const t of lessons){
  const r=d.rows[t.id]
  if(r)rows[t.id]={passed:r.passed,at:r.at,runs:r.runs}
 }
 return {kind:'happy-teacher-progress-v1',mode:d.mode,vendor:d.vendor,marks:d.marks,rows}
}
export function hydrate(text,mode,transfer=false){
 const d=fresh(mode)
 let value
 try{if(typeof text!=='string'||text.length>85000)throw Error();value=JSON.parse(text);if(!value||typeof value!=='object')throw Error()}catch{if(transfer)throw Error('Повреждён файл прогресса.');return d}
 if(transfer&&(value.kind!=='happy-teacher-progress-v1'||!value.rows||typeof value.rows!=='object'||Array.isArray(value.rows)))throw Error('Выберите файл с прогрессом по урокам ИИ.')
 if(transfer&&(!['new','pro'].includes(value.mode)||typeof value.vendor!=='string'||!Object.hasOwn(vendors,value.vendor)||
   !Array.isArray(value.marks)||value.marks.some(id=>!ids.includes(id))||Object.keys(value.rows).some(k=>!findLesson(k))))throw Error('Неизвестный раздел прогресса.')
 d.mode=select(value.mode,['pro','new'],mode)
 d.vendor=select(value.vendor,Object.keys(vendors),'chatgpt')
 d.marks=Array.isArray(value.marks)?ids.filter(k=>value.marks.includes(k)):[]
 for(const t of lessons){
  const r=value.rows?.[t.id]
  if(!r||!valid(r.runs,100000)||!valid(r.passed,3)||r.passed>r.runs||!valid(r.at,Date.now()+60000)||!!r.passed!==!!r.at){
   if(transfer&&Object.hasOwn(value.rows,t.id))throw Error('Повреждены отметки урока.')
   continue
  }
  const x=startRow(r)
  x.active=false
  if(!transfer){
   for(const k of ['active','ready','examined','pure'])x[k]=r[k]===true
   for(const k of ['step','help','misses','choice'])if(valid(r[k],k==='step'?5:k==='choice'?2:1000))x[k]=r[k]
   x.writing=safe(r.writing);x.helpText=safe(r.helpText);x.feedback=safe(r.feedback)
   if(!x.passed&&x.step===5)x.step=0
   if(!x.writing){x.examined=false;x.ready=false;if(x.step===4)x.step=3}
  }
  d.rows[t.id]=x
 }
 if(transfer)return d
 d.lesson=findLesson(value.lesson)&&d.rows[value.lesson]?value.lesson:''
 d.tab=select(value.tab,['home','guide','cost','create','proof','talk','setup','lab'],'home')
 d.style=select(value.style,['learn','fast','audit'],'learn')
 d.task=select(value.task,Object.keys(tasks),'ask')
 d.text=safe(value.text)
 const validAnswers=xs=>Array.isArray(xs)&&xs.every(n=>valid(n,2))
 if(validAnswers(value.answers)&&value.answers.length===quiz.length)d.answers=value.answers
 if(value.testing===true&&validAnswers(value.temp)&&value.temp.length<quiz.length){d.testing=true;d.temp=value.temp}
 if(Array.isArray(value.keep))d.keep=d.keep.filter(k=>value.keep.includes(k))
 if(Array.isArray(value.log))for(const x of value.log.slice(-8)){
  if(!x||!findLesson(x.topic)||!Object.hasOwn(vendors,x.vendor)||typeof x.vendor!=='string')continue
  const entry={topic:x.topic,vendor:x.vendor,service:vendors[x.vendor]}
  for(const key of ['name','text','via','point','action','question','issue','meter'])entry[key]=safe(x[key],1150)
  entry.ref=select(x.ref,ids,'')
  entry.target=x.target==='cost'?'cost':''
  d.log.push(entry)
 }
 for(const k of ['base','lean','prices'])for(const f of Object.keys(d[k])){
  const n=value[k]?.[f];if(n===null||(Number.isFinite(n)&&Math.abs(n)<1e10))d[k][f]=n
 }
 for(const k of ['skill','data','prompt','example','pitfall','rule','other'])d.maker[k]=safe(value.maker?.[k])
 return d
}
export function buildLesson(m){
 if(!m||['skill','data','prompt','example','pitfall','rule','other'].some(k=>guard(m[k],k==='skill'?100:k==='rule'?190:480)))throw Error('Заполните все семь полей вымышленными данными без ссылок и контактов.')
 if(m.other.trim()===m.data.trim()||m.other.trim()===m.example.trim())throw Error('Измените данные для самостоятельной практики.')
 const t={title:m.skill,outcome:'Вы сможете выполнить задание с ИИ и самостоятельно проверить результат. Навык — '+m.skill+'.',mistake:m.pitfall,practice:m.other,
 steps:[
 {title:'Выделите исходные факты',action:'Сверьте условия, отметьте, что известно и чего не хватает. Не загружайте личные сведения.',why:'Модель может заполнить пробел догадкой.',example:m.data,check:'Вы можете указать источник каждого условия.',hint:'Отделите подтверждённое от предположений.'},
 {title:'Соберите запрос',action:'Напишите собственную инструкцию и сравните с образцом. Укажите адресата, ограничения и вид ответа.',why:'Конкретный запрос проще проверить.',example:m.prompt,check:'В запросе видно, как поступить при пропуске данных.',hint:'Замените размытые слова наблюдаемым критерием.'},
 {title:'Сравните ответ с источником',action:'Проверьте каждое утверждение и попросите исправить конкретную ошибку. Повторите проверку.',why:m.pitfall,example:m.example,check:m.rule,hint:'Найдите одно расхождение, которое меняет решение.'}],
 criteria:['Я использовал только разрешённые учебные факты.',m.rule,'Я могу показать, что исправил и почему.'],
 quiz:{question:'Как проверить итог, если ИИ добавил условие без источника?',choices:['Оставить формулировку, если она уверенная','Проверить основание и убрать неподтверждённое','Укоротить текст без проверки'],correct:1,hint:'Откуда известно новое условие?',why:'Уверенная формулировка не подтверждает факт.'}}
 return normalizeLesson(t)
}
export const marketing={skill:'Проверить условия акции в тексте ИИ',data:'С 10 по 12 апреля по коду ВЕСНА скидка до 20% на детские куртки из подборки.',prompt:'Для покупателя напиши одну строку по условиям акции. Сохрани максимальную скидку, категорию, даты, границы подборки и код. Не добавляй новые обещания.',example:'10–12 апреля по коду ВЕСНА — скидка до 20% на детские куртки из подборки.',pitfall:'Фраза «20% на все куртки» превращает максимум в фиксированную скидку и меняет ассортимент.',rule:'Сверены даты, граница скидки, код, товары и ограничения.',other:'С 3 по 5 июня по коду ЛЕТО скидка 15% на вторую футболку из подборки. Комплекты исключены. Подготовьте текст для баннера и обоснуйте формулировку скидки.'}

