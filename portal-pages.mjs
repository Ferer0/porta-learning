import {callCore} from './portal-api.mjs'
import {findDept} from './mentor.mjs'
import {e as escape} from './views.mjs'
import {icon} from './icons.mjs'

const e=x=>escape(String(x??''))
const title={workspace:'Рабочая среда',reports:'План и отчёты',books:'Библиотека'}
const subtitle={workspace:'Профили, локальные данные и доступные модули',reports:'Планируйте работу и фиксируйте принятый результат один раз.',books:'Книги отделов и версии инструкций. Публикация общего материала требует независимой проверки.'}
const rights={employee:'Сотрудник',expert:'Эксперт',manager:'Руководитель',admin:'Администратор'}
const kinds={book:'Книга или инструкция',change:'Изменение сервиса'}
const statuses={planned:'В плане',working:'В работе',waiting:'Жду ответа',accepted:'Принято'}
const scopes={private:'Только я',team:'Мой отдел',company:'Вся компания'}
const systems={portal:'Задача портала',bitrix:'Bitrix24 · вручную',loose:'Без отдельной задачи'}
const person=(p,id)=>p.people.find(x=>x.id===id)?.name||'Сотрудник'
const department=id=>findDept(id)?.name||id
const stamp=t=>new Date(t).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'})
const which=x=>x.rate?x.rate.state+' · '+x.rate.percent+'%'+(x.rate.extra?' (сверх плана +'+x.rate.extra+'%)':''):'Процент не рассчитан'
const field=(key,label,value='',attrs='')=>`<label>${label}<input name="${key}" value="${e(value)}" ${attrs}></label>`
const area=(key,label,value='',attrs='')=>`<label>${label}<textarea name="${key}" rows="3" ${attrs}>${e(value)}</textarea></label>`
const pick=(key,label,opts,value)=>`<label>${label}<select name="${key}">${Object.entries(opts).map(([v,n])=>`<option value="${e(v)}"${value===v?' selected':''}>${e(n)}</option>`).join('')}</select></label>`
const button=(act,label,value='',primary=false)=>`<button type="button" class="${primary?'pn-go':''}" data-pn="${act}" data-key="${e(value)}">${e(label)}</button>`
const submit=label=>`<button class="pn-go" type="submit">${label}</button>`
const grid=(...x)=>'<div class="pn-grid">'+x.join('')+'</div>'
const bar=(...x)=>'<div class="pn-bar">'+x.join('')+'</div>'
const panel=(name,body)=>'<article><h2>'+e(name)+'</h2>'+body+'</article>'
const hide=(k,v)=>`<input type="hidden" name="${k}" value="${e(v)}">`
const form=(act,body)=>`<form data-entry="${act}">${body}</form>`
const empty=message=>'<p class="pn-empty">'+e(message)+'</p>'
function workspace(p){
 const a=p.actor
 return panel('Режим работы',bar(...[['demo','Демо'],['personal','Личный'],['pilot','Учебный пилот']].map(([key,label])=>key===p.mode?`<strong aria-current="page">${label}</strong>`:`<a href="./?mode=${key}#workspace">${label}</a>`))+'<p>Каждый режим хранит данные отдельно. В демо доступны все учебные роли, в личном режиме один профиль. Для пилота откройте две вкладки в одном браузере и выберите разных участников.</p>')+
 panel(a.name,`<p>${e(department(a.dept))} · ${e(a.role)} · ${rights[a.rights]}</p><p>${p.mode==='pilot'?'Пилот с кодами, учебный штат. Личные диалоги живут во вкладке до завершения сеанса.':p.mode==='personal'?'Локальный личный профиль. Данные этого режима отделены от демо.':'Демонстрационные сотрудники. Переключение открывает другой учебный профиль в этой вкладке. Для конфиденциальных данных этот режим не подходит.'}</p>`+
 (p.mode==='demo'&&p.people.length>1?form('switch',pick('actor','Выбрать сотрудника',Object.fromEntries(p.people.map(x=>[x.id,x.name+' · '+department(x.dept)+' · '+rights[x.rights]])),a.id)+submit('Перейти в профиль')):'')+
 bar('<a href="#cabinet">Моя смена →</a>','<a href="#setup">Настройки ИИ →</a>',button('correction','Подготовить исправление профиля'))+'<div data-correction></div>')+
 grid(panel('Данные',`<p>Среда <b>${e(p.workspace)}</b> · ${e(p.mode)}. Командные записи, отчёты и библиотека хранятся в SQLite. Личные диалоги и черновики хранятся отдельно в браузере.</p><p>Снимок сохраняет SQLite без личных диалогов. Для восстановления положите его в пустую папку <code>data</code> чистой локальной Порты 1.1 и запустите тот же режим с пространством <code>studio</code>.</p><div class="pn-bar"><button type="button" data-web-snapshot>Скачать снимок SQLite</button><span role="status"></span></div>`),
 panel('Модули и подключения','<p>Доступны локальные проекты, отчёты и библиотека. Уроки и тренажёры используют учебные данные. ИИ, ERP, Bitrix24, MCP и внешние оповещения отключены.</p>'+bar('<a href="#apps">Интеграции →</a>','<a href="#usage">Расходы →</a>')))+
 panel('Приватность на этом устройстве','<p>Записи и переключение учебных ролей доступны только в этом браузере. Другие посетители открывают независимые копии. Используйте вымышленные данные. Любой с доступом к этому профилю браузера может открыть сохранённые записи. При очистке данных сайта история удаляется.</p>')+panel('Архив учебного модуля 0.19','<p>Справочные страницы старого проекта. Их данные и результаты проверок относятся к прежней версии.</p>'+bar(...['audit','final','update','journey'].map((id,i)=>`<a href="./${id}.html" target="_blank" rel="noopener">${['Аудит','Итоги','Обновление','Маршрут'][i]} ↗</a>`)))
}
function bookForm(r={}){
 return panel(r.id?'Новая редакция':'Добавить материал',form('book',
 hide('id',r.id)+hide('v',r.v)+grid(pick('kind','Тип',kinds,r.kind),pick('visibility','Кто может читать',scopes,r.visibility))+
 field('title','Название',r.title,'required maxlength="130"')+grid(field('service','Источник или сервис',r.service,'required maxlength="140"'),field('edition','Версия источника',r.edition,'required maxlength="80"'))+
 field('link','Ссылка HTTPS без параметров · необязательно',r.link,'type="url" maxlength="500"')+
 area('excerpt','Разрешённая выдержка или новый пример',r.excerpt,'required maxlength="4000"')+
 bar(submit((!r.id||r.visibility!=='private')?'Сохранить редакцию':'Сохранить лично'),button('cancel','Отмена'))))
}
function books(p,d,q){
 return form('find',bar(field('term','Поиск в доступных материалах',q.term,'type="search"'),submit('Найти'),button('reset','Сбросить'),button('new','Добавить материал','',true)))+
 '<div data-editor></div>'+(!d.rows.length?empty(q.term?'Совпадений нет. Сбросьте фильтр или измените запрос.':'Пока нет доступных материалов. Добавьте книгу или зафиксируйте изменение сервиса.'):grid(...d.rows.map((r,i)=>
 panel(r.title,`<small>${e(kinds[r.kind])} · ${r.live?(r.visibility==='private'?'Личное':'Проверено'):'Ждёт проверки'} · v${r.v}</small>
 <p>${e(r.service)} · ${e(r.edition)} · ${stamp(r.at)} мск</p><p class="pn-pre">${e(r.excerpt)}</p>
 <small>${e(person(p,r.owner))} · ${scopes[r.visibility]} ${r.review?' · Проверил(а) '+e(person(p,r.review.actor))+' '+stamp(r.review.at):''}</small>`+
 bar(r.link?'<a target="_blank" rel="noopener noreferrer" href="'+e(r.link)+'">Источник ↗</a>':'',
 r.editable?button('edit','Новая версия',i):'',r.canApprove?button('approve','Проверено · опубликовать',i,true):'',r.canRevoke?button('revoke','Отозвать все версии',i):'')))))
}
function reportForm(date,r={}){
 const numeric='type="number" step="any" min="0" max="1000000000" required'
 return panel(r.id?'Уточнить результат · v'+r.v:'Новая работа',form('save',hide('id',r.id)+hide('v',r.v)+
 grid(field('key','Уникальный код результата',r.key,'required maxlength="90" placeholder="Например, СКЛ-15-акт" '+(r.id?'readonly':'')),field('project','Проект и версия',r.project,'maxlength="160"'))+
 grid(pick('source','Где ведётся работа',systems,r.source),field('task','Номер задачи · пусто для работы без задачи',r.task,'maxlength="90"'))+
 grid(field('date','День отчёта',r.date||date,'type="date" required'),field('due','Срок',r.due,'type="date"'))+
 field('outcome','Ожидаемый результат',r.outcome,'required maxlength="400"')+
 grid(field('target','План · 0 без плана',r.target??0,numeric),field('actual','Факт',r.actual??0,numeric),field('unit','Единица',r.unit||'шт.','required maxlength="40"'),pick('status','Состояние',statuses,r.status))+
 area('result','Что сделано',r.result,'maxlength="1200"')+area('refs','Подтверждения и источники · по одному в строке',r.refs?.join('\n'),'maxlength="1200"')+
 grid(area('blocker','Что мешает',r.blocker,'maxlength="400"'),area('next','Следующий шаг или план на завтра',r.next,'maxlength="400"'))+
 '<label class="pn-check"><input type="checkbox" name="share" '+(r.share?'checked':'')+'>Показывать текущую версию руководителю отдела и администратору</label>'+
 bar(submit('Сохранить версию'),button('cancel','Отмена'))))
}
function summary(d){
 const separate=d.rows.filter(x=>x.source!=='loose'),loose=d.rows.filter(x=>x.source==='loose')
 const describe=rows=>rows.map(x=>[x.task?'№ '+x.task:'Без задачи',x.outcome,statuses[x.status],x.result,x.blocker?'Мешает — '+x.blocker:'',x.next?'Дальше — '+x.next:'',...x.refs].filter(Boolean).join(' · ')).join('\n')||'Записей в выборке нет.'
 return ['В выборке работ — '+d.rows.length+'. Отмечено принятыми — '+d.rows.filter(x=>x.status==='accepted').length+'.',
 'Работа по отдельным задачам',describe(separate),'Месячная задача «Ежедневные отчёты»',describe(loose),'Основание — ручной журнал. Внешние чаты, Bitrix24 и ERP не опрашивались.'].join('\n\n')
}
function reports(p,d,q){
 const people=Object.fromEntries(p.people.map(x=>[x.id,x.name]))
 return form('find',grid(field('from','С',q.from,'type="date"'),field('to','По',q.to,'type="date"'),
 pick('owner','Автор',{'':'Все доступные',...people},q.owner),pick('dept','Отдел',{'':'Все',...Object.fromEntries(p.people.map(x=>[x.dept,department(x.dept)]))},q.dept))+
 grid(field('term','Задача, проект или источник',q.term,'type="search"'),field('days','Предупреждать за дней',q.days??1,'min="0" max="30" type="number" required'))+
 bar(submit('Применить'),...[7,30,90].map(t=>button('period',t+' дней',t)),button('reset','Сбросить'),button('new','Добавить работу','',true)))+
 '<div data-editor></div>'+
 (d.alerts.length?panel('Мои напоминания · все даты',d.alerts.map(x=>'<p>'+e(x.key)+' · '+e(x.label)+' '+e(x.due)+'</p>').join('')):'')+
 (d.totals.length?grid(...d.totals.map(x=>panel('Принято · '+x.actual+' из '+x.target+' '+x.unit,'<b>'+e(which(x))+'</b><p>Без плана и вне расчёта — '+x.unplanned+'</p>'))):'')+
 '<p>По понедельникам до 12 ч укажите номера задач и ожидаемый результат спринта. План суммируется по всем работам с положительным планом. В факт входят только принятые работы с планом. Подтверждение вводится вручную.</p>'+
 (d.rows.length?'<details><summary>Черновик отчёта · без отправки</summary>'+area('draft','Проверьте формулировки и источники',summary(d))+bar(button('copy','Копировать текст'),button('export','Скачать выборку JSON'))+'</details>':empty('Записей в этой выборке нет. Проверьте фильтр или добавьте первую работу.'))+
 grid(...d.rows.map((r,i)=>panel(r.outcome,`<small>${e(r.key)} · v${r.v} · ${e(person(p,r.owner))} · ${e(r.date)}</small>
 <p>${e(systems[r.source])} ${e(r.task)}${r.project?' · '+e(r.project):''} · ${statuses[r.status]}</p><b>${r.actual} из ${r.target} ${e(r.unit)} · ${e(which(r))}</b>
 <p class="pn-pre">${e([r.result,...r.refs,r.blocker&&'Мешает — '+r.blocker,r.next&&'Дальше — '+r.next,r.due&&'Срок '+r.due].filter(Boolean).join('\n'))}</p>
 <small>${r.share?'Доступно руководству':'Личная запись'}</small>`+
 bar(r.owner===p.actor.id?button('edit','Изменить',i)+button('history','Версии',i):'',button('ask','Разобрать план',i))+'<div data-history="'+i+'"></div>')))
}

