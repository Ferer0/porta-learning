// Изолированный учебный журнал. Модель и цены условны. Нет доступа к API,
// учётным данным, рабочему контексту, тарифам и лимитам сервера.
import { e, btn } from './views.mjs'
import { select } from './panels.mjs'
const sources={chat:'Личная квота',api:'API'}
const models={astra:'Астра · пример',luna:'Луна · пример'}
const modes={fast:'Короткий ответ',deep:'Подробный разбор'}
const periods={week:'Неделя',month:'Месяц'}
const reasons={ok:'Обычный вызов',limit:'Основной лимит исчерпан',timeout:'Тайм-аут после отправки',network:'Сбой сети, ответ потерян',denied:'Нет доступа',tariff:'Нет тарифа API',budget:'Исчерпан размер резерва',unsupported:'Поставщик не поддерживает перенос'}
const resultNames={ok:'Принято',again:'Нужна правка',pending:'Неизвестно',unused:'Вызов не выполнен'}
const settings={first:sources,model:models,mode:modes,period:periods,reason:reasons}
const price={astra:{fast:20,deep:40},luna:{fast:10,deep:25}}
const context='Шаг 2 из 3. Сравнить две таблицы и сверить даты.'
const defaults={first:'chat',model:'astra',mode:'fast',period:'week',reason:'limit',confirm:false,paid:false,auto:false,accepted:false}
export function simulation(){
 return {preferences:{...defaults},next:1,task:1,balances:{week:{chat:3,api:100},month:{chat:12,api:400}},log:[],message:''}
}
export function sandboxFor(s){
 const u=s.usage
 if(!u)return simulation()
 const owner=JSON.stringify([s.account?.id,s.thread?.dept,s.thread?.role,s.thread?.mode])
 if(u.demoOwner!==owner){
   u.demoSessions??=new Map()
   if(u.demoOwner&&u.demo)u.demoSessions.set(u.demoOwner,u.demo)
   u.demoOwner=owner
   u.demo=u.demoSessions.get(owner)||simulation()
 }
 return u.demo
}
export function options(data){
 const p={...defaults}
 for(const [k,choices] of Object.entries(settings)){
   if(!Object.hasOwn(choices,data[k]))return null
   p[k]=data[k]
 }
 for(const k of ['confirm','paid','auto','accepted'])p[k]=data[k]===true||data[k]==='on'
 return p
}
const pending=d=>d.log.find(x=>x.status==='pending')
const stop=(d,msg)=>{d.message=msg;return false}
export function runExample(d,data){
 const held=pending(d)
 if(held)return stop(d,'Сначала сверьте '+held.id+'. Повтор и смена источника заблокированы.')
 const p=options(data)
 if(!p)return stop(d,'Проверьте параметры учебного примера.')
 d.preferences=p
 const {first,reason,model,mode,period}=p
 const balance=d.balances[period]
 if(reason==='denied')return stop(d,'Нет прав на обращение. Выберите разрешённый источник.')
 if(reason==='unsupported')return stop(d,'Поставщик не подтвердил перенос контекста.')
 if(reason==='tariff')return stop(d,'Тариф API неизвестен. Обращение остановлено до уточнения цены.')
 if(reason==='budget')return stop(d,'Резерв исчерпан. Новых обращений нет.')
 const cost=source=>source==='chat'?1:price[model][mode]
 const secondary=first==='api'?'chat':'api'
 if(reason==='limit')balance[first]=0
 const exhausted=balance[first]<cost(first)
 const alternate=exhausted&&reason==='limit'
 if(exhausted&&!alternate)return stop(d,'Недостаточно учебной квоты. Проверьте остаток перед переключением.')
 const source=alternate?secondary:first
 if(alternate&&!p.auto)return stop(d,'Основной лимит исчерпан. Правило перехода не включено.')
 if(alternate&&!p.confirm)return stop(d,'Сначала согласуйте перенос сводки и текущего шага.')
 if(source==='api'&&!p.paid)return stop(d,'Нет согласия на оплату API. Обращение остановлено.')
 if(balance[source]<cost(source))return stop(d,'Недостаточно остатка у резервного источника.')
 const status=['timeout','network'].includes(reason)?'pending':p.accepted?'ok':'again'
 const id='SIM-'+d.next++
 const units=cost(source)
 balance[source]-=units
 const row={id,task:d.task,source,model,mode,period,status,units,step:2,summary:context,alternate}
 d.log.push(row)
 if(status==='ok')d.task++
 d.message=id+' · '+(alternate?'Переход в резерв · ':'')+sources[source]+'. '+context+' '+
   (status==='pending'?'Нет подтверждения. Резерв удерживается до сверки операции. Повтор и смена источника заблокированы.':
     status==='ok'?'Учебная работа принята.':'Правка войдёт в стоимость этой же работы.')
 return true
}
export function reconcile(d,id,result){
 const row=pending(d)
 if(!row||row.id!==id||!['ok','again','unused'].includes(result))return stop(d,'Идентификатор или результат не совпадает. Повторной операции не было.')
 if(result==='unused')d.balances[row.period][row.source]+=row.units
 if(result==='ok')d.task++
 row.status=result
 d.message=id+' · '+resultNames[result]+'. '+(result==='unused'?'Резерв возвращён.':'Резерв учтён один раз.')+' Нового вызова нет.'
 return true
}
// Один подтверждённый результат может включать несколько попыток в разных источниках.
export function completedUsage(rows){
 const seen=new Set(),tasks=new Map()
 for(const row of rows){
   if(!row.id||seen.has(row.id)||row.status==='unused')continue
   seen.add(row.id)
   const task=tasks.get(row.task)||{task:row.task,calls:0,api:0,chat:0,accepted:false,pending:false}
   task.calls++
   if(row.status==='pending')task.pending=true
   else if(row.status==='ok')task.accepted=true
   if(row.source==='chat')task.chat+=row.units
   if(row.source==='api')task.api=Number.isFinite(row.units)&&task.api!==null?task.api+row.units:null
   tasks.set(row.task,task)
 }
 return [...tasks.values()].filter(x=>x.accepted&&!x.pending)
}
export function simulationPanel(s){
 const d=sandboxFor(s),p=d.preferences,held=pending(d)
 const input=(key,title)=>select(key,title,settings[key],p[key])
 const tick=(key,title)=>`<label class="hm-tick"><input type="checkbox" name="${key}" ${p[key]?'checked':''}>${title}</label>`
 const completed=completedUsage(d.log)
 const resolution=(key,title)=>btn('usage-reconcile',title,'','button',held.id+':'+key)
 return `<details class="us-demo" ${d.message?'open':''}><summary>Тест переключения между чатом и API · без списаний</summary>
  <p>Учебная модель. Все цифры ниже вымышлены. Период квоты выбирается независимо от отчёта. Параметры не влияют на рабочий профиль.</p>
  <div id="hm-switch"><form id="usage-simulate"><fieldset ${held?'disabled':''}>
  <div class="us-sim-grid">${input('first','Основной источник')+input('period','Период квоты')+input('model','Модель')+input('mode','Режим')+input('reason','Что произошло')}</div>
  <p>Сводка для передачи · ${context}</p>
  ${tick('auto','При подтверждённом исчерпании перейти на второй источник')+tick('confirm','Разрешить перенос только этой сводки')+tick('paid','Разрешить учебный расход API')+tick('accepted','Считать результат этой попытки принятым')}
  <button type="button" class="button" data-act="hub-switch">Проверить переход</button></fieldset></form>
  <p role="status" id="hm-result" tabindex="-1">${e(d.message||'Основной источник и резерв доступны одновременно. Одна попытка использует только один из них.')}</p>
  ${held?`<div class="us-hold"><b>Сверка ${held.id} · ${sources[held.source]}</b><p>Выберите подтверждённый итог учебной сверки. Новый запрос не выполняется.</p>
  ${resolution('ok','Работа принята')+resolution('again','Вызов был, нужна правка')+resolution('unused','Вызова не было')}</div>`:''}
  <h3>Доступно с учётом резервов</h3>
  ${Object.entries(d.balances).map(([period,b])=>`<p>${periods[period]} · личных запросов ${b.chat} · API ${b.api} усл. ед.</p>`).join('')}
  <small>Стоимость вызова API в примере. Астра · 20 или 40. Луна · 10 или 25. Первая цена для короткого ответа, вторая для подробного. Личная квота считается в запросах.</small>
  ${d.log.length?`<h3>Учебный журнал · ${d.log.length}</h3>
  <ol>${d.log.slice(-12).reverse().map(x=>`<li>${x.id} · работа ${x.task} · ${periods[x.period]} · ${sources[x.source]} · ${models[x.model]} · ${modes[x.mode]} · ${resultNames[x.status]} · ${x.status==='unused'?0:x.units} ${x.source==='chat'?'запр.':'усл. ед.'}</li>`).join('')}</ol>
  <h3>Стоимость принятой работы со всеми попытками</h3>
  ${completed.length?completed.slice(-5).map(x=>`<p>Работа ${x.task} · попыток ${x.calls} · личных запросов ${x.chat} · API ${x.api===null?'цена неизвестна':x.api+' усл. ед.'}</p>`).join(''):'Пока нет принятых работ.'}`:''}
  ${held?'':btn('usage-demo-reset','Заново с учебными лимитами','RotateCcw','plain')}</div></details>`
}
