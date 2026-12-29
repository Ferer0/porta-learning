import {e,btn} from './views.mjs'
const supported=/^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm|ogg)|audio\/(mpeg|mp4|ogg|webm|wav|x-wav))$/
export function checkMedia(file){
 if(!file?.size||file.size>25*1024*1024)throw Error('Нужен непустой файл до 25 МБ.')
 if(!supported.test(file.type))throw Error('Используйте PNG, JPG, WebP, GIF, MP4, WebM, OGG, MP3 или WAV.')
 return file.type.split('/')[0]
}
export function attach(d,key,files){
 if(!['brief','work'].includes(key))return
 const items=Array.from(files)
 if(!items.length)return
 const prev=d.media?.[key]||[]
 if(prev.length+items.length>4)throw Error('До четырёх вложений в каждой части.')
 const types=items.map(checkMedia)
 d.media??={}
 d.media[key]=prev.concat(items.map((file,i)=>({kind:types[i],name:file.name,url:URL.createObjectURL(file)})))
}
export function release(d,key,index){
 if(!key){for(const k of ['brief','work'])release(d,k);return}
 const items=d?.media?.[key]||[]
 for(const item of index==null?items.splice(0):items.splice(index,1))URL.revokeObjectURL(item.url)
}
export function fileTarget(list){
 const files=Array.from(list)
 if(!files.length)return
 if(files.every(f=>supported.test(f.type)))return 'media'
 if(files.length===1&&/\.(txt|csv|md|docx|xlsx)$/i.test(files[0].name))return 'document'
 throw Error('Перенесите один документ или несколько фото, видео и аудио отдельно. Проверьте формат.')
}
export function withDescription(body,description,limit){
 const text=description.trim()
 if(!text)throw Error('Опишите, что видно или слышно во вложении.')
 const next=[body.trimEnd(),text].filter(Boolean).join('\n')
 if(next.length>limit)throw Error('Описание не помещается. Сократите текст до '+limit+' символов.')
 return next
}
export function evidence(d,key){
 const title=key==='work'?'Результат':'ТЗ'
 const items=d.media?.[key]||[]
 return `<details class="hm-media" ${items.length?'open':''}><summary>+ Фото, видео или аудио · ${items.length}/4</summary>
 <small>Предпросмотр на устройстве до смены чата. В проверку идёт только текст. Опишите важный фрагмент, таймкод или расшифровку в поле выше.</small>
 <input type="file" multiple data-media="${key}" aria-label="${title} · медиа до 25 МБ" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,audio/*">
 ${items.map(({url,name,kind,caption},j)=>`<figure>${kind==='image'?`<img src="${e(url)}" alt="${e(name)}">`:`<${kind} src="${e(url)}" controls preload="metadata"></${kind}>`}<figcaption>${e(name)} ${btn('wk-remove-media','Убрать','X','plain',key+':'+j)}</figcaption><label>Что проверить · ${title} ${j+1}<textarea data-hm-caption="${key}:${j}" rows="2" maxlength="800" placeholder="Например, на 00:14 виден итог по возвратам">${e(caption||'')}</textarea></label>${btn('wk-caption','Добавить описание в текст','Plus','button',key+':'+j)}</figure>`).join('')}</details>`
}
