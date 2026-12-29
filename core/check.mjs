import {fail} from './runtime.mjs'
import {riskReason} from '../privacy.mjs'
export function line(value,max=160,required=false){
 if(value==null)value=''
 if(typeof value!=='string'||value.length>max||required&&!value.trim())throw fail(422,'Заполните обязательные поля и проверьте длину текста')
 if(riskReason(value))throw fail(422,'Уберите контакты и секреты из текста')
 return value.trim()
}
export function choice(value,choices){
 if(!choices.includes(value))throw fail(422,'Выберите значение из списка')
 return value
}
export function day(value){
 if(!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw fail(422,'Проверьте дату')
 return value
}
export const today=ms=>new Date(ms+10800000).toISOString().slice(0,10)
export function number(value){
 if(typeof value==='string'&&!value.trim()||!['string','number'].includes(typeof value)||!Number.isFinite(+value)||+value<0||+value>1e9)throw fail(422,'Проверьте числовое значение')
 return +value
}
export function safeLink(raw){
 const value=line(raw,500)
 if(!value)return ''
 try{const u=new URL(value);if(u.protocol==='https:'&&!u.search&&!u.hash&&!u.username&&!u.password)return u.href}catch{}
 throw fail(422,'Допустима только ссылка HTTPS без параметров, пароля и фрагмента')
}
