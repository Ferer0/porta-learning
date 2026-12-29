import { departments } from './knowledge.mjs'
import { recoverTransfer } from './repeat-task.mjs'

// В карте только результаты учебных ситуаций. Никаких ответов, названий
// документов, содержимого ТЗ, времени работы или текстов из чата.
export const growthKey='happy-legacy:practice:1'
export const skillKeys=['role','brief','verify']
export const milestones=[3,6,10]
export const hintNames=['Подробные подсказки','Короткие пояснения','Сначала ориентир','Помощь по запросу']
export const profileKey=({dept,role})=>dept+'|'+role
const validCount=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000?x:0
const fresh=()=>({solved:0,solo:0,series:0,helped:false,wrong:false,recent:[]})
const outcomes=['solo','help','retry']

function recoverSkill(raw){
  const solved=validCount(raw?.solved)
  const solo=Math.min(validCount(raw?.solo),solved)
  const recent=solved&&Array.isArray(raw?.recent)?raw.recent.slice(-20).filter(item=>outcomes.includes(item)).slice(-solved):[]
  const helped=raw?.helped===true,wrong=raw?.wrong===true
  // Не доверяем сохранённому уровню. Подтверждаем серию последними исходами.
  const tail=recent.length-1-recent.findLastIndex(result=>result!=='solo')
  const series=helped||wrong?0:Math.min(validCount(raw?.series),solo,tail,10)
  return {solved,solo,series,helped,wrong,recent}
}
function cleanRow(profile,row){
  const data={fixed:row.fixed===true,checks:validCount(row.checks),lessons:validCount(row.lessons)}
  data.transfer=recoverTransfer(profile,row.transfer)
  for(const id of skillKeys)data[id]=recoverSkill(row[id])
  return data
}
export function recoverGrowth(raw){
  let x
  try{x=JSON.parse(raw)}catch{return {}}
  const out={}
  for(const d of departments)for(const role of d.roles){
    const key=profileKey({dept:d.id,role})
    const row=x?.[key]
    if(row&&typeof row==='object')out[key]=cleanRow({dept:d.id,role},row)
  }
  return out
}
export function personal(s){
  const key=profileKey(s.thread)
  return s.progress?.[key]||{fixed:false,checks:0,lessons:0,role:fresh(),brief:fresh(),verify:fresh(),transfer:{}}
}
const stage=n=>milestones.filter(k=>n>=k).length
export function stageFor(track,fixed=false){
  if(fixed||track.wrong||track.helped)return 0
  const rank=stage(track.series)
  // Пока решаем с помощью, пояснение полное. После одной подсказки
  // прежняя серия смягчает возврат на одну ступень до следующей ошибки.
  const recent=track.recent||[]
  const last=recent.findLastIndex(result=>result!=='solo')
  if(recent[last]!=='help')return rank
  const before=last-1-recent.slice(0,last).findLastIndex(result=>result!=='solo')
  return Math.max(rank,stage(Math.min(before,track.solo-track.series))-1)
}

// Просьба показать подробности раскрывает помощь для текущей реплики,
// проверки или шага ТЗ. Её не сохраняем ни в карте, ни в истории общения.
const expanded=new WeakMap()
function focus(s,id){
  if(id==='verify')return s.work?.report
  if(id==='brief')return s.thread.messages?.findLast(m=>m.revision&&(!s.thread.coach||m.revision.uid===s.thread.coach))?.revision
  return s.thread.messages?.at(-1)
}
export function supportLevel(s,id){
  const profile=s?.progress&&s.thread?personal(s):null
  if(profile){
    const target=focus(s,id)
    if(target && expanded.has(target) && expanded.get(target)===target.step)return 0
  }
  return profile&&skillKeys.includes(id)?stageFor(profile[id],profile.fixed):0
}

