import { departments } from './knowledge.mjs'
import { roleProfile } from './profile.mjs'
import { drillsFor, skillDrill } from './skill-drills.mjs'
import { personal } from './growth.mjs'
import { transferSummary } from './repeat-task.mjs'
import { warehouseCases } from './career-cases.mjs'

// Коды остаются прежними при перестановке пунктов выбора должности.
// Это связи учебных тем, а не табель должностей или порядок назначения.
const profiles={
  'Кладовщик':['keeper','verify'],'Комплектовщик':['picker','verify'],'Начальник смены':['shift','recount','brief'],
  'Менеджер по продажам':['sales','brief'],'Торговый представитель':['rep','brief'],'Руководитель группы продаж':['lead','verify'],
  'Оператор чата':['chat','brief'],'Специалист по обращениям':['cases','verify'],'Старший оператор':['senior','brief'],
  'Контент-менеджер':['content','verify'],'Редактор':['editor','brief'],'Фотограф':['photo','verify'],
  'Маркетолог':['marketing','verify'],'Специалист по рекламе':['ads','brief'],'Менеджер рассылок':['mail','verify'],
  'Рекрутер':['hiring','brief'],'Специалист по адаптации':['onboarding','verify'],'Менеджер по персоналу':['people','brief'],
  'Специалист техподдержки':['support','brief'],'Системный администратор':['admin','verify'],'Разработчик 1С':['developer','brief'],
  'Бухгалтер':['accountant','verify'],'Финансовый аналитик':['finance','verify'],'Специалист казначейства':['treasury','brief'],
  'Менеджер по закупкам':['buyer','verify'],'Категорийный менеджер':['category','brief'],'Специалист по снабжению':['supply','brief'],
  'Логист':['logistics','verify'],'Диспетчер':['dispatch','verify'],'Координатор доставки':['delivery','brief'],
  'Аналитик данных':['data','verify'],'Бизнес-аналитик':['business','brief'],'Аналитик продаж':['analyst','verify'],
  'Руководитель отдела':['manager','brief'],'Руководитель проекта':['project','verify'],'Операционный директор':['director','brief']
}
const extras=[
  ['senior-keeper','Старший кладовщик','units','sizes','verify'],
  ['warehouse-head','Руководитель склада','capacity','quality'],
  ['stock','Специалист по учёту','balance','duplicate'],
  ['flow','Аналитик складских процессов','queue','cycle'],
  ['automation','Специалист по автоматизации','threshold','alerts']
]
const support={
  brief:{
    example:'Утром руководителю нужна сводка заказов. В задаче нет периода и формата.',
    focus:'Уточните, за какой период собрать данные, какие поля показать и кто проверит итог.',
    check:'Исполнитель может показать одну заполненную строку и назвать срок и критерии приёмки.'
  },
  verify:{
    example:'В реестре идут номера от 11 до 15. В выгрузке видны 11, 12, 14 и 15.',
    focus:'Сверьте границы списка и пройдите по строкам в порядке номеров.',
    check:'Нужно найти в исходном реестре запись № 13 и уточнить причину пропуска.'
  }
}
const tools={'1c':'1С',erp:'ERP',excel:'Excel',ai:'ИИ'}
const catalog=new Map()
const positions=new Map()
for(const [id,item] of Object.entries(warehouseCases))catalog.set(id,{...item,tool:'Excel'})
for(const department of departments){
  for(const role of department.roles){
    const [id,...also]=profiles[role],dept=department.id
    const profile={dept,role}
    const subject=roleProfile(dept,role)
    const roleKey='work-'+id
    positions.set(id,{id,...profile,skills:[roleKey,...also]})
    for(const drill of drillsFor(profile)){
      const {title,description}=drill
      if(drill.id==='role'){
        const {question,example,focus,check,app}=subject
        catalog.set(roleKey,{title,task:question,example,focus,check,tool:tools[app],profile,track:'role'})
      }else if(!catalog.has(drill.id)){
        catalog.set(drill.id,{title,task:description,...support[drill.id],tool:'',track:drill.id})
      }
    }
  }
}
for(const [id,role,...skills] of extras)positions.set(id,{id,role,dept:'warehouse',extra:true,skills})

export const careerRoles=()=>Array.from(positions.values())
export const careerSkills=()=>Array.from(catalog,([key,item])=>({id:'career-'+key,title:item.title}))
export const careerStart=profile=>careerRoles().find(p=>!p.extra&&p.dept===profile?.dept&&p.role===profile?.role)

