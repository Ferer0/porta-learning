import {btn,e} from './views.mjs'
export const button=(act,label,value='',primary=false)=>btn('hub-'+act,label,'',primary?'primary':'button',value)
export const link=(hash,title)=>`<a class="button" href="#${hash}">${e(title)}</a>`
export const line=(...items)=>`<div class="hm-line">${items.join('')}</div>`
export const card=(title,body)=>`<section class="hm-card"><h3>${e(title)}</h3>${body}</section>`
export const grid=(...items)=>`<div class="hm-grid">${items.join('')}</div>`
export const input=(key,title,max=160,value='',extra='required')=>`<label>${e(title)}${max>160?`<textarea rows="4" name="${key}" maxlength="${max}" ${extra}>${e(value)}</textarea>`:`<input name="${key}" maxlength="${max}" value="${e(value)}" ${extra}>`}</label>`
export const select=(key,title,options,value)=>`<label>${e(title)}<select name="${key}">${Object.entries(options).map(([v,t])=>`<option value="${e(v)}" ${value==v?'selected':''}>${e(t)}</option>`).join('')}</select></label>`
export const form=(act,body,submit,id='')=>`<form class="hm" data-hub="${act}" data-id="${e(id)}">${body}<p class="hm-error" role="alert"></p><button class="primary" type="submit">${e(submit)}</button></form>`
export const searchBox=title=>`<label class="hm-search">${e(title)}<input type="search" data-hm-search maxlength="120" placeholder="Начните вводить слово"></label><small aria-live="polite" data-hm-found></small>`
export function searchCards(field){
 const root=field.closest('[data-hm-list]')
 if(!root)return
 const q=field.value.trim().toLowerCase()
 let total=0
 for(const item of root.querySelectorAll('.hm-grid > .hm-card')){
  item.hidden=!!q&&!item.textContent.toLowerCase().includes(q)
  if(!item.hidden)total++
 }
 root.querySelector('[data-hm-found]').textContent=q?(total?'Найдено — '+total:'Совпадений нет. Измените запрос.'):''
}
export const date=ms=>new Date(ms).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})