// Один правильный ответ после подсказки или повторной попытки остаётся практикой.
// Номер ситуации сдвигается только после верного решения. Повторный клик безопасен.
export function advance(track,action,index){
  if(index!==track.solved||!['help','wrong','correct'].includes(action))return false
  if(action!=='correct'){
    track.series=0
    track[action==='wrong'?'wrong':'helped']=true
    return true
  }
  const outcome=track.wrong?'retry':track.helped?'help':'solo'
  if(outcome==='solo'){
    track.solo++
    track.series=Math.min(10,track.series+1)
  }else track.series=0
  track.solved++
  track.recent=[...track.recent,outcome].slice(-20)
  track.helped=false
  track.wrong=false
  return outcome
}

// Вкладка в закрытом пилоте живёт меньше суток. Для повторений оставляем
// только числовые показатели в отдельном ключе пользователя. Коды должностей
// устойчивы к перестановке пунктов в меню. Это не шифрование или проверка прав.
function roleCode(key){
  let code=2166136261
  for(const c of key)code=Math.imul(code^c.charCodeAt(0),16777619)
  return code>>>0
}
function pilotMap({dept,progressId}){
  const roles=departments.find(d=>d.id===dept)?.roles
  if(!roles||typeof progressId!=='string'||!/^[a-f0-9]{32}$/.test(progressId))throw Error('INVALID_PROGRESS_SCOPE')
  const profiles=roles.map(role=>{
    const key=profileKey({dept,role})
    return {dept,role,key,code:roleCode(key)}
  })
  if(new Set(profiles.map(t=>t.code)).size!==roles.length)throw Error('DUPLICATE_ROLE_CODE')
  return {
    key:growthKey+':pilot:'+progressId,
    write(progress){
      const state={}
      for(const p of profiles)if(progress[p.key])state[p.code]=cleanRow(p,progress[p.key])
      return JSON.stringify(state,(name,value)=>{
        if(name==='recent')return value.map(item=>outcomes.indexOf(item))
        return typeof value==='boolean'?+value:value
      })
    },
    read(raw){
      let state
      try{state=JSON.parse(raw)}catch{return {}}
      const result={}
      for(const p of profiles){
        const row=state?.[p.code]
        if(!row||typeof row!=='object')continue
        row.fixed=row.fixed===1
        for(const id of skillKeys){
          const item=row[id]
          if(!item||typeof item!=='object')continue
          item.helped=item.helped===1
          item.wrong=item.wrong===1
          item.recent=Array.isArray(item.recent)?item.recent.slice(-20).map(n=>Number.isInteger(n)?outcomes[n]:null):[]
        }
        for(const item of Object.values(row.transfer??{})){
          if(!item||typeof item!=='object')continue
          item.missed=item.missed===1
          item.helped=item.helped===1
        }
        result[p.key]=cleanRow(p,row)
      }
      return result
    }
  }
}

export function installGrowth({s,notice,render,storage,progressStorage}){
  let raw
  let format={key:growthKey,read:recoverGrowth,write:JSON.stringify}
  try{
    if(s.account?.progressId!==undefined){
      format=pilotMap(s.account)
      storage=progressStorage??globalThis.localStorage
    }else storage??=globalThis.localStorage
    raw=storage.getItem(format.key)
  }catch{s.progressTemporary=true}
  s.progress=format.read(raw)
  function sync(){
    if(s.progressTemporary)return
    try{
      const latest=storage.getItem(format.key)
      if(latest!==raw){s.progress=format.read(latest);raw=latest}
    }catch{s.progressTemporary=true}
  }
  function change(fn,profile=s.thread){
    sync()
    const key=profileKey(profile)
    const row=s.progress[key]??=personal({thread:profile})
    const result=fn(row)
    if(!s.progressTemporary){
      try{
        raw=format.write(s.progress)
        storage.setItem(format.key,raw)
      }catch{s.progressTemporary=true}
    }
    if(s.progressTemporary)notice('Карта доступна только в этой вкладке. Браузер не сохранил результат.')
    return result
  }
  globalThis.addEventListener?.('storage',event=>{
    if(event.key!==null&&event.key!==format.key)return
    sync()
    if(s.page==='skills'&&!document.querySelector('dialog[open]'))render()
  })
  const help=id=>{
    const target=focus(s,id)
    if(target&&typeof target==='object')expanded.set(target,target.step)
  }
  return {change,help,sync}
}
