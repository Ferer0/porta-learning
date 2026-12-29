// Частная практика. В журнале только тип затруднения, исход попытки и время.
import {e,btn} from './views.mjs'
import {button as b,link,line,form} from './panels.mjs'
import {personal} from './growth.mjs'
import {riskReason} from './privacy.mjs'

export const subjects={
 count:['Сверка расчётов','Перепишите оба числа вместе с единицами.','Повторите расчёт, не глядя на ответ ИИ.','Проверьте результат обратным действием.','В документе 10 пар, принято 7 пар. Недостаёт 3 пары, потому что 7 + 3 = 10.'],
 trend:['Рост или снижение','Выпишите значение до изменения и после него.','Вычтите начальное значение из конечного и определите направление по знаку.','Для процента разделите разницу на начальное значение и умножьте на 100. Если в начале ноль, укажите разницу в единицах.','Заказов стало 80 вместо 100. Разница −20. Снижение составило 20%, хотя в ответе ИИ написано «рост».'],
 deadline:['Проверка срока','Найдите дату, время и часовой пояс в задании.','Сопоставьте фактическую отправку с тем же часовым поясом.','Отдельно проверьте, не изменилась ли дата, и посчитайте запас или опоздание.','Сдать до 15:10, отправлено в 15:25 в тот же день по Москве. Опоздание — 15 минут.'],
 facts:['Проверка обещаний','Выделите условие и исключения из источника.','Сопоставьте каждое обещание с подтверждением.','Уберите выдуманный срок и сохраните ограничения.','«До 15% на вторую пару» нельзя заменить на «15% на всё».'],
 brief:['Полнота задания','Найдите измеримый результат и получателя.','Выпишите формат, объём и ограничения.','Что не названо, уточните у автора до начала работы.','Если просят три таблицы CSV, один PDF не соответствует ни объёму, ни формату.'],
 source:['Поиск подтверждения','Найдите строку исходного документа.','Сопоставьте идентификатор и значение, не подменяйте соседней строкой.','Сохраните ссылку на строку для повторной проверки.','Для кода М-12 берите остаток из строки М-12, даже если описание у соседнего товара такое же.']
}
const valid=id=>typeof id==='string'&&Object.hasOwn(subjects,id)
const outcomes=['conflict','missing','miss','help','solo']
export function reviewFocus(r){
 const conflicts=r?.checks?.filter(x=>x.state==='conflict')||[]
 if(conflicts.some(x=>x.key==='deadline'))return ['deadline','conflict']
 if(conflicts.some(x=>/^(comparison|conclusion):/.test(x.key)))return ['trend','conflict']
 if(conflicts.some(x=>x.key?.startsWith('field:')))return ['source','conflict']
 if(r?.checks?.some(x=>x.state==='conflict')||r?.items?.some(x=>x.verification==='conflict'))return ['count','conflict']
 if(r?.items?.some(x=>x.status==='missing'))return ['brief','missing']
 if(r?.checks?.length)return ['count',null]
 return [r?.items?.some(x=>x.status==='check')?'source':'facts',null]
}
export function activity(raw){
 return Array.isArray(raw)?raw.filter(x=>valid(x?.id)&&outcomes.includes(x.result)&&Number.isSafeInteger(x.at)&&x.at>0)
  .slice(-120).map(({id,at,result})=>({id,at,result})):[]
}
export function recommendations(rows,progress,now=Date.now()){
 const recent=activity(rows).filter(x=>x.at<=now&&now-x.at<=30*86400000)
 const list=Object.keys(subjects).map(id=>{
  const selected=recent.filter(x=>x.id===id)
  const solo=selected.findLastIndex(x=>x.result==='solo'),open=selected.slice(solo+1)
  const due=solo>=0&&now-selected[solo].at>=7*86400000
  const existing=progress?.[id==='brief'?'brief':id==='count'?'verify':id==='facts'?'role':'']
  const practice=solo<0&&(existing?.wrong||existing?.helped)
  const reason=open.length?('Замечаний за период без самостоятельного повтора — '+open.length+'. '+({missing:'Не найдено условие ТЗ',conflict:'Расхождение при проверке работы',miss:'Ошибка в упражнении',help:'Использована подсказка'}[open.at(-1).result])):
   due?'Прошла неделя после самостоятельного решения':practice?'В тренажёре была ошибка или подсказка':solo>=0?'Есть самостоятельное решение':'Пока нет самостоятельной попытки'
  return {id,reason,count:open.length,due,score:open.length?10+open.length:due?8:practice?6:solo>=0?0:1,solo:solo>=0}
 })
 return list.sort((a,b)=>b.score-a.score)
}
// Только текущий разговор. Не сохраняем формулировки и не сравниваем людей.
export function repeatedTopic(messages){
 if(!Array.isArray(messages)||messages.at(-1)?.role!=='assistant')return ''
 const topics=[['trend',/процент|направлени[ея] изменени|темп роста|прирост/],['deadline',/срок сдачи|опоздани|часов[оаы]. пояс/],['brief',/техническ[а-я]* задан|(?:^|\s)тз(?:$|[\s?.,])|критери|требован/],
  ['source',/источник|строк[уаеи]|артикул|подтвержден|доказательств/],
  ['count',/сверить|расч[её]т|посчита|итог|количеств|пересчит/],
  ['facts',/скидк|обещан|достоверн|выдум|ограничени|проверить факт/]]
 const recent=messages.slice(-16)
 const identify=(m,i)=>{
  if(m?.role!=='user'||m.brief||m.media||recent[i+1]?.role!=='assistant'||recent[i+1].privateSource||recent[i+1].brief)return ''
  return topics.find(([,re])=>re.test(String(m.text||'').toLowerCase()))?.[0]||''
 }
 const last=identify(recent.at(-2),recent.length-2)
 return last&&recent.slice(0,-2).some((m,i)=>identify(m,i)===last)?last:''
}
const units=[['пара','пары','пар'],['штука','штуки','штук'],['коробка','коробки','коробок'],['упаковка','упаковки','упаковок']]
const unitFor=(n,forms)=>forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2]
const formats=['CSV','XLSX','PDF','TXT']
export function challenge(id,n){
 const a=18+(n*5)%17,b=3+n%9,u=unitFor(a,units[n%4]),file=formats[n%4]
 if(id==='trend'){
  const base=(n%4+2)*100,pct=5*(n%6+1),up=n%2===0,to=base+(up?1:-1)*base*pct/100
  return ['Заказы за апрель — '+base+', за май — '+to+'. ИИ написал «без изменений». Сравните май с апрелем.',
   'Направление — рост или снижение?','На сколько процентов? Введите число без знака.',up?'рост':'снижение',String(pct),
   'Из числа заказов за май вычтите число за апрель. Разделите модуль разницы на апрель и умножьте на 100.']
 }
 if(id==='deadline'){
  const late=n%2===0,at=60*(9+n%8)+15,minutes=5*(1+n%6)
  const clock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
  return ['Сдать отчёт сегодня до '+clock(at)+'. Отправлено сегодня в '+clock(at+(late?minutes:-minutes))+'. Оба времени московские.',
   'Запас или опоздание?','Сколько минут составила разница?',late?'опоздание':'запас',String(minutes),
   'Переведите оба времени в минуты от начала дня. Сравните их и укажите разницу без знака.']
 }
 if(id==='count')return ['В накладной '+a+' '+u+'. При подсчёте на '+b+(n%2?' меньше':' больше')+'. ИИ написал «совпадает».','Сколько фактически приняли?','Единица из накладной',String(n%2?a-b:a+b),u,(n%2?'Вычтите расхождение из количества по документу.':'Прибавьте излишек к количеству по документу.')+' Скопируйте единицу из накладной.']
 if(id==='brief')return ['К пятнице нужно передать комплект в формате '+file+'. Количество файлов — '+b+'. В черновике один файл другого формата.','Сколько файлов нужно передать?','Какой формат указан в ТЗ?',String(b),file,'Возьмите формат и количество из задания. Не опирайтесь на черновик.']
 if(id==='facts')return ['В подборке '+b+' '+unitFor(b,['товар','товара','товаров'])+'. Скидка на них — до '+a+'%. ИИ пообещал фиксированную скидку на весь каталог.','Как точно указать размер скидки вместе с ограничением?','Сколько товаров участвует?','до '+a+'%',String(b),'Укажите границу скидки с предлогом и знаком процента. Охват возьмите из источника.']
 return ['Выгрузка склада. Строка A'+a+' — '+b+' шт. Строка B'+b+' — '+a+' шт. Проверьте остаток по '+(n%2?'второй':'первой')+' строке.','Код нужной строки','Остаток числом',n%2?'B'+b:'A'+a,String(n%2?a:b),'Сначала найдите код строки, только затем перепишите значение справа от него.']
}
const normalize=x=>String(x??'').trim().toLowerCase().replaceAll('ё','е').replace(/([а-я])\s+(?=\d)/g,'$1').replace(/\s+%$/,'%').replace(/^([ав])(?=\d)/,v=>v==='а'?'a':'b')
export function mistakes(task,inputs){
 return [0,1].filter(i=>{
  const got=normalize(inputs[i]),expected=normalize(task[i+3])
  const forms=i===1&&units.find(row=>row.includes(expected))
  return forms?!forms.includes(got):got!==expected
 })
}
export function installPlan({s,storage,notice,modal,render,memos}){
 const owner=()=>JSON.stringify([s.account?.id||'demo',s.thread.dept,s.thread.role])
 const key=()=>'hm:practice:v1:'+owner()
 const cache=new Map(),sessions=new Map(),dismissed=new WeakMap()
 let session
 function prompt(){
  const t=s.thread
  if(s.busy||t.branch||t.study||t.context?.awaitingLesson||s.prefs.practice===false||s.prefs.suggestions===false)return ''
  const id=repeatedTopic(t.messages)
  if(!id||dismissed.get(t)?.has(id))return ''
  return `<aside class="hm hm-next"><small>Похожие вопросы в этом диалоге · по ключевым словам</small><b>${e(subjects[id][0])}</b>${line(b('explain','Разобрать пример',id,true),b('drill','Попробовать самому',id),b('dismiss-lesson','Скрыть в этом чате',id))}</aside>`
 }
 const read=()=>{
  if(cache.has(key()))return cache.get(key())
  try{if(s.prefs.history)return activity(JSON.parse((storage||localStorage).getItem(key())))}catch{}
  return []
 }
 function record(id,result){
  const next=activity([...read(),{id,result,at:Date.now()}])
  cache.set(key(),next)
  if(s.prefs.history)try{(storage||localStorage).setItem(key(),JSON.stringify(next));cache.delete(key())}
  catch{notice('Прогресс доступен только в этой вкладке.')}
 }
 function erase(){
  cache.clear();sessions.clear();session=null
  try{
   const store=storage||localStorage
   for(const k of typeof store.keys==='function'?[...store.keys()]:Object.keys(store))if(k.startsWith('hm:practice:v1:'))store.removeItem(k)
   store.removeItem(key())
  }catch{notice('Не удалось очистить журнал повторов. Проверьте доступ к хранилищу.')}
 }
 function review(r){
  const [id,result]=reviewFocus(r)
  if(result)record(id,result)
 }
 const plan=()=>recommendations(read(),personal(s))
 function totals(){
  const rows=read().filter(x=>Date.now()-x.at<=30*86400000&&x.at<=Date.now())
  const solo=rows.filter(x=>x.result==='solo').length,tries=rows.filter(x=>['miss','help','solo'].includes(x.result)).length
  return {solo,tries}
 }
 function panel(compact=false){
  const list=plan(),first=list[0],{solo,tries}=totals()
  const item=x=>`<div class="hm-plan-item"><div><b>${e(subjects[x.id][0])}</b><small>${e(x.reason)}</small></div>${line(b('drill','Решить задачу',x.id,x===first),b('explain','Мини-урок',x.id))}</div>`
  return `<section class="hm-card learn-plan"><small>Мой план · 30 дней · ${s.prefs.history?'этот профиль':'только эта вкладка'}</small><h3>${first.count>=2?'Повторяется затруднение':first.due?'Пора повторить':'Что потренировать'}</h3>
   ${tries?`<p>Самостоятельно с первой попытки — ${solo} из ${tries}.</p>`:''}${item(first)}<details><summary>Другие навыки и результаты</summary>${list.slice(1).map(item).join('')}
   <small>Приоритет учитывает замечания к ТЗ, попытки с ошибкой, подсказки и повтор через неделю. На старте предложен учебный пример. История содержит до 120 отметок без текстов работ.</small></details>${compact?'':line(link('work','Проверить свою работу'),link('proof','Проверка навыков ИИ'))}</section>`
 }
 function next(d){
  const [id,flag]=reviewFocus(d.report)
  const repeat=plan().find(x=>x.id===id)?.count>=2
  return `<div class="hm hm-next"><small>Следующий шаг · ${e(subjects[id][0])}</small>
  <b>${flag?'Сначала разберите замечания':'Сверьте ответ с источником'}, затем решите похожую задачу</b>
  ${repeat?'<p>Это затруднение повторяется. Можно разобрать один пример за три шага.</p>':''}
  ${line(b('drill','Решить на новых данных',id,!repeat),b('explain','Мини-урок',id,repeat),b('takeaway','Записать свой способ',id))}
  <small>Повтор проверяет один навык и не означает приёмку всей работы.</small></div>`
 }
 function exercise(){
  const {id,n,hint,failed}=session,task=challenge(id,n)
  modal(subjects[id][0],`<div class="hm"><small>Самостоятельный повтор · учебные данные</small><p>${e(task[0])}</p>`+
   form('solve',task.slice(1,3).map((label,i)=>`<label>${e(label)}<input name="answer${i}" maxlength="45" required autocomplete="off"></label>`).join('')+
   `<div id="practice-hint" ${hint?'':'hidden'}><p>${e(task[5])}</p></div>${hint?'':b('hint','Показать подсказку',id)}<small>${failed||hint?'Попытка с разбором. Для самостоятельного решения откройте следующий пример.':'Подсказка и повтор после ошибки не засчитываются как решение с первой попытки.'}</small>`,'Проверить ответ',id)+'</div>')
 }
 function act(action,id){
  if(!valid(id))return
  const [title,one,two,three,example]=subjects[id]
  if(action==='dismiss-lesson'){
   const hidden=dismissed.get(s.thread)||new Set()
   dismissed.set(s.thread,hidden.add(id))
   document.querySelector('#transcript .hm-next')?.remove()
   return
  }
  if(action==='explain')return modal(title,`<div class="hm"><small>Мини-урок · три шага</small><ol><li>${one}</li><li>${two}</li><li>${three}</li></ol><p><b>Пример</b> ${example}</p>${line(b('drill','Попробовать самому',id,true),btn('close','Вернуться'))}</div>`)
  if(action==='takeaway')return memos.fromClip([one,two,three].join('\n'),true)
  if(action==='hint'){
   if(!session||session.scope!==owner()||session.id!==id)return
   if(!session.failed&&!session.hint)record(id,'help')
   session.hint=true
   document.getElementById('practice-hint').hidden=false
   document.querySelector('[data-act="hub-hint"]').disabled=true
   document.querySelector('#practice-hint').insertAdjacentHTML('beforeend','<small>Подсказка открыта. Это тренировочная попытка.</small>')
   return
  }
  if(action==='drill'){
   const sid=key()+':'+id,prev=sessions.get(sid)
   if(!prev||prev.passed)session={id,n:prev?prev.n+1:read().filter(x=>x.id===id).length*2+Math.floor(Date.now()/86400000),scope:owner()}
   else session=prev
   sessions.set(sid,session)
   return exercise()
  }
 }
 function submit(f,d){
  if(!session||session.passed||session.id!==f.dataset.id||session.scope!==owner())throw Error('Откройте задачу заново в текущем профиле.')
  const {id,n}=session,task=challenge(id,n),inputs=[d.answer0,d.answer1]
  if(inputs.some(x=>!x?.trim()||riskReason(x)))throw Error('Заполните оба поля по учебному примеру.')
  const errors=mistakes(task,inputs)
  if(errors.length){
   if(!session.failed&&!session.hint)record(id,'miss')
   session.failed=true
   f.elements['answer'+errors[0]].focus()
   throw Error('Перепроверьте '+(errors.length===2?'оба поля':errors[0]?'второе поле':'первое поле')+'. Исправьте ответ по исходным данным. Эта попытка останется тренировочной.')
  }
  session.passed=true
  const solo=!session.failed&&!session.hint
  if(solo)record(id,'solo')
  render()
  modal(solo?'Решено самостоятельно':'Ответ исправлен с разбором',`<div class="hm"><p>Верные ответы · ${e(task[3])} и «${e(task[4])}».</p><p>${e(task[5])}</p>
   <small>${solo?'Упражнение решено без подсказки с первой попытки. В плане появится повтор через неделю.':'Попробуйте изменённые условия без подсказки.'}</small>
   ${line(b('drill','Следующий пример',id,true),b('takeaway','Оформить памятку',id),link('skills','Мой план'))}</div>`)
 }
 return {act,submit,review,erase,panel,next,prompt,totals}
}
