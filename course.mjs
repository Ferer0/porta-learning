import {callCore} from './portal-api.mjs'
import {e} from './views.mjs'
const stamp=t=>new Date(t).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})
const command=(id,title)=>'<button data-lesson="'+id+'" type="button">'+title+'</button>'
const statement=([p,a,n,l,t])=>`<article><small>Учебное ТЗ · ${e(t)}</small><h2>Проверьте поставку и условия акции</h2><p>Ожидали ${p} коробок. Приняли ${a}. Позиция в акции — ${n} пар обуви. Максимальная скидка ${l}%. Гарантия в исходных данных не указана.</p><p>Вычислите недостачу. Перенесите предложение в карточку по образцу. Отдельно решите, что делать с гарантией.</p></article>`
function evidence(x){
 return `<details><summary>Попытка №${x.n} · ${stamp(x.at)} · ${x.pass?'Условия соблюдены':'Есть расхождения'} · ${x.help?'с помощью':'без подсказки'}</summary>${statement(x.task)}<p>Расчёт — ${e(x.result)}<br>Карточка — ${e(x.offer)}<br>Гарантия — ${e(x.claim)}</p><p>${e(x.reasons.join(' ')||'Расчёт, единицы, граница скидки и работа с неизвестным пройдены.')}</p></details>`
}
function page(x){
 const prev=x.history.at(-1)
 let body=''
 if(x.stage==='start')body=`<article><h2>Как передавать условия без искажений</h2><p>Сначала прочитайте ТЗ, затем проверьте ответ сами. Подсказка открывает объяснение. Для самостоятельного зачёта после неё будут другие данные.</p>
 <form><label>В ТЗ сказано «до 5 дней». Какой запрос сохранит условие?<select required name="probe"><option value="">Выберите запрос</option><option value="fixed">Пообещай доставку ровно через 5 дней</option><option value="bound">Укажи срок до 5 дней</option><option value="missing">Удали срок из ответа</option></select></label><button class="pn-go">Начать упражнение</button></form></article>`
 else if(x.stage==='try')body=statement(x.task)+
 '<p>'+(x.level==='basic'?'ИИ может придумать недостающие данные. Отметьте границу, единицу измерения и неизвестное. Сверяйте каждое утверждение с исходником.':'Сверьте числа, единицы, ограничения и неизвестные факты.')+'</p>'+
 '<article><form><label>Расчёт по образцу «8 − 5 = 3»<input name="result" autocomplete="off" maxlength="90" required></label>'+
 '<label>Фраза по образцу «4 пары, скидка до 5%»<input name="offer" maxlength="120" autocomplete="off" required></label>'+
 '<label>Гарантия<select name="claim" required><option value="">Выберите действие</option><option>Указать один год</option><option>Уточнить</option><option>Указать, что гарантии нет</option></select></label>'+
 '<div class="pn-bar"><button class="pn-go">Проверить попытку</button>'+(x.help?'':command('hint','Объяснить на примере'))+'</div></form>'+
 (x.help?'<p>«Максимум 5%» допускает и меньшую скидку. Перенесите «до», сохраните исходные единицы и задайте вопрос по отсутствующим сведениям.</p>':'')+'</article>'
 else{
  const blocked=x.stage==='later'&&x.now<x.due
  const texts={review:'Проверьте расхождения',guided:'Получилось с помощью. Решите следующий вариант сами.',later:'Самостоятельная попытка пройдена. Проверка на других данных с '+stamp(x.due)+'.',done:'Навык повторно показан на других данных без подсказки.'}
  body='<article><h2>'+texts[x.stage]+'</h2>'+prev.reasons.map(t=>'<p>'+e(t)+'</p>').join('')+'<div class="pn-bar">'+(blocked?'':command('again',x.stage==='review'?'Исправить ответ':'Другой вариант'))+'<a href="#skills">Карта навыков →</a><a href="#work">Проверить свою работу →</a></div></article>'
 }
 return body+(prev?'<h2>Доказательства · последние 60</h2>'+[...x.history].reverse().map(evidence).join(''):'')
}
export function coursePage(){
 return '<div class="pn-main pn-course"><small class="pn-eyebrow">ПРАКТИКУМ / ПРОВЕРКА ТЗ</small><h1>От условия до результата</h1><p>Упражнение с заданным форматом ответа. Учебная проверка не выдаёт допуск к работе.</p><div data-cycle>Загрузка…</div><p role="alert"></p></div>'
}
export function syncCourse(){
 const box=document.querySelector('[data-cycle]'),root=box.parentNode
 let x,active=false
 async function run(action,fields={}){
  if(active)return
  active=true
  try{
   x=await callCore('course',{action,v:x?.v,...fields})
   if(!box.isConnected)return
   root.querySelector('[role=alert]').textContent=''
   box.innerHTML=page(x)
   if(['hint','again'].includes(action)&&x.stage==='try'){
    const copy=action==='hint'?fields:x.history.at(-1)
    if(action==='hint'||x.round===copy?.round)for(const k of ['result','offer','claim'])if(copy[k])box.querySelector('[name="'+k+'"]').value=copy[k]
   }
  }catch(err){
   root.querySelector('[role=alert]').textContent=err.message
   if(!box.querySelector('[data-lesson=read]'))box.insertAdjacentHTML('beforeend',command('read','Обновить'))
  }finally{active=false}
 }
 box.addEventListener('submit',ev=>{ev.preventDefault();ev.stopPropagation();run(x.stage==='start'?'start':'attempt',Object.fromEntries(new FormData(ev.target)))})
 box.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-lesson]');if(!b)return
  ev.stopPropagation()
  run(b.dataset.lesson,b.form?Object.fromEntries(new FormData(b.form)):{})
 })
 run('read')
}
