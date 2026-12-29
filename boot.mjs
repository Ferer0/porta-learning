const loading=document.getElementById('portal-loading')
try{
 const {connect}=await import('./browser.mjs')
 await connect()
 await import('./app.mjs')
 loading.remove()
}catch(err){
 if(!loading.isConnected)document.body.append(loading)
 console.error('Ошибка запуска Порты',err)
 loading.querySelector('p').textContent='Не удалось запустить локальную базу. Проверьте интернет и разрешите хранение данных для сайта в браузере.'
 const again=loading.querySelector('button')
 again.hidden=false;again.onclick=()=>location.reload()
}
