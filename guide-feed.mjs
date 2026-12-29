import {e} from './views.mjs'
const sources={chatgpt:'https://help.openai.com/en/articles/6825453-chatgpt-release-notes',claude:'https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan',grok:'https://docs.x.ai/x-subscription/pricing'}
const descriptions={chatgpt:'ChatGPT · изменения в сервисе',claude:'Claude · оплата API и подписка',grok:'Grok · тарифы подписки'}
export function parseFeed(row,vendor){
 const item=row?.entries?.find(x=>x.id===vendor)
 if(!item||![row.revision,row.reviewed,item.title,item.text,item.example].every(t=>typeof t==='string'&&t.trim()&&t.length<1200))throw Error()
 return [row.revision,row.reviewed,item.title,item.text,item.example]
}
export function feedPanel(vendor){
 if(!Object.hasOwn(sources,vendor))return ''
 return `<details class="hm" open><summary>Пример из справочника портала</summary>
   <p id="hm-feed" data-vendor="${e(vendor)}">Локальная справка редакции портала.</p>
   <div class="hm-line"><button type="button" class="button" data-act="hub-feed">Обновить справку портала</button>
   <a class="button" href="${sources[vendor]}" target="_blank" rel="noopener noreferrer">${e(descriptions[vendor])}</a></div>
   <small>Кнопка перечитывает файл портала. Изменения в сервисе отсюда не отслеживаются.</small></details>`
}
const lastGood=new Map()
let cached=null
export async function syncFeed(force=false){
 const el=document.querySelector('#hm-feed')
 if(!el){cached=null;return}
 const v=el.dataset.vendor
 if(!['http:','https:'].includes(location.protocol)){el.textContent='Автономная версия. Для проверки файла нужен сервер портала.';return}
 if(force||cached?.vendor!==v)cached={vendor:v,promise:fetch('./guide-feed.txt',{cache:'no-store',signal:AbortSignal.timeout(6000)}).then(r=>r.ok?r.json():Promise.reject()).then(row=>({values:parseFeed(row,v),at:new Date().toLocaleString('ru-RU')}))}
 const ref=cached
 try{
  const {values:[version,day,title,text,example],at}=await ref.promise
  if(ref===cached){el.innerHTML=`<b>${e(title)}</b> · ${e(version)}<br>${e(text)}<br>Пример — ${e(example)}<small>Сверено редактором ${e(day)}. Файл загружен ${e(at)}.</small>`;lastGood.set(v,el.innerHTML)}
 }catch{if(ref===cached)el.innerHTML='Свежая редакция недоступна. '+(lastGood.has(v)?'Последняя успешная загрузка в этой вкладке.<br>'+lastGood.get(v):'Ниже встроенный справочник.')}
}
