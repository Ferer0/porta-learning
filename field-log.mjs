import { causes } from './obstacles.mjs'
import { exact, requireValid, uuid } from './exchange.mjs'
import { labs } from './field-cases.mjs'

export const levels={
  self:'Самопроверка',checked:'Проверено по условию',independent:'Новый пример без помощи',
  supported:'С подсказкой или после разбора',retry:'Нужно повторить',unsafe:'Поспешное продолжение',
  extra:'Лишняя остановка',stopped:'Обоснованная остановка',signal:'Препятствие',urgent:'Критичное препятствие'
}
export const fixes=['Назначить владельца','Уточнить инструкцию','Исправить доступ','Проверить программу','Выделить время','Изменить процесс','Проверить эффект']
export const day=86400000
const member=(obj,k)=>typeof k==='string'&&Object.hasOwn(obj,k)
export function checkEvent(event){
  exact(event,['id','level','subject'])
  const {id,level,subject}=event
  requireValid(uuid(id)&&member(levels,level))
  if(['urgent','signal'].includes(level))requireValid(member(causes,subject))
  else requireValid(member(labs,subject)||['lesson','practice'].includes(subject))
  return {id,level,subject}
}
export function checkFix(data){
  exact(data,['subject','action','days','state','version'])
  const {subject,action,days,state,version}=data
  requireValid(member(causes,subject)&&fixes.includes(action)&&[1,3,7,14].includes(days)&&['open','testing','closed'].includes(state)&&Number.isSafeInteger(version)&&version>=0)
  return {subject,action,days,state,version}
}
// Для прошлого и текущего периода используем одинаковое окно наблюдения.
export function totals(events,changes=[],team=false,now=Date.now()){
  const counts={},signals=[]
  const recent=events.filter(r=>r.time>=now-7*day&&r.time<=now)
  for(const {level} of recent)counts[level]=(counts[level]||0)+1
  for(const subject of Object.keys(causes)){
    const list=events.filter(r=>r.subject===subject&&['signal','urgent'].includes(r.level))
    const week=list.filter(r=>r.time>=now-7*day)
    const distinct=new Set(week.map(r=>r.owner)).size
    const critical=week.some(r=>r.level==='urgent')
    const fix=changes.find(r=>r.subject===subject)
    if(!fix&&!critical&&(team?distinct:week.length)<(team?2:1))continue
    const signal={subject,count:week.length,critical,recurring:team?distinct>1:week.length>1}
    if(fix){
      const size=Math.max(0,Math.min(fix.days*day,now-fix.time))
      const count=(a,b)=>list.filter(r=>r.time>=a&&r.time<b).length
      Object.assign(signal,{fix,before:count(fix.time-size,fix.time),after:count(fix.time,fix.time+size),size})
    }
    signals.push(signal)
  }
  return {counts,signals:signals.sort((a,b)=>Number(b.critical)-Number(a.critical)||b.count-a.count)}
}
