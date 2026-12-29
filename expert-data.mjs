import { riskReason } from './privacy.mjs'

const clean=(value,limit)=>{
  if(typeof value!=='string'||value.length>limit)throw new TypeError('INVALID_FIELD')
  const text=value.normalize('NFKC').replace(/\s+/gu,' ').trim()
  if(text.length<3||text.length>limit||/[<>\p{Cc}\p{Cf}\p{Cs}]|:\/\/|www\.|(?:^| )\w:\\/iu.test(text)||riskReason(text))throw new TypeError('INVALID_FIELD')
  return text
}

export function expertFields(data){
  const task=clean(data.task,320),attempt=clean(data.attempt,420)
  const expected=clean(data.expected,320),question=clean(data.question,380)
  if(riskReason([task,attempt,expected,question].join(' ')))throw new TypeError('INVALID_FIELD')
  return {task,attempt,expected,question}
}
export const expertAnswer=value=>clean(value,1200)
export const validTransfer=({outcome,skill,repeated})=>['solo','help','retry','wrong','hint'].includes(outcome)&&
  ['units','sizes','check'].includes(skill)&&typeof repeated==='boolean'
