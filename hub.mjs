import {measure,measurements,impactForm,restoreMeasurements} from './impact.mjs'
import {finder} from './discovery.mjs'
import {installPlan} from './practice-plan.mjs'
import {questionDraft,routeFor,dayOffset,weekFor} from './task-route.mjs'
import {e,btn} from './views.mjs'
import {button as b,link,line,grid,card,input,select,form,date,searchBox,searchCards} from './panels.mjs'
import {personal} from './growth.mjs'
import {drillsFor} from './skill-drills.mjs'
import {riskReason} from './privacy.mjs'
import {syncFeed} from './guide-feed.mjs'
import {runSimulation,estimate,compareResults} from './savings.mjs'
import {office} from './office.mjs'
import {findDept,integrations} from './mentor.mjs'
import {isReference,memoGraph} from './graph.mjs'
const $=q=>document.querySelector(q)
const today=(ms=Date.now())=>{const t=new Date(ms);return new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,10)}
const wrap=body=>`<div class="hm hm-wrap">${body}</div>`
const fold=(title,body)=>`<details><summary>${e(title)}</summary>${body}</details>`
const cell=(title,text,act,id)=>`<section class="hm-card" id="tip-${e(act)}-${e(id)}" tabindex="-1">
 <h3>${e(title)}</h3><p class="hm-pre">${e(text)}</p>
 ${line(b(act,'В чат →',id),act==='skill'?b('deepen','Углубить',id):act==='lesson'?btn('ln-resume','Открыть урок','GraduationCap','button',id):act==='memo'?btn('memo-open','Открыть','BookOpen','button',id):'')}
</section>`
const group={notes:'Закладки',share:'Памятки',skills:'Карта навыков'}
export function installHub(ctx){
 const {s,render,modal,notice,openConnection,storage,action}=ctx
 const key=()=>JSON.stringify([s.account?.id||'demo',s.thread.dept,s.thread.role])
 const store=()=>storage||localStorage
 let portalPane=false,day=today(),clip='',appId='',volatile={}
 function read(){
  let obj=volatile[key()]
  if(!obj)try{obj=JSON.parse(store().getItem('hm24:'+key()))}catch{}
  if(!obj||typeof obj!=='object'||Array.isArray(obj))obj={}
  for(const name of ['clips','tasks'])obj[name]=Array.isArray(obj[name])?obj[name].filter(x=>typeof x?.text==='string'&&typeof x.id==='string'):[]
  obj.impacts=restoreMeasurements(obj.impacts)
  return obj
 }
 function save(obj){
  volatile[key()]=obj
  try{store().setItem('hm24:'+key(),JSON.stringify(obj));delete volatile[key()]}catch{notice('Не удалось записать данные. Сохранены только до перезагрузки.')}
 }
 function chat(name,text,prompt,app=''){
  const draft=questionDraft(name,text,prompt)
  if(!draft)return notice('Сократите вопрос, чтобы в него поместился материал.')
  const {title,question,short}=draft
  if(riskReason(question))return notice('Проверьте контекст и уберите личные данные.')
  $('#dialog').close()
  openConnection({name:title,app,question})
  if(short)notice('В черновик вошли начало и конец материала. Проверьте и уточните перед отправкой.')
 }
 function branches(title,items){
  return items.length?`<div class="hm-branches"><strong>${e(title)} · ${items.length}</strong>${grid(...items)}</div>`:''
 }
 document.addEventListener('input',ev=>{if(ev.target.matches('[data-hm-search]'))searchCards(ev.target)})
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&$('#hm-feed'))syncFeed(true)
 })
 const plan=installPlan(ctx)
 s.trainingPlan=plan
 const board=office({...ctx,chat})
 const search=finder({...ctx,board,clips:()=>read().clips})
 function courseRows(){
  return [...ctx.school.overview(),...ctx.academy.overview()]
 }
 function summary(){
  const p=personal(s),rows=drillsFor(s.thread).map(d=>({...d,...p[d.id]}))
  const recent=s.learn?.recent?.()||[]
  const next=rows.find(x=>x.wrong||x.helped)||rows.find(x=>!x.solo)
  return {p,rows,recent,lead:`Проверок работы — ${p.checks}. Упражнений по должности — ${p.lessons}. Самостоятельных решений по должности — ${rows.reduce((n,x)=>n+x.solo,0)}. По личному плану за 30 дней — ${plan.totals().solo}. ${next?'Стоит потренировать навык «'+next.title+'» на новом примере.':'Попробуйте новый случай без подсказок.'}`}
 }
 function calendar(tasks){
  const week=weekFor(day,tasks),selected=week.find(x=>x.key===day)
  const picks=week.map(({key,count},i)=>key?`<button type="button" class="hm-date" data-act="hub-day" data-value="${key}" aria-pressed="${day===key}" aria-label="${key} · личных задач в работе ${count}"><span>${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]}</span><b>${key.slice(-2)}</b><span>${count||'·'}</span></button>`:'<span></span>')
  const pins=s.field.calendar().filter(p=>today(p.at)===day)
  return line(b('day','← Неделя',dayOffset(day,-7)),b('day','Сегодня',today()),b('day','Неделя →',dayOffset(day,7)))+
   `<div class="hm-week">${picks.join('')}</div><p>Личные задачи в работе · ${selected.count} · ${selected.minutes} мин</p>`+
   (pins.length?'<strong>Из плана смены</strong>'+line(...pins.map(p=>btn('field-resume',p.title||'Вернуться к шагу','','button',p.id))):'')
 }
 function cabinet(){
  const r=read(),{lead}=summary(),tasks=r.tasks.filter(t=>t.day===day)
  const profile=card('Профиль',`<p>${e(s.portal.actor.name)} · <a href="#workspace">Мой доступ</a></p><p><b>${e(s.thread.role)}</b><br>${e(findDept(s.thread.dept)?.name)}</p>${btn('profile','Изменить рабочий профиль','UserRound','button')}<small>${s.account?'Отдел подтверждён сеансом':'Учебные данные'}. Справочник сотрудников не подключён.</small>`+
    fold('Как мне удобнее работать',form('style',select('voice','Как объяснять',{none:'Не указывать',short:'Кратко, по делу',step:'С примером каждого шага'},r.voice)+input('style','Самоописание · необязательно',150,r.style,'')+'<small>Без автоматической оценки характера. В демо доступно пользователям этого браузера.</small>','Сохранить предпочтения')))
  const progress=card('Мои результаты',`<p>${e(lead)}</p><small>По данным тренажёра, без оценки сотрудника.</small>`+line(link('proof','Проверить навыки'),link('skills','Карта навыков')))
  return wrap(`<div class="hm-title"><h1>Моя смена</h1>${line(link('shift','Открыть план смены'),link('office','Поручения команды'),link('reports','План и отчёты'))}</div><div class="day-board"><section>`+
   card('Задачи на день',`<label class="day-date">Выбрать дату<input id="hm-day" type="date" min="0001-01-01" max="9999-12-31" value="${day}"></label><small>Задачи портала и личный план. Битрикс не подключён.</small>`+calendar(r.tasks)+
    `<div data-portal-day class="pn-day" data-date="${day}"></div><div class="hm-line" id="hm-assigned" data-day="${day}">${board.assignments(day)}</div>`+
    tasks.map(x=>`<div class="hm-task"><p>${x.done?'✓ ':''}${e(x.text)} · ${e(x.minutes)} мин</p>${line(b('plan','Рассчитать план',x.id),b('task-brief','Открыть как ТЗ',x.id),b('adjust','Изменить или перенести',x.id),b('done',x.done?'Вернуть в работу':'Готово',x.id))}</div>`).join('')+
    (!tasks.length?'<p>На эту дату нет личных задач.</p>':'')+
    form('task',grid(input('text','Задача или ТЗ',800),input('minutes','Время, минут',4,'','type="number" min="5" max="1440" required')),'Добавить задачу'))+`</section><aside>${profile}${plan.panel(true)}${progress}</aside></div>`)
 }
 // Личная карта ссылается на исходные записи. Их содержимое не копируется в закладки.
 const backLinks=new WeakMap()
 let pendingTip,returnFocus
 function tipChat(kind,id,name,text,prompt){
   pendingTip={kind,id,scope:key(),route:['clip','memo'].includes(kind)?'share':'skills'}
   try{return chat(name,text,prompt)}finally{pendingTip=null}
 }
 function chatReturn(){
   if(pendingTip)backLinks.set(s.thread,pendingTip)
   const tip=backLinks.get(s.thread)
   if(tip?.scope===key())return `<div class="hm tip-return">${b('return-tip','← К ячейке · '+group[tip.route])}</div>`
   if(s.thread.branch?.length&&s.state.notes.some(n=>n.id===s.thread.branch[0]))
     return `<div class="hm tip-return">${b('return-note','← К ветке закладок')}</div>`
   return ''
 }
 function focusTip(){
   if(!returnFocus||s.page!==returnFocus.route)return
   const {kind,id,scope}=returnFocus
   returnFocus=null
   if(scope!==key())return
   const target=document.getElementById('tip-'+kind+'-'+id)
   if(!target)return notice('Запись недоступна для выбранной должности.')
   target.focus({preventScroll:true})
   target.scrollIntoView({block:'center'})
 }
 function tips(id){
  const r=read()
  let out=`<div class="subnav" aria-label="Подсказки">${Object.entries(group).map(([v,t])=>`<a ${v===id?'aria-current="page"':''} href="#${v}">${t}</a>`).join('')}</div>`
  if(id==='share'){
   const memos=ctx.memos.personal()
   out+=`<div data-hm-list><h2>Личная карта памяток</h2>${r.clips.length||memos.length?searchBox('Найти фрагмент или инструкцию')+b('reset-tips','Сбросить поиск'):''}
    ${memoGraph(r.clips,memos)}
    ${branches('Инструкции',memos.map(x=>cell(x.title,x.steps.join('\n'),'memo',x.id)))}</div>`
   if(!memos.length&&!r.clips.length)out+='<p>В чате нажмите «Памятка» и выделите нужные строки. Для пошаговой инструкции используйте форму ниже.</p>'
  }
  if(id==='notes'||id==='skills')out+=line(link(id==='skills'?'notes':'skills',id==='skills'?'Закладки по теме':'Итоги и практика'),link('proof','Проверка навыков'))
  if(id==='skills'){
   const {lead,rows,recent}=summary(),courses=courseRows()
   const count=courses.filter(x=>x.completed).length
   out+=plan.panel(true)+`<p>${e(lead)}</p>`+branches('Навыки',rows.map(x=>cell(x.title,`${x.description}\nСамостоятельно — ${x.solo} из ${x.solved} решённых`,'skill',x.id)))+branches('Мои уроки',recent.map(x=>cell(x.lesson.title,x.finished?'Урок завершён':'В процессе','lesson',x.id)))+branches('Обучение и практика · завершено '+count+' из',courses.map(x=>cell(x.title,(x.completed?'Самопроверка пройдена':'В процессе')+'\n'+x.goal,'course',x.id)))
  }
  return wrap(out)
 }
 function pick(){
  clip=''
  if(!$('#question'))return action('memo-new','')
  $('#shell').classList.add('hm-picking')
  $('#hm-pick')?.remove()
  $('#question').before(Object.assign(document.createElement('div'),{id:'hm-pick',className:'hm',innerHTML:`<small>Выделите фразу в чате или поле задачи</small><mark id="hm-mark"></mark>${line(b('keep','Добавить','',true),b('cancel','Отмена'),btn('memo-new','Заполнить вручную'))}`}))
  $('#hm-pick [data-act="hub-keep"]').disabled=true
 }
 function cancel(){clip='';$('#shell').classList.remove('hm-picking');$('#hm-pick')?.remove()}
 document.addEventListener('selectionchange',()=>{
  const panel=$('#hm-pick')
  if(!panel)return
  const t=$('#question'),sel=globalThis.getSelection?.()
  const value=document.activeElement===t?t.value.slice(t.selectionStart,t.selectionEnd):sel?.anchorNode&&$('#transcript')?.contains(sel.anchorNode)&&$('#transcript').contains(sel.focusNode)?sel.toString():''
  if(value.trim()){
   clip=value.trim();$('#hm-mark').textContent=clip.length>150?clip.slice(0,150)+'… · выделено '+clip.length+' знаков':clip
   $('#hm-pick [data-act="hub-keep"]').disabled=clip.length>4000
   if(clip.length>4000)$('#hm-mark').textContent+=' · максимум 4000'
  }else if(document.activeElement===t){
   clip='';$('#hm-mark').textContent=''
   $('#hm-pick [data-act="hub-keep"]').disabled=true
  }
 })
 function before(id){
  board.scopeCheck()
  if(id==='chat')return chatReturn()
  if(id==='teacher'&&location.hash==='#proof')return wrap(fold('Мой план и задания без вариантов ответа',plan.panel(true)))
  if(id==='cabinet')return cabinet()
  if(id==='projects')return wrap(board.page())
  if(group[id])return tips(id)
  if(id==='shift')return wrap(line(link('cabinet','← Личный кабинет и календарь'),link('office','Поручения команды'),link('reports','План и отчёты')))
  if(id==='learn')return wrap(line(link('office','Обязательные навыки и назначения'),link('skills','Мой результат')))
  if(id==='ideas')return wrap(`<h1>Предложения по улучшению</h1><div class="subnav" role="group" aria-label="Что улучшить"><button data-act="hub-idea-pane" data-value="team" aria-pressed="${!portalPane}">Работа отдела</button><button data-act="hub-idea-pane" data-value="portal" aria-pressed="${portalPane}">Сам портал</button></div><section id="portal-ideas" ${portalPane?'':'hidden'}>${board.ideas()}</section>`+measurements(read().impacts,portalPane))
  if(id==='apps')return wrap(fold('Что доступно сейчас',grid(
    card('Ответы ИИ',`<p>${s.status?.connection==='limited'?'Сервер сообщил об ограничении бюджета.':s.status?.connection==='error'?'Последний вызов завершился ошибкой.':s.status?.online?'Ответы API включены. Доступность проверяется при запросе.':s.status?.model?'На сервере настроена модель. Сейчас ответы локальные.':'Работа в локальном режиме. Доступ к модели не подтверждён.'} Подписка чата не проверяется.</p>`+line(link('usage','Расходы и лимиты'),link('setup','Инструкции для ИИ'))),
    card('Задачи и коллеги','<p>Задачи Битрикс24 и кадровый справочник не подключены. Доступны личный план и добровольные карточки навыков.</p>'+line(link('cabinet','Задачи на день'),link('projects','Найти коллегу')))))+fold('Будущие подключения · отключены',grid(...Object.entries({'MCP и плагины':'Инструменты, ресурсы и команды','Bitrix24 и календари':'Задачи, роли, сроки и уведомления','ИИ и API':'ChatGPT, Claude, Grok и локальные модели','1С, ERP и CRM':'Справочники и статусы','Файлы и поиск':'Диск, таблицы и базы знаний','Вебхуки и очереди':'События и запуск процессов','Корпоративный вход':'SSO, роли и каталог сотрудников','Мессенджеры':'Команды и напоминания'}).map(([t,v])=>card(t,v)))))
  return ''
 }
 async function act(a,v){
  const r=read(),hint='Объясни на другом примере. Дай мне выполнить шаг самому и объясни, как сверить результат.'
  if(a.startsWith('find'))return search.act(a,v)
  if(['explain','drill','hint','takeaway','dismiss-lesson'].includes(a))return plan.act(a,v)
  if(a==='task-brief'){
   const t=r.tasks.find(x=>x.id===v)
   if(!t)return notice('Задача больше недоступна.')
   return ctx.briefOpen(t.text+'\nБюджет времени — '+t.minutes+' минут.')
  }
  if(a==='effect-start')return modal('Эффект автоматизации',impactForm({},v||''))
  if(a==='effect-edit'||a==='effect-remove'){
   const row=r.impacts.find(x=>x.id===v&&x.portal===portalPane)
   if(!row)return notice('Замер больше недоступен.')
   if(a==='effect-edit')return modal('Исправить замер',impactForm(row))
   if(confirm('Удалить этот замер из профиля?')){r.impacts=r.impacts.filter(x=>x!==row);save(r);render()}
   return
  }
  if(a==='idea-pane'){portalPane=v==='portal';return render()}
  if(a==='feed')return syncFeed(true)
  if(a==='per-result')return compareResults()
  if(a==='estimate')return estimate()
  if(a==='switch')return runSimulation()
  if(a==='reset-tips'){
   const field=$('[data-hm-search]')
   if(field){field.value='';searchCards(field);field.focus()}
   return
  }
  if(a==='return-tip'){
   const target=backLinks.get(s.thread)
   if(target?.scope!==key())return notice('Тема больше недоступна.')
   returnFocus=target
   location.hash='#'+target.route
   return
  }
  if(a==='return-note'){
   const id=s.thread.branch?.[0]
   if(!s.state.notes.some(n=>n.id===id))return notice('Закладка больше недоступна.')
   Object.assign(s.graph,{focus:id,query:'',category:''})
   location.hash='#notes'
   return
  }
  if(a==='pick')return pick()
  if(a==='cancel')return cancel()
  if(a==='keep'){
   if(!clip||isReference({text:clip})||clip.length>4000||riskReason(clip))return notice('Выберите до 4000 символов без личных данных.')
   if(r.clips.some(x=>x.text.trim()===clip.trim())){cancel();return notice('Такой фрагмент уже есть в личных памятках.')}
   if(r.clips.length>=200)return notice('Сохранено 200 фрагментов.')
   const topic=clip.split('\n')[0].slice(0,70).replace(/[\ud800-\udbff]$/,'')
   r.clips.unshift({id:crypto.randomUUID(),text:clip,topic,at:Date.now()})
   save(r);cancel()
   return notice('Черновик добавлен в личную карту. Подсказки → Памятки.')
  }
  if(a==='to-memo'){
   const source=r.clips.find(x=>x.id===v)
   if(source){
    const memo=ctx.memos.personal().find(m=>m.sourceClip===v)
    if(memo)return ctx.memos.action('memo-edit',memo.id)
    const snapshot=source.text,scope=key()
    return ctx.memos.fromClip(snapshot,false,{id:v,valid:()=>scope===key()&&read().clips.some(c=>c.id===v&&c.text===snapshot)})
   }
   return notice('Фрагмент недоступен. Обновите список.')
  }
  if(a==='remove'){if(confirm('Убрать этот фрагмент из личных памяток?')){r.clips=r.clips.filter(x=>x.id!==v);save(r);render()}return}
  if(a==='clip'||a==='repeat-clip'){
   const c=r.clips.find(x=>x.id===v)
   if(!c||isReference(c))return notice('Фрагмент недоступен.')
   return tipChat('clip',v,'Памятка · '+(c.topic||'Из чата'),c.text,a==='clip'?'Объясни этот фрагмент и уточни, что нужно проверить.':hint)
  }
  if(a==='memo'){
   const m=ctx.memos.personal().find(x=>x.id===v)
   if(!m)return notice('Памятка недоступна.')
   return tipChat('memo',v,m.title,[...m.steps,'Проверка — '+m.check].join('\n'),hint)
  }
  if(a==='skill'||a==='deepen'){
   const d=summary().rows.find(x=>x.id===v)
   if(!d)return notice('Навык недоступен.')
   const prompt=a==='skill'?hint:'Дай задачу на уровень сложнее и предложи критерии проверки. Дождись моего решения.'
   return tipChat('skill',v,'Тренировка · '+d.title,'Роль — '+s.thread.role+'\n'+d.description+'\nСамостоятельных решений — '+d.solo,prompt)
  }
  if(a==='course'){
   const item=courseRows().find(x=>x.id===v)
   if(!item)return notice('Перейдите в раздел обучения, чтобы проверить прогресс.')
   return tipChat('course',v,item.title,item.goal,item.completed?'Дай новую самостоятельную задачу на тот же навык. Покажи критерии, а решение предложи только после моей попытки.':hint)
  }
  if(a==='lesson'){
   const d=summary().recent.find(x=>x.id===v)
   if(!d)return notice('Урок недоступен.')
   if(d.lesson.private)return action('ln-resume',d.id)
   return tipChat('lesson',v,d.lesson.title,d.lesson.steps.map(x=>x.title).join('\n'),hint)
  }
  if(a==='context'){
   appId=v
   const x=integrations.find(x=>x.id===v)
   const notes=s.state.notes.filter(n=>!isReference(n,s.state.notes))
   const pins=r.pins?.['app:'+v]
   const pinned=n=>Array.isArray(pins)&&pins.includes(n.id)
   const node=n=>card(n.title,`<p>${e(n.text.slice(0,120))}</p>${line(b('note','В чат',n.id,true),b('pin',pinned(n)?'Отвязать':'Связать',n.id))}`)
   return modal(x?.title||'Общая память',`<div class="hm"><p>${e(x?.description||'Материалы отдела')} · ${e(s.thread.role)}</p>${line(btn('choose-app','Открыть чат в этом контексте','','primary',v),v?btn('test-app','Пример','BookOpen','button',v):'')}<h3>Добавить свою заметку в новый черновик</h3><small>Только по выбору. Вложения не переносятся.</small><p>Связь хранится в этом профиле. В чат попадёт только выбранный текст.</p>${branches('Связанные записи',notes.filter(pinned).map(node))}${notes.some(n=>!pinned(n))?fold('Остальные записи',grid(...notes.filter(n=>!pinned(n)).map(node))):notes.length?'':'Пока нет личных записей.'}${link('notes','Все закладки')}</div>`)
  }
  if(a==='pin'){
   if(!s.state.notes.some(n=>n.id===v&&!isReference(n,s.state.notes)))return notice('Заметка уже недоступна.')
   const k='app:'+appId
   if(!r.pins||typeof r.pins!=='object'||Array.isArray(r.pins))r.pins={}
   const ids=new Set(Array.isArray(r.pins[k])?r.pins[k]:[])
   if(ids.has(v))ids.delete(v);else ids.add(v)
   r.pins[k]=Array.from(ids)
   save(r);return act('context',appId)
  }
  if(a==='note'){
   const n=s.state.notes.find(n=>n.id===v&&!isReference(n,s.state.notes)),q=$('#question')?.value||''
   if(!n)return notice('Запись недоступна.')
   if(n.text.length+q.length+n.title.length>1150)return notice('Слишком много текста. Сократите заметку или вопрос.')
   return chat(n.title,n.text,q||hint,appId)
  }
  if(a==='day'&&dayOffset(v,0)){day=v;return render()}
  if(a==='adjust'){
   const t=r.tasks.find(x=>x.id===v)
   if(!t)return notice('Задача недоступна.')
   return modal('Изменить задачу',form('task',input('text','Задача или ТЗ',800,t.text)+grid(input('minutes','Время, минут',4,t.minutes,'type="number" min="5" max="1440" required'),input('day','Перенести на',10,t.day,'type="date" min="0001-01-01" max="9999-12-31" required')),'Сохранить задачу',v))
  }
  if(a==='done'||a==='plan'){
   const t=r.tasks.find(x=>x.id===v)
   if(!t)return notice('Задача больше недоступна.')
   if(a==='done'){t.done=!t.done;save(r);return render()}
   const route=routeFor(t.text)
   const check=Math.max(2,Math.round(t.minutes*(route?.[1].includes('подсчётом') ? .3 : .2)))
   return modal('План · '+t.minutes+' минут',`<div class="hm"><p>${e(t.text)}</p><p>${t.minutes-check} мин · ${t.minutes<=15?'Ограничьтесь одним примером. ':''}${route?.[0]||'Проверьте образец, затем повторите на остальном объёме.'}</p><p>${check} мин · ${route?.[1]||'Проверьте обязательные условия и одну ошибку на границе.'}</p>${line(b('task-brief','Открыть как ТЗ',v,true),b('task-chat','Разобрать с наставником',v))}</div>`)
  }
  if(a==='task-chat'){
   const t=r.tasks.find(x=>x.id===v)
   if(!t)return notice('Задача больше недоступна.')
   return chat('План на '+t.minutes+' мин',t.text,'Предложи короткий порядок с проверкой качества. '+({short:'Отвечай кратко.',step:'Приведи пример каждого шага.'}[r.voice]||''))
  }
  return board.act(a,v)
 }
 async function submit(f){
  const fd=new FormData(f),d=Object.fromEntries(fd),r=read()
  const error=f.querySelector('.hm-error')
  if(f.dataset.sending)return
  f.dataset.sending='yes'
  try{
   if(Object.values(d).some(x=>riskReason(x)||x&&!x.trim()))throw Error('Проверьте поля и уберите закрытые данные.')
   if(f.dataset.hub==='solve')return plan.submit(f,d)
   if(f.dataset.hub==='effect'){
    const prev=r.impacts.find(x=>x.id===f.dataset.id&&x.portal===portalPane)
    if(f.dataset.id&&!prev)throw Error('Замер уже удалён. Откройте список заново.')
    if(!prev&&r.impacts.length>=100)throw Error('Сохранено 100 замеров. Удалите ненужный замер.')
    const row={...measure(d),at:Date.now(),portal:portalPane,id:prev?.id||crypto.randomUUID()}
    r.impacts=[row,...r.impacts.filter(x=>x!==prev)]
    $('#dialog').close()
   }
   else if(f.dataset.hub==='style'){r.style=d.style;r.voice=d.voice}
   else if(f.dataset.hub==='task'){
    const minutes=Number(d.minutes)
    if(!Number.isInteger(minutes)||minutes<5||minutes>1440)throw Error('Укажите от 5 до 1440 минут.')
    if(f.dataset.id){
      const t=r.tasks.find(x=>x.id===f.dataset.id)
      if(!t||!dayOffset(d.day,0))throw Error('Проверьте дату и наличие задачи.')
      day=d.day
      Object.assign(t,{text:d.text.trim(),minutes,day})
      $('#dialog').close()
     }else r.tasks.push({text:d.text.trim(),minutes,id:crypto.randomUUID(),day})}
   else return await board.submit(f,d,fd)
   save(r);render()
  }catch(err){error.textContent=err.message}finally{delete f.dataset.sending}
 }
 document.addEventListener('change',ev=>{if(ev.target.id==='hm-day'&&dayOffset(ev.target.value,0)){day=ev.target.value;render()}})
 return {before,act,submit,sync(){focusTip();board.sync();syncFeed();const root=$('#portal-ideas');if(root?.parentElement.nextElementSibling)root.parentElement.nextElementSibling.hidden=portalPane},cancel}
}
