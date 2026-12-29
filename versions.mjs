import { verifiedBytes,saveBytes } from './version-files.mjs'
import { e } from './views.mjs'

let catalog
async function loadEditions(){
  if(catalog)return catalog
  const body=document.getElementById('edition-files')
  if(body)catalog=JSON.parse(body.textContent)
  else{
    const response=await fetch('./editions.txt',{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000)})
    if(!response.ok)throw Error('MISSING_ARCHIVE')
    catalog=await response.json()
  }
  return catalog
}
export async function versions(modal){
  modal('История версий','<div id="edition-panel" class="editions" role="status">Загружаем список выпусков…</div>')
  const panel=document.getElementById('edition-panel')
  try{
    const store=await loadEditions()
    if(!panel.isConnected)return
    panel.removeAttribute('role')
    const rows=[...store.editions].reverse()
    panel.innerHTML=`<p>Скачайте отдельный выпуск и откройте его в браузере. Текущие занятия останутся в этом окне.</p>
      <label>Автономный выпуск<select id="edition-choice">${rows.map((r,j)=>`<option value="${j}">${e(r.tag)} · ${e(r.hint)}</option>`).join('')}</select></label>
      <div class="edition-copy"><h3></h3><div class="row"><button id="edition-save" class="primary" type="button">Скачать HTML</button><small></small></div>
        <p role="status" id="edition-result"></p></div>
      <p class="muted">Старые версии содержат прежние ограничения. Используйте вымышленные данные. Открывайте копию отдельно от рабочего файла.</p>
      <h3>Архив исходников</h3>
      <p>В полной поставке для Windows откройте <b>archive → Happy-Mentor-History.html</b>. Там можно сравнить изменения, увидеть удалённые строки и скачать файлы каждого снимка. Архив исходников хранится отдельно от сервера.</p>`
    const select=panel.querySelector('select'),save=panel.querySelector('button'),result=panel.querySelector('#edition-result')
    function show(){
      const r=rows[Number(select.value)]
      panel.querySelector('h3').textContent=r.hint
      panel.querySelector('small').textContent=`${r.tag} · ${(store.index[r.hash][0]/1048576).toFixed(2).replace('.',',')} МБ`
      result.textContent=''
    }
    show();select.onchange=show
    save.onclick=async()=>{
      const row=rows[Number(select.value)]
      select.disabled=save.disabled=true
      result.textContent='Проверяем файл…'
      try{
        const data=await verifiedBytes(store,row.hash)
        if(!panel.isConnected||!panel.closest('dialog[open]'))return
        saveBytes(row.file,data,'text/html;charset=utf-8')
        result.textContent='Проверка пройдена. Файл отправлен в загрузки браузера.'
      }catch{result.textContent='Не удалось проверить файл. Откройте полную поставку в современном браузере.'}
      finally{select.disabled=save.disabled=false}
    }
    select.focus()
  }catch{panel.textContent='Не удалось загрузить выпуски. Откройте архив из папки archive в полной поставке.'}
}