// Если роли связаны, берём только участок от старта до цели. Уже пройденные
// по должности этапы, например до начальника смены, заново не навязываем.
const paths=[
  ['picker','keeper','senior-keeper','shift','warehouse-head'],
  ['picker','keeper','senior-keeper','stock','flow','automation'],
  ['picker','keeper','senior-keeper','stock','data','business'],
  ['picker','keeper','senior-keeper','stock','data','analyst'],
  ['picker','keeper','senior-keeper','shift','manager','director'],
  ['rep','sales','lead','manager','director'],
  ['chat','cases','senior','manager','director'],
  ['photo','content','editor'],['ads','marketing'],['mail','marketing'],
  ['hiring','onboarding','people'],['support','admin'],['support','developer'],
  ['accountant','finance'],['accountant','treasury'],['supply','buyer','category'],
  ['dispatch','logistics','delivery'],['data','analyst','business'],['project','director']
]
export function routeTo(start,goal){
  if(!positions.has(start)||!positions.has(goal))return []
  if(start===goal)return [start]
  for(const path of paths){
    const a=path.indexOf(start),b=path.indexOf(goal)
    if(a>=0&&b>a)return path.slice(a,b+1)
  }
  const from=positions.get(start),to=positions.get(goal)
  if(from.dept!==to.dept){
    const entry={warehouse:'keeper',analytics:'data',management:'manager',support:'chat',sales:'sales',it:'support'}[to.dept]
    const path=entry&&paths.find(p=>p.includes(entry)&&p.indexOf(goal)>p.indexOf(entry))
    if(path)return [start,...path.slice(path.indexOf(entry),path.indexOf(goal)+1)]
  }
  if(start==='shift'&&['stock','flow','automation'].includes(goal))return [start,...routeTo('stock',goal)]
  return [start,goal]
}

export function goalSuggestions(start){
  if(!start)return []
  const local={
    warehouse:['warehouse-head','automation'],sales:['lead','analyst'],support:['senior','business'],
    content:['editor','marketing'],marketing:['marketing','analyst'],hr:['people','manager'],
    it:['developer','business'],finance:['finance','data'],purchasing:['category','analyst'],
    logistics:['delivery','flow'],analytics:['business','project'],management:['director','project']
  }
  const choices=new Set([...local[start.dept],'manager','project'])
  choices.delete(start.id)
  return Array.from(choices).slice(0,2).map(key=>positions.get(key))
}

const normalize=v=>typeof v==='string'?v.normalize('NFC').trim().toLowerCase().replaceAll('ё','е')
  .replace(/[?!.,]+$/u,'').replace(/\s+/gu,' '):''

function assessedSkill(key,results,row,transfers,own,profile){
  const item=catalog.get(key),id='career-'+key
  const attempt=results[id]||{}
  // Специальность из другой ветки не подменяет текущий профиль. Задачи
  // «Проверка данных» и «Постановка ТЗ» переносятся между этапами этой карты.
  const practice=item.track&&(!item.profile||item.profile.role===profile.role)?row[item.track]:null
  const transfer=item.transfer&&transfers.find(t=>t.id===item.transfer)
  const names=[normalize(item.title),normalize(item.task)]
  const known=own.filter(x=>x?.id===id||names.includes(normalize(x?.title))||names.includes(normalize(x?.topic)))
  let source=''
  if(attempt.solo>0)source='Задание маршрута'
  else if(practice?.solo>0)source='Задача с выбором'
  else if(transfer?.confirmed)source='Самостоятельный повтор'
  else if(known.some(x=>x.verified===true&&x.solo===true))source='Мои навыки'
  const solo=!!source
  let status='Предстоит освоить'
  if(solo)status='Освоено · '+source
  else if(attempt.helped||attempt.wrong)status='Продолжите с подсказкой'
  else if(attempt.solved||practice?.solved||known.some(x=>x?.verified===true))status='С помощью · повторите сами'
  else if(transfer?.solved)status='Есть решение · нужен повтор'
  else if(known.length)status='Есть самопроверка'
  const {title,task,example,focus,check,tool}=item
  return {id,title,task,example,focus,check,tool,solo,status}
}

export function careerPlan(s,target,results={}){
  const start=careerStart(s.thread)
  const path=routeTo(start?.id,target)
  if(!path.length)return null
  const row=personal(s),transfers=transferSummary(s.thread,row).skills
  const known=s.mastery?.list?.()
  const skills=new Map()
  const stages=path.map((id,index)=>{
    const role=positions.get(id)
    const items=role.skills.map(key=>{
      if(!skills.has(key))skills.set(key,assessedSkill(key,results,row,transfers,Array.isArray(known)?known:[],s.thread))
      return skills.get(key)
    })
    return {...role,index,skills:items,done:items.filter(skill=>skill.solo).length}
  })
  const steps=stages.slice(stages.length>1?1:0)
  const needed=new Set(steps.flatMap(stage=>stage.skills))
  const done=Array.from(needed).filter(skill=>skill.solo).length
  const next=steps.find(stage=>stage.done<stage.skills.length)
  return {stages,goal:stages.at(-1),done,total:needed.size,next}
}

export function careerDrill(profile,id,index){
  if(!careerStart(profile)||typeof id!=='string'||!id.startsWith('career-')||!Number.isSafeInteger(index)||index<0)return null
  const item=catalog.get(id.slice(7))
  if(!item)return null
  return item.drill?item.drill(index%60):skillDrill(item.profile||profile,item.track,index%60+17)
}
