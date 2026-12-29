import { normalizeGuide } from './explain.mjs'
import { restoreRevision } from './revision.mjs'
import { departments } from './knowledge.mjs'
import { findDept, findApp, freshContext } from './mentor.mjs'
import { riskReason, safeVaultLink } from './privacy.mjs'
import { makeContribution } from './contributions.mjs'
import { eventCodes } from './topics.mjs'

export const categories=['Команда','Совет','Настройка','Ссылка на хранилище']
export const key='happy-legacy:mentor:2'
export const id=()=>crypto.randomUUID()
export function newThread(profile) {
  return {id:id(),mode:profile.mode,dept:profile.dept,role:profile.role,app:'',context:freshContext(),messages:[]}
}
export function normalizeNote(input) {
  const title=input.title?.trim(), text=input.text?.trim()
  if(!title||!text||title.length>100||text.length>6500||!categories.includes(input.category))throw Error('Заполните название, тип и текст закладки.')
  const vault=input.category===categories[3]
  // Метка секрета может оказаться в заголовке, а значение — в теле заметки.
  const reason=riskReason(title)||riskReason(text)||(!vault && riskReason(title+' '+text))
  if(reason)throw Error(reason+' Храните секреты в менеджере паролей.')
  if(vault&&!safeVaultLink(text))throw Error('Нужна HTTPS-ссылка 1Password или Bitwarden без параметров и якоря. Не вставляйте сам пароль.')
  if(!vault && /^(?:м[оа]й )?(?:парол|секрет|токен|api[ -]?ключ|код доступа)/iu.test(title))throw Error('Сохраните ссылку на запись в менеджере паролей вместо секрета.')
  return {title,category:input.category,text:vault?safeVaultLink(text):text}
}
export function parseProfile(profile) {
  const dept=findDept(profile?.dept)??departments[0]
  return {dept:dept.id,role:dept.roles.includes(profile?.role)?profile.role:dept.roles[0],mode:profile?.mode==='pro'?'pro':'new'}
}
const validID=x=>typeof x==='string' && /^[a-z0-9-]{1,60}$/i.test(x)
function restoreNotes(raw) {
  const notes=new Map()
  if(!Array.isArray(raw))return []
  for(const entry of raw.slice(0,200)){
    if(!validID(entry?.id))continue
    try {
      // Совпавшие идентификаторы не должны склеивать разные закладки.
      const item={id:notes.has(entry.id)?id():entry.id,...normalizeNote(entry)}
      if(validID(entry.parentId))item.parentId=entry.parentId
      notes.set(item.id,item)
    }catch{}
  }
  // Родитель может быть записан позже ребёнка. Разрываем только битую связь,
  // сохраняя и прежние плоские записи, и остальную часть каждой ветки.
  const checked=new Set()
  for(let item of notes.values()){
    const path=new Set()
    while(item.parentId&&!checked.has(item.id)){
      path.add(item.id)
      checked.add(item.id)
      const parent=notes.get(item.parentId)
      if(!parent||path.has(parent.id)){delete item.parentId;break}
      item=parent
    }
  }
  return [...notes.values()]
}
export function restore(raw){
  let x
  try{x=JSON.parse(raw)}catch{x=null}
  const state={profile:parseProfile(x?.profile),threads:[],notes:restoreNotes(x?.notes),records:[],current:''}
  if(Array.isArray(x?.records))for(const row of x.records.slice(0,200)){
    try{
      if(findDept(row.dept)&&['published','revoked','pending'].includes(row.status)){
        state.records.push({...makeContribution(row,row.id,row.createdAt),status:row.status})
      }
    }catch{}
  }
  if(Array.isArray(x?.threads))for(const t of x.threads.slice(0,30)){
    if(!t||!validID(t.id)||!findDept(t.dept)||!Array.isArray(t.messages))continue
    const messages=t.messages.slice(-60).filter(m=>m&&typeof m.text==='string'&&m.text.length<=(m.brief&&m.role==='user'?8000:6500)&&
      ['user','assistant'].includes(m.role)&&!riskReason(m.text)).map(m=>{
        const {ticket,transcript,attachment,preview,audio,frames,guide,done,revision,stepReply,...item}=m
        if(item.role==='assistant'&&typeof stepReply?.uid==='string'&&Number.isInteger(stepReply.index)&&stepReply.index>=0&&stepReply.index<6){
          item.stepReply={uid:stepReply.uid,index:stepReply.index}
          item.privateSource=true
        }
        const safe=normalizeGuide(guide)
        if(item.role==='assistant'&&safe){
          item.guide=safe
          if(item.brief&&revision){
            const restored=restoreRevision(revision,safe)
            if(restored)item.revision=restored
          }
          if(Array.isArray(done))item.done=[...new Set(done.filter(n=>Number.isSafeInteger(n)&&n>=0&&n<safe.steps.length))]
        }
        if(!['voice','screen','photo','video'].includes(item.media))delete item.media
        if(item.trendCodes!==undefined){
          const allowed=eventCodes(t.dept,item)
          item.trendCodes=Array.isArray(item.trendCodes)?allowed.filter(k=>item.trendCodes.includes(k)):[]
        }
        return item
      })
    state.threads.push({...parseProfile(t),id:t.id,app:findApp(t.app)?.id??'',messages,
      ...(!t.branch&&typeof t.coach==='string'&&messages.some(m=>m.revision?.uid===t.coach&&m.revision.tab==='plan')?{coach:t.coach}:{}),
      ...(Array.isArray(t.branch)?{branch:[...new Set(t.branch.slice(0,200).filter(validID))],focusId:validID(t.focusId)?t.focusId:''}:{}),
      ...(t.study===true?{study:true}:{}),
      context:t.context&&typeof t.context.topic==='string'?t.context:freshContext()})
  }
  if(state.threads.some(t=>t.id===x?.current))state.current=x.current
  return state
}
export function insertNote(state,data,editID) {
  const note=normalizeNote(data)
  const previous=editID&&state.notes.find(n=>n.id===editID)
  if(editID&&!previous)throw Error('Закладка уже недоступна.')
  if(state.notes.some(n=>n.text===note.text&&n.id!==editID))return false
  if(!previous&&state.notes.length>=200)throw Error('Достигнут предел в 200 закладок. Удалите ненужные записи.')
  const parentId=Object.hasOwn(data,'parentId')?data.parentId:previous?.parentId
  if(parentId!=null&&parentId!==''){
    const byId=new Map(state.notes.map(n=>[n.id,n]))
    const seen=new Set([editID])
    let target=parentId
    do {
      if(!validID(target)||!byId.has(target))throw Error('Выберите существующую закладку.')
      if(seen.has(target))throw Error('Нельзя перенести закладку внутрь её собственной ветки.')
      seen.add(target)
      target=byId.get(target).parentId
    }while(target)
    note.parentId=parentId
  }
  const item={id:editID||id(),...note}
  if(previous)state.notes[state.notes.indexOf(previous)]=item
  else if(parentId)state.notes.push(item)
  else state.notes.unshift(item)
  return true
}
