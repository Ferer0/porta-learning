import { riskReason } from './privacy.mjs'

// Черновики живут в памяти вкладки. Не записываем их в историю и на сервер.
export function draftBook(){
  const rows=new Map(),bound=new WeakMap()
  function capture(field){
    const id=field&&bound.get(field)
    if(!id)return
    rows.delete(id)
    if(field.value&&!riskReason(field.value)&&field.value.length<=8000){
      rows.set(id,{text:field.value,start:field.selectionStart,end:field.selectionEnd,scroll:field.scrollTop})
      while(rows.size>32)rows.delete(rows.keys().next().value)
    }
  }
  function bind(field,id){
    if(!field)return
    bound.set(field,id)
    const row=rows.get(id)
    if(!row)return
    field.value=row.text
    field.setSelectionRange(row.start,row.end)
    field.scrollTop=row.scroll
    field.dispatchEvent(new Event('input',{bubbles:true}))
  }
  function sent(field,id,text){
    // Быстрые команды и подсказки не должны затирать другой незавершённый вопрос.
    if(bound.get(field)===id&&field.value.trim()===text.trim())field.value=''
    if(rows.get(id)?.text.trim()===text.trim())rows.delete(id)
  }
  return {capture,bind,sent,forget:id=>id?rows.delete(id):rows.clear()}
}
