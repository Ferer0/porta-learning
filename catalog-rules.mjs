import {skillsList} from './team-rules.mjs'
import {riskReason} from './privacy.mjs'
export function offerFor(id,values,now){
 const chosen=skillsList.flatMap((tag,i)=>[1,2,3].includes(values?.[tag])?[[tag,values[tag]]]:[])
 if(!chosen.length)throw TypeError('Укажите хотя бы один навык и уровень.')
 const when=String(values.when||'').trim()
 if(!when||when.length>80||riskReason(when)||/[<>\p{Cf}]/u.test(when))throw TypeError('Укажите доступное время без контактов.')
 return {id,levels:Object.fromEntries(chosen),when,at:now}
}
export const matching=(rows,tag,min=1)=>rows.filter(p=>skillsList.some(k=>(!tag||tag===k)&&p.levels?.[k]>=min))
export const reasons={button:'Название кнопки изменилось',access:'Не хватает доступа',order:'Шаг больше не работает',example:'Пример устарел'}
export function canMark(p){
 return !!p&&!p.pending&&['lesson','project'].includes(p.kind)
}
export function changeReview(p,q,id,now){
 if(!canMark(p)||!q.confirmed)throw Error('Материал недоступен.')
 if(q.action==='flag'&&Object.hasOwn(reasons,q.reason)){
  return {...p.review,flags:[...new Set([...(p.review?.flags||[]),q.reason])]}
 }
 if(q.action==='verify'&&p.author===id&&typeof q.version==='string'&&q.version.trim()&&q.version.length<=40&&!riskReason(q.version)&&!/[<>\p{Cf}]/u.test(q.version)){
  return {version:q.version.trim(),verified:now,flags:[]}
 }
 throw TypeError('Проверьте версию и право подтвердить материал.')
}
