const form=document.querySelector('#controls')
const items=[...document.querySelectorAll('article')]
const headings=[...document.querySelectorAll('#rows h2')]
const normalize=value=>value.trim().toLowerCase().replaceAll('ё','е')
const corpus=items.map(x=>normalize(x.textContent))
function filter(){
 const q=normalize(form.querySelector('#search').value),status=form.querySelector('#status').value,group=form.querySelector('#group').value
 let count=0
 const visible=new Set()
 items.forEach((item,i)=>{
  const meta=item.dataset
  const match=/^\d+$/.test(q)?i+1===Number(q):corpus[i].includes(q)
  item.hidden=!match||!!group&&meta.group!==group||!!status&&(status==='updated'?meta.updated!=='1':meta.status!==status)
  if(!item.hidden){visible.add(Number(meta.group));count++}
 })
 headings.forEach((h,i)=>h.hidden=!visible.has(i))
 form.querySelector('output').textContent=count?'Показано '+count+' из '+items.length:'Нет совпадений. Сбросьте фильтры.'
}
form.addEventListener('input',filter)
form.addEventListener('reset',event=>{
 event.preventDefault()
 for(const field of form.querySelectorAll('input,select'))field.value=''
 filter()
})
form.addEventListener('submit',event=>event.preventDefault())
form.hidden=false
filter()
