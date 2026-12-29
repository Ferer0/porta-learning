import {localFetch as fetch,showTrainingCodes,mode} from './browser.mjs'
let headers={}
export async function callCore(route,body={}){
 const r=await fetch('./api/core/'+route,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(18000)})
 const result=await r.json().catch(()=>({}))
 if(!r.ok)throw Object.assign(Error(result.error==='UNAVAILABLE'||!result.error?'Проверьте доступ и размер данных.':result.error),{status:r.status})
 return result
}
function scope(prefix,store=localStorage){
 const keys=()=>Object.keys(store).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length))
 return {getItem:k=>store.getItem(prefix+k),setItem:(k,v)=>store.setItem(prefix+k,v),removeItem:k=>store.removeItem(prefix+k),keys,clear:()=>keys().forEach(k=>store.removeItem(prefix+k))}
}
export async function beginPortal(shell){
 let x
 try{
  const last=sessionStorage.getItem('porta-pilot-token')
  if(last)headers={'X-Happy-Session':last}
  const actor=sessionStorage.getItem('porta-actor-'+mode)||''
  x=await callCore('start',{id:actor}).catch(e=>{if(e.status===403)return callCore('start')
   if(e.status!==401)throw e
   headers={}
   sessionStorage.removeItem('porta-pilot-token')
   for(const k of Object.keys(sessionStorage))if(k.startsWith('porta.v1.')&&k.includes('.pilot.'))sessionStorage.removeItem(k)
   shell.innerHTML='<main class="pilot-entry"><form autocomplete="off"><img src="./brand.svg" alt="" width="44"><h1>Порта · Учебный пилот</h1><p>Выбери вымышленного участника. Код для этой вкладки подставится автоматически. У других посетителей своя база.</p><label>Учебная роль<select required><option value="" selected disabled>Выбрать участника</option></select></label><label>Код участника<input type="password" maxlength="100" required autocomplete="off"></label><p>После перезагрузки код сменится. Для второй роли открой эту ссылку в соседней вкладке того же браузера. Это учебная имитация входа.</p><button class="primary" type="submit">Войти</button><p role="alert"></p><a href="./">Вернуться в демо</a></form></main>'
   const form=shell.querySelector('form');showTrainingCodes(form)
   return new Promise(resolve=>form.addEventListener('submit',async ev=>{
    ev.preventDefault();const input=form.querySelector('input'),btn=form.querySelector('button')
    btn.disabled=true
    try{const user=await callCore('start',{code:input.value.trim()});input.value='';resolve(user)}
    catch(err){form.querySelector('[role=alert]').textContent=err.message;btn.disabled=false}
   }))})
  headers={'X-Happy-Session':x.key}
  const name='porta.v1.web.'+new URL('./',import.meta.url).pathname+'.'+x.workspace+'.'+x.mode+'.'+x.actor.id+'.'
  const pilot=x.mode==='pilot'
  if(pilot)sessionStorage.setItem('porta-pilot-token',x.key)
  const storage=scope(name,pilot?sessionStorage:localStorage)
  storage.setItem('test','1');storage.removeItem('test')
  async function switchTo(id,screen='chat'){
    if(pilot||!x.people.some(p=>p.id===id))throw Error('Профиль не найден')
    await callCore('stop');sessionStorage.setItem('porta-actor-'+mode,id);location.replace(location.pathname+location.search+(screen==='admin'?'#admin':'#chat'));location.reload()
  }
  const lock=()=>{headers={};if(pilot){storage.clear();sessionStorage.removeItem("porta-pilot-token")}location.reload()}
  const logout=async()=>{try{await callCore('stop')}finally{if(pilot)storage.clear();sessionStorage.removeItem('porta-pilot-token');sessionStorage.removeItem('porta-actor-'+mode);headers={};location.replace(location.pathname+location.search+'#workspace');location.reload()}}
  setTimeout(lock,Math.max(1,x.until-Date.now()))
  const {key,account,...portal}=x
  return {headers,account,storage,lock,logout,portal:{...portal,switchTo,stats:null,storage}}
 }catch(e){
  shell.innerHTML='<section class="pn-failed"><h1>Порта</h1><p>Не удалось открыть хранилище. Проверьте запуск сервера и доступ к локальным данным браузера.</p><a href="./">Повторить</a></section>'
  throw e
 }
}
