import {localFetch as fetch} from './browser.mjs'
// На общем компьютере закрытый сеанс открывается до чтения личных данных.
const handle='happy-pilot:session'
const prefix='happy-pilot:private:'
export function tabStorage(store){
  return {
    getItem:key=>store.getItem(prefix+key),
    setItem:(key,value)=>store.setItem(prefix+key,value),
    removeItem:key=>store.removeItem(prefix+key),
    keys(){
      return Array.from({length:store.length},(_,i)=>store.key(i)).filter(k=>k?.startsWith(prefix)).map(k=>k.slice(prefix.length))
    },
    clear(){
      for(let n=store.length-1;n>=0;n--){
        const key=store.key(n)
        if(key?.startsWith(prefix))store.removeItem(key)
      }
    }
  }
}

export async function beginSession(shell,serverMode){
  if(!serverMode||!document.querySelector('meta[name=happy-pilot]'))return {}
  let vault,token
  try{vault=tabStorage(sessionStorage);token=sessionStorage.getItem(handle)}
  catch{shell.textContent='Для входа нужен доступ к хранилищу текущей вкладки.';throw Error('SESSION_STORAGE')}
  const ask=async (route,data={})=>{
    const response=await fetch('./api/v1/'+route,{method:'POST',headers:{'Content-Type':'application/json',
      ...(token?{'X-Happy-Session':token}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(6000)})
    if(!response.ok)throw Error('LOGIN_FAILED')
    return response.status===202?{}:response.json()
  }
  let info
  if(token)try{info=await ask('identity')}catch{}
  if(!info){
    vault.clear()
    sessionStorage.removeItem(handle)
    token=''
    shell.innerHTML=`<main class="pilot-entry"><form autocomplete="off">
      <img src="./brand.svg" alt="" width="42" height="42"><p>Хеппи Наследство · Рабочий сеанс</p>
      <h1>Вход в команду</h1><label>Личный код доступа<input type="password" maxlength="100" required autocomplete="off"></label>
      <p>Код выдаёт администратор пилота. Введите его только в этом окне.</p>
      <button type="submit" class="primary">Открыть портал</button><p role="alert"></p></form></main>`
    const form=shell.querySelector('form')
    form.querySelector('input').focus()
    info=await new Promise(resolve=>form.addEventListener('submit',async ev=>{
      ev.preventDefault()
      const input=form.querySelector('input'),button=form.querySelector('button')
      if(button.disabled)return
      button.disabled=true
      try{
        const reply=await ask('login',{token:input.value.trim()})
        token=reply.key
        sessionStorage.setItem(handle,token)
        resolve(reply)
      }catch{form.querySelector('[role=alert]').textContent='Вход не выполнен. Проверьте код и подключение к порталу.'}
      finally{input.value='';button.disabled=false}
    }))
  }
  const lock=()=>{
    vault.clear()
    sessionStorage.removeItem(handle)
    location.reload()
  }
  const logout=async()=>{try{await ask('logout')}finally{lock()}}
  setTimeout(lock,Math.max(1,info.until-Date.now()))
  window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()})
  return {account:info.account,storage:vault,headers:{'X-Happy-Session':token},lock,logout}
}