export function portalPage(s){
 const id=s.page
 return `<div class="pn-main"><small class="pn-eyebrow">ПОРТА &nbsp; / &nbsp; ${s.portal.mode==='demo'?'ДЕМО':s.portal.mode==='pilot'?'ПИЛОТ':'ЛИЧНОЕ'}</small><h1>${title[id]}</h1><p>${subtitle[id]}</p><div data-live="true">Загрузка…</div><div class="pn-error" role="alert"></div></div>`
}
function pageEvents(root,p,id){
 const box=root.querySelector('[data-live]'),error=root.querySelector('.pn-error'),route=id==='books'?'library':'journal'
 let d,seq=0,busy=false
 const q=p[id+'Filter']??=(id==='reports'?{days:Number(p.storage.getItem('days')||1)}:{})
 const message=err=>{error.textContent=err.message;error.scrollIntoView({block:'nearest'})}
 const refresh=async()=>{
  if(id==='workspace'){box.innerHTML=workspace(p);return}
  const index=++seq
  try{
   const next=await callCore(route,{...q,action:'list'})
   if(index!==seq||!root.isConnected)return
   d=next;error.textContent=''
   box.innerHTML=(id==='books'?books:reports)(p,d,q)
  }catch(err){if(index===seq){box.innerHTML=button('reload','Обновить');message(err)}}
 }
 const guard=async fn=>{
  if(busy)return
  busy=true;error.textContent=''
  try{await fn()}catch(err){message(err)}finally{busy=false}
 }
 root.addEventListener('submit',ev=>{
  ev.stopPropagation();ev.preventDefault()
  const b=Object.fromEntries(new FormData(ev.target)),act=ev.target.dataset.entry
  guard(async()=>{
   if(act==='switch')return p.switchTo(b.actor)
   if(act==='find'){Object.assign(q,b);if(id==='reports')p.storage.setItem('days',b.days);return refresh()}
   await callCore(route,{...b,share:b.share==='on',action:'save'})
   for(const k of Object.keys(q))if(k!=='days')delete q[k]
   await refresh();p.notice('Редакция сохранена')
  })
 })
 root.addEventListener('click',ev=>{
  const btn=ev.target.closest('[data-pn]');if(!btn)return
  ev.stopPropagation()
  const {pn:act,key}=btn.dataset,r=d?.rows[key],ed=box.querySelector('[data-editor]')
  guard(async()=>{
   if(act==='correction'){box.querySelector('[data-correction]').innerHTML=area('correction','Черновик для кадровой службы · передайте самостоятельно','Прошу уточнить данные профиля. Сейчас указано — '+p.actor.name+', '+department(p.actor.dept)+', '+p.actor.role+'. Исправить на …')+button('copy','Копировать текст');return}
   if(act==='copy'){const t=box.querySelector('textarea[name=draft],textarea[name=correction]');if(!t.value.trim())throw Error('Добавьте текст');await navigator.clipboard.writeText(t.value);return p.notice('Скопировано')}
   if(act==='export'){
    const url=URL.createObjectURL(new Blob([JSON.stringify({selection:q,source:'manual',rows:d.rows,totals:d.totals},null,2)],{type:'application/json'}))
    const a=document.createElement('a');a.download='Porta-'+d.date+'.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);return
   }
   if(act==='reset'){for(const k in q)if(k!=='days')delete q[k]}
   if(act==='period'){q.from=new Date(Date.parse(d.date)-(+key-1)*86400000).toISOString().slice(0,10);q.to=d.date}
   if(act==='new'||act==='edit'){
    ed.innerHTML=id==='books'?bookForm(r):reportForm(d.date,r)
    ed.scrollIntoView({block:'start'});ed.querySelector('input:not([type=hidden]),select')?.focus({preventScroll:true});return
   }
   if(act==='cancel'){ed.innerHTML='';return}
   if(act==='ask')return p.ask('Помоги составить план по шагам и проверить мой результат. '+r.outcome+(r.blocker?' Мешает — '+r.blocker:''))
   if(act==='history'){
    const {versions}=await callCore(route,{action:act,id:r.id})
    box.querySelector('[data-history="'+key+'"]').innerHTML=versions.map(x=>`<details><summary>v${x.v} · ${stamp(x.at)}</summary><p class="pn-pre">${e(summary({rows:[x]}))}</p><p>${x.actual} / ${x.target} ${e(x.unit)}</p></details>`).join('');return
   }
   if(act==='approve'||act==='revoke'){
    if(act==='revoke'&&!confirm('Убрать все редакции из выдачи для всех читателей?'))return
    await callCore(route,{action:act,id:r.id,v:r.v})
   }
   await refresh()
  })
 })
 if(id==='books'){
  const focus=()=>{if(!root.isConnected)window.removeEventListener('focus',focus);else if(!box.querySelector('[data-entry=book]'))refresh()}
  window.addEventListener('focus',focus)
 }
 refresh()
}
async function schedule(target,p){
 try{
  const [b,j]=await Promise.all([callCore('board',{action:'list'}),callCore('journal',{action:'list',owner:p.actor.id,days:Number(p.storage.getItem('days')||1)})])
  if(!target.isConnected)return
  const jobs=b.jobs.filter(x=>x.to===p.actor.id&&!['passed','cancelled'].includes(x.status))
  const notices=b.notices.filter(n=>!n.read)
  const id=jobs[0]?.card||notices[0]?.card
  const count=notices.length
  target.innerHTML=`<a href="#cabinet">${icon('Compass',17)} Моя смена</a><a href="#office" data-office>${icon('LayoutGrid',16)} Поручения <b>${jobs.length}</b> · Новые события <b>${count}</b></a><a href="#reports">${icon('ChartNoAxesColumn',16)} Напоминания <b>${j.alerts.length}</b></a>`
  for(const job of jobs){
   const card=b.cards.find(c=>c.id===job.card)
   if(!card)continue
   const a=document.createElement('a');a.href='#office';a.textContent=(job.reason==='brief'?'Обязательный урок':'Продолжить')+' · '+card.title+(job.due?' · до '+stamp(job.due):'');a.onclick=()=>{p.boardFocus=card.id};target.append(a)
  }
  target.querySelector('[data-office]').onclick=()=>{p.boardFocus=id||''}
  if(target.dataset.date)for(const x of j.rows.filter(r=>r.date===target.dataset.date)){
   const a=document.createElement('a');a.href='#reports';a.textContent=systems[x.source]+' · '+x.outcome;target.append(a)
  }
 }catch{target.innerHTML='<a href="#office">Открыть команду →</a><a href="#reports">Проверить напоминания →</a>'}
}
export function syncPortal(s){
 const root=document.querySelector('.pn-main')
 if(root?.querySelector('[data-live]')&&!root.dataset.ready){root.dataset.ready='1';pageEvents(root,s.portal,s.page)}
 const day=document.querySelector('[data-portal-day]')
 if(day&&!day.dataset.ready){day.dataset.ready='1';schedule(day,s.portal)}
 const last=s.portal.lastNote
 if(last&&['chat','notes'].includes(s.page)&&s.state.notes.includes(last.note)){
  document.querySelector('.pn-undo')?.remove()
  const node=document.createElement('div')
  node.className='pn-undo'
  node.innerHTML='<a href="#notes">'+e(last.note.category)+' · '+e(last.note.title.slice(0,38))+'</a>'+button('undo','Отменить')+button('close','Закрыть')
  node.querySelector('[data-pn=undo]').onclick=last.undo
  node.querySelector('[data-pn=close]').onclick=()=>{delete s.portal.lastNote;node.remove()}
  document.querySelector('#content').prepend(node)
 }
}
