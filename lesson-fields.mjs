import { exerciseRows, sumHint } from './lesson-engine.mjs'
import { plain } from './learn-data.mjs'

// Город передаём как есть. Не подменяем его фиксированным смещением при смене сезона.
const zones=[
  'Москва','Екатеринбург','Калининград','Самара','Омск','Новосибирск','Красноярск',
  'Иркутск','Якутск','Владивосток','Магадан','Камчатка','Астана','Алматы','Минск','Тель-Авив',
  ...Array.from({length:27},(_,index)=>{
    const h=index-12
    return h===0?'UTC':'UTC'+(h>0?'+':'-')+String(Math.abs(h)).padStart(2,'0')+':00'
  })
]
const zoneOptions=zones.map(zone=>'<option>'+zone+'</option>').join('')
const amountInput=(key,name,label)=>'<label for="'+key+'">'+label+
  '<input type="text" inputmode="decimal" maxlength="14" id="'+key+'" name="'+name+'"></label>'

export function lessonFields(row){
  const {lesson}=row
  if(lesson.id!=='pivot'&&lesson.id!=='scheduled')return ''
  const pivot=lesson.id==='pivot'
  const fields=pivot?
    amountInput('ln-subtotal','lnSubtotal','Сумма по категории «'+exerciseRows(lesson)[0].category+'»')+
    amountInput('ln-total','lnTotal','Общий итог'):
    '<label for="ln-time">Время запуска<input id="ln-time" name="lnTime" type="time"></label>'+
    '<label for="ln-zone">Часовой пояс<select id="ln-zone" name="lnZone"><option value="">Выберите пояс</option>'+zoneOptions+'</select></label>'
  const hint=pivot?'Посчитайте обе суммы самостоятельно. После сверки с исходными строками опишите в ответе свой способ проверки.':
    'В ответе укажите день недели, поручение и способ проверки. Если нужного пояса нет в списке, напишите его там же.'
  return '<details class="ln-fields"><summary>'+(pivot?'Ввести суммы по отдельности':'Выбрать время и часовой пояс')+
    '</summary><p>'+hint+'</p><div class="ln-field-pair">'+fields+'</div>'+
    '<button type="button" class="button" data-act="ln-fill" aria-controls="ln-result">'+
    (pivot?'Сверить и перенести суммы':'Добавить время в ответ')+'</button></details>'
}

function amount(value,label){
  if(!/^\d{1,11}(?:[.,]\d{1,2})?$/u.test(value))throw Error('Введите число в поле «'+label+'».')
  return Number(value.replace(',','.'))
}
export function fillPractice(row,form){
  const read=name=>form.elements[name]?.value?.trim()||''
  const {lesson}=row
  let rest=(form.elements.practice?.value??row.practice??'').trim()
  let header
  if(lesson.id==='pivot'){
    const rows=exerciseRows(lesson)
    const category=rows[0].category
    const first=amount(read('lnSubtotal'),'Сумма по категории')
    const total=amount(read('lnTotal'),'Общий итог')
    const hint=sumHint(rows,first,total)
    if(hint)throw Error(hint)
    header=category+' — '+first+'. Общий итог — '+total+'.'
    if(rest.startsWith(category+' — '))rest=rest.replace(/^\p{L}+ — \d+\. Общий итог — \d+\.\s*/u,'')
  }else if(lesson.id==='scheduled'){
    const time=read('lnTime'),zone=read('lnZone')
    if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/u.test(time))throw Error('Выберите время запуска от 00:00 до 23:59.')
    if(!zones.includes(zone))throw Error('Выберите часовой пояс или впишите время и пояс в ответ самостоятельно.')
    header='Время запуска — '+time+' ('+zone+').'
    rest=rest.replace(/^Время запуска — \d\d:\d\d \([\p{L}\d+:-]+\)\.\s*/u,'')
  }else throw Error('Для этого задания напишите решение своими словами.')
  const answer=rest?header+'\n'+rest:header
  if(answer.length>1000)throw Error('Сократите текст на '+(answer.length-1000)+' зн., чтобы добавить данные в ответ.')
  try{return plain(answer,1000)}catch{throw Error('Уберите из ответа ссылки, разметку и личные данные.')}
}
