const loading=document.getElementById('portal-loading')
const retryKey='porta:startup:'+location.pathname
try{
 const {connect}=await import('./browser.mjs')
 await connect()
 await import('./app.mjs')
 loading.remove()
 try{sessionStorage.removeItem(retryKey)}catch{}
}catch(err){
 const network=/failed to fetch|dynamically imported module|importing a module script|loading module|получить SQLite/i.test(err?.message||'')
 let retry=false
 if(network&&loading.isConnected&&navigator.onLine!==false){
  try{
   if(!sessionStorage.getItem(retryKey)){
    sessionStorage.setItem(retryKey,'1')
    retry=true
   }
  }catch{}
 }
 if(!loading.isConnected)document.body.append(loading)
 const status=loading.querySelector('p')
 if(retry){
  status.textContent='Не все файлы загрузились. Повторяем запуск…'
  setTimeout(()=>location.reload(),1200)
 }else{
  console.error('Ошибка запуска Порты',err)
  status.textContent=network?'Не удалось загрузить файлы Порты. Проверьте интернет и повторите запуск.':'Не удалось запустить локальную базу. Проверьте, разрешено ли хранение данных в браузере.'
  const again=loading.querySelector('button')
  again.hidden=false;again.onclick=()=>location.reload()
 }
}
