// Работает в браузере и Node.js. Для каждого извлечённого файла сверяем размер и SHA-256.
export async function verifiedBytes(store,hash){
  const row=store.index?.[hash]
  if(!/^[a-f0-9]{64}$/u.test(hash)||!Array.isArray(row))throw Error('Неизвестный файл.')
  const [length,blocks]=row
  if(!Number.isSafeInteger(length)||length<0||length>32*1024*1024||!Array.isArray(blocks))throw Error('Неверный размер файла.')
  const bytes=new Uint8Array(length)
  let offset=0
  for(const id of blocks){
    if(!Number.isSafeInteger(id)||typeof store.parts[id]!=='string')throw Error('Не найден блок файла.')
    const raw=atob(store.parts[id]),zip=new Uint8Array(raw.length)
    for(let n=0;n<raw.length;n++)zip[n]=raw.charCodeAt(n)
    const stream=new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))
    const reader=stream.getReader()
    try{
      while(true){
        const {done,value}=await reader.read()
        if(done)break
        if(offset+value.length>length){await reader.cancel();throw Error('Повреждён размер файла.')}
        bytes.set(value,offset);offset+=value.length
      }
    }finally{reader.releaseLock()}
  }
  if(offset!==length)throw Error('Не все данные прочитаны.')
  const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if(Array.from(sum,n=>n.toString(16).padStart(2,'0')).join('')!==hash)throw Error('Контрольная сумма файла не совпала.')
  return bytes
}

export function saveBytes(name,bytes,type='application/octet-stream'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([bytes],{type}));a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
