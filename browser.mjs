import {dispatch,exportChanges,loadDatabase} from './runtime.mjs'
let engine,server,storage,version=0,stale=true,pending=Promise.resolve()
const requested=new URL(location.href).searchParams.get('mode')
export const mode=['personal','pilot'].includes(requested)?requested:'demo'
const roster=[]
const scope='porta-web-1-'+mode+':'+new URL('./',import.meta.url).pathname
function serialize(fn){
  if(navigator.locks?.request)return navigator.locks.request(scope,fn)
  const next=pending.then(fn,fn);pending=next.catch(()=>{});return next
}
function open(){
 return new Promise((ok,fail)=>{
   const q=indexedDB.open(scope,1)
   q.onupgradeneeded=()=>q.result.createObjectStore('state')
   q.onerror=()=>fail(q.error)
   q.onsuccess=()=>ok(q.result)
 })
}
function fromStore(){
 return new Promise((done,fail)=>{
   const t=storage.transaction('state','readonly'),s=t.objectStore('state')
   let next,changed=false,bytes
   const read=s.get('revision')
   read.onsuccess=()=>{
     next=read.result??0
     changed=stale||next!==version
     if(changed){
       const file=s.get('db')
       file.onsuccess=()=>{bytes=file.result}
     }
   }
   t.oncomplete=()=>{
     try{
       if(changed){
         if(!bytes&&(next||server))throw Error('Storage changed, reload')
         loadDatabase(engine,bytes);version=next;stale=false
       }
       done()
     }catch(e){fail(e)}
   }
   t.onabort=()=>fail(t.error||Error('Cannot read storage'))
 })
}
async function commit(){
 const bytes=exportChanges()
 if(!bytes)return
 return new Promise((done,fail)=>{
   const t=storage.transaction('state','readwrite'),s=t.objectStore('state')
   const read=s.get('revision')
   read.onsuccess=()=>{
     if((read.result??0)!==version){t.abort();return}
     s.put(bytes,'db');s.put(version+1,'revision')
   }
   t.oncomplete=()=>{version++;done()}
   t.onabort=()=>fail(t.error||Error('Storage conflict'))
 })
}
export async function connect(){
  const wasm=new URL('./vendor/sql-wasm.wasm',import.meta.url)
  const binary=await fetch(wasm)
  if(!binary.ok)throw Error('Не удалось получить SQLite')
  engine=await globalThis.initSqlJs({wasmBinary:await binary.arrayBuffer()})
  storage=await open()
  const {createPortal}=await import('./server.mjs')
  await serialize(async()=>{
    await fromStore()
    server=createPortal({filename:'portal',workspace:'studio',mode,ports:{issue:(person,value)=>roster.push({person,value})}})
    await commit()
  })
}
export async function localFetch(url,options={}){
 const loc=new URL(url,location.href)
 const prefix=new URL('./',import.meta.url).pathname
 if(loc.origin!==location.origin||!loc.pathname.startsWith(prefix))throw Error('Только учебные запросы')
 const route=loc.pathname.slice(prefix.length-1)
 if(!/^\/api\/(core|v1)\//.test(route))throw Error('Только учебные запросы')
 return serialize(async()=>{
   options.signal?.throwIfAborted()
   try{
    await fromStore()
    const res=await dispatch(server,route,options)
    await commit()
    return res
   }catch(error){
    stale=true
    const tip=document.getElementById('portal-warning')
    if(tip){tip.hidden=false;tip.textContent='Не удалось сохранить данные. Проверьте место в браузере и перезагрузите страницу.'}
    throw error
   }
 })
}

export function showTrainingCodes(form){
  if(mode!=='pilot')return
  const choice=form.querySelector('select')
  for(const [index,entry] of roster.entries()){
    const role={admin:'Администратор',employee:'Сотрудник',expert:'Эксперт',manager:'Руководитель'}[entry.person.rights]
    choice.add(new Option(entry.person.name+' · '+role,String(index)))
  }
  choice.onchange=()=>{
    form.querySelector('input').value=choice.value===''?'':roster[Number(choice.value)]?.value||''
  }
  document.getElementById('portal-loading')?.remove()
}

async function snapshot(){
  return serialize(async()=>{
    await fromStore()
    const bytes=await new Promise((ok,fail)=>{
      const tx=storage.transaction('state','readonly')
      const q=tx.objectStore('state').get('db')
      q.onsuccess=()=>ok(q.result)
      q.onerror=()=>fail(q.error)
    })
    if(!bytes?.length)throw Error('Missing database')
    const db=new engine.Database(bytes)
    try{
      if(db.exec('PRAGMA integrity_check')[0].values[0][0]!=='ok'||
        db.exec('SELECT mode FROM pn_space WHERE id=1')[0].values[0][0]!==mode)throw Error('Invalid copy')
    }finally{db.close()}
    return bytes
  })
}
document.addEventListener('click',async e=>{
  const button=e.target.closest?.('[data-web-snapshot]')
  if(!button||button.disabled)return
  const tip=button.parentElement.querySelector('[role=status]')
  button.disabled=true
  tip.textContent='Проверяем копию…'
  try{
    const bytes=await snapshot()
    const {saveBytes}=await import('./version-files.mjs')
    saveBytes('studio-'+mode+'.sqlite',bytes,'application/vnd.sqlite3')
    tip.textContent='Целостность проверена. Сохраните файл в отдельной папке.'
  }catch{tip.textContent='Снимок создать не удалось. Проверьте доступ к хранилищу.'}
  finally{button.disabled=false}
})
