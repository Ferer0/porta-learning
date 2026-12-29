

import { pilotQuestions,baseline07 } from './pilot-questions.mjs'
import { knowledge } from '../knowledge.mjs'
import { tutor, findDept } from '../mentor.mjs'

// Контроль исправлений по известным вопросам. Не подменяет слепую оценку на новых данных.
export function results(mode='new',roleIndex=0,questions=pilotQuestions){
  return questions.flatMap(([dept,id,...texts],n)=>texts.map((question,index)=>{
    const role=findDept(dept).roles[roleIndex]
    const reply=tutor({dept,role,mode,question})
    const expected=index===2?'Нет материала':knowledge.find(k=>k.id===id).title
    const actual=reply.source?.title||(reply.missing&&!reply.choices?'Нет материала':'Уточнение')
    const before=questions===pilotQuestions?baseline07[n*3+index]:undefined
    return {dept,role,mode,question,expected,before,actual,ok:actual===expected}
  }))
}
// Только вымышленные вопросы, без загрузки материалов команды и истории.
let snapshot
export function searchCheck(dept){
  snapshot??=results()
  return {
    count:snapshot.length,
    previous:snapshot.filter(row=>row.before===row.expected).length,
    current:snapshot.filter(row=>row.ok).length,
    examples:snapshot.filter(row=>row.dept===dept)
  }
}
