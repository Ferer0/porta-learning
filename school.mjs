// Уроки первого выпуска в общем портале. Профиль, окно и копирование принадлежат порталу.
import { lessons,grade,hintFor } from './core.mjs'
import { storageKey,readProgress,emptyAttempt,getLesson,recommended,findLessons } from './state.mjs'
import { home,catalog,saved,progress,sharing,integrations,sidebar,header } from './home.mjs'
import { study,comparison } from './study.mjs'
import { escapeText as e,meta,action as button } from './ui.mjs'
import { simulate,sampleRows,labels } from './rules.mjs'
import { localReferences } from './memory.mjs'
import { riskReason } from './privacy.mjs'

const pages={home,catalog,saved,progress,share:sharing,integrations}
const terms={
 'first-day':['Доступ','Задача','Черновик'],automation:['Остаток','Равенство','Ошибки'],
 'prompt-writing':['Задача','Запрос','Порядок'],'product-check':['Состав','Свойства','Числа'],
 'data-privacy':['Контакты','Вложения','Факты'],'product-data':['Артикул','Количество','Поставщик']
}
const el=id=>document.getElementById('sc-'+id)
const dialog=()=>document.getElementById('dialog')
const main=()=>document.getElementById('content')
const blankDraft=()=>({title:'',steps:'',check:''})
const issue=d=>Object.values(d).map(x=>riskReason(x)).find(Boolean)||riskReason(Object.values(d).join(' '))
const canReview=(row,lesson)=>row.reviewed&&grade(lesson,row.answers).passed
const path=id=>'#school/lesson/'+id
const boardButton=(tab,label)=>button('board',label,null,'secondary','data-value="'+tab+'"')
export const classKey=s=>storageKey+':school:'+JSON.stringify([s.account?.progressId||s.account?.id||'local',s.thread.dept,s.thread.role])
export function schoolRoute(hash){
 const [first,second,third,extra]=hash.replace(/^#/u,'').split('/')
 // #share принадлежит современным памяткам. Старая форма открывается по #school/share.
 if(first!=='school'&&!['home','lesson','catalog','progress','saved','integrations'].includes(first))return null
 const [name,id]=first==='school'?[second||'home',third]:[first,second]
 if(name==='lesson'&&getLesson(id)&&!extra)return {name,id}
 return {name:Object.hasOwn(pages,name)?name:'home'}
}
export function schoolRecord(data){
 const raw=readProgress(JSON.stringify(data))
 if(issue(raw.draft))raw.draft=blankDraft()
 return raw
}
export function restoreRecord(raw){
 if(!raw||raw.length>64000)throw new TypeError('INVALID_RECORD')
 const value=JSON.parse(raw)
 if(!value||typeof value!=='object'||!Array.isArray(value.saved)||!value.progress||
    !lessons.some(l=>value.progress[l.id]?.version===l.version))throw new TypeError('INVALID_RECORD')
 return schoolRecord(value)
}
// Объединение не снимает отметки. У начатой попытки остаются её собственные ответы.
export function mergeSchool(current,incoming){
 const next=schoolRecord(current)
 for(const l of lessons){
  const a=next.progress[l.id],b=incoming.progress[l.id]
  if(!a.started&&b.started||b.completed&&!a.completed)next.progress[l.id]=b
 }
 next.saved=[...new Set([...next.saved,...incoming.saved])]
 if(!Object.values(current.progress).some(v=>v.started))next.recent=incoming.recent
 if(!Object.values(current.draft).some(Boolean)&&!issue(incoming.draft))next.draft={...incoming.draft}
 return next
}
function download(name,text,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export function nextCourse(state){
 const pending=lessons.filter(l=>!state.progress[l.id].completed)
 return pending.find(l=>l.id===state.recent&&state.progress[l.id].started)
  ||pending.find(l=>state.progress[l.id].started)
  ||pending.find(l=>l.id==='prompt-writing')||pending[0]
}
export function installSchool({s,storage,render,copy,post,notice,modal,serverMode}){
 let key='',state,lesson,screen,track,category,blocked='',previous=false,request=0,review='',preview='',proposal,lastSaved
 const vault=()=>storage||localStorage
 function invalidate(){
  request++;review='';preview='';proposal=null
 }
 function reset(){key='';state=null;lesson=null;invalidate()}
 function init(){
  const target=classKey(s)
  if(key===target&&state)return
  reset();key=target;state=readProgress();blocked='';previous=false;category='Все';lastSaved=null
  if(s.prefs.history)try{
   lastSaved=vault().getItem(key)
   if(lastSaved!==null)state=restoreRecord(lastSaved)
   previous=!s.account&&!!vault().getItem(storageKey)
  }catch{blocked='Запись недоступна или повреждена. Исходные данные не изменены.'}
  track=['automation','first-day'].includes(nextCourse(state)?.id)?nextCourse(state).id:'prompt-writing'
 }
 function persist(){
  if(!s.prefs.history||blocked||key!==classKey(s))return
  try{
   // Не затираем более новую попытку с тем же профилем в другой вкладке.
   const store=vault()
   if(store.getItem(key)!==lastSaved)blocked='Отметки изменены в другой вкладке. Скачайте свои отметки и объедините их после перезагрузки.'
   else{
    const raw=JSON.stringify(schoolRecord(state))
    store.setItem(key,raw);lastSaved=raw
   }
  }catch{blocked='Не удалось сохранить урок. Скачайте отметки в «Мой прогресс».'}
  if(blocked){
   notice(blocked)
   if(el('status')){el('status').textContent=blocked;el('status').hidden=false}
  }
 }
 function show(title,html){modal(title,`<div class="sc sc-pop">${html}</div>`)}
 function draw(id='',keep=false){
  if(s.page!=='school'||key!==classKey(s))return
  const top=main().scrollTop
  render()
  main().scrollTop=keep?top:0
  const node=el(id)||main()
  node.focus({preventScroll:true})
  if(id&&node!==main())node.scrollIntoView({block:'nearest'})
 }
 function nextLesson(){
  const pending=lessons.filter(l=>!state.progress[l.id].completed)
  if(!pending.length)return '<p>Все уроки пройдены. Выберите новый случай в проверке навыков.</p><a href="#proof">Перейти к проверке</a>'
  const next=nextCourse(state)
  const row=state.progress[next.id]
  const started=pending.filter(l=>state.progress[l.id].started)
  const resume=started.length>1?`<details><summary>Незавершённые уроки · ${started.length}</summary>${started.map(l=>`<p><a href="${path(l.id)}">${e(l.title)}</a></p>`).join('')}</details>`:''
  return `<p>Пройдено ${lessons.length-pending.length} из ${lessons.length} · ${row.started?'этап '+(row.page+1)+' из 4':'первый шаг'}</p><a class="button" href="${path(next.id)}">${row.started?'Продолжить':'Начать'} · ${e(next.title)}</a>${resume}`
 }
 function page(){
  init()
  const route=schoolRoute(location.hash)||{name:'home'}
  screen=route.name;lesson=getLesson(route.id)
  review=''
  if(lesson){
   const row=state.progress[lesson.id]
   if(!row.started||state.recent!==lesson.id){
    row.started=true;state.recent=lesson.id;persist()
   }
   if(['first-day','automation','prompt-writing'].includes(lesson.id))track=lesson.id
  }
  const body=lesson?study(lesson,state):pages[screen](state,screen==='home'?track:category)
  const warning=blocked?blocked+' Новые отметки доступны до перезагрузки.':!s.prefs.history?'История отключена. Результаты текущей работы доступны до перезагрузки.':''
  const personal=previous?button('old','Восстановить из первой версии','History','secondary'):''
  const transfer=`<section class="panel sc-data"><h2>Перенос отметок</h2>
   <p>Сохраняются этапы, ответы тестов и закладки уроков. В файл не входят памятки, тексты самостоятельных работ и проверки навыков ИИ.</p>
   <div class="actions">${button('export','Скачать отметки','Download')}${button('import','Загрузить отметки','FolderOpen','secondary')}${personal}</div></section>`
  return `<div class="sc sc-shell">${header()}${sidebar(screen,state)}
   <p id="sc-status" role="status" class="notice warn" ${warning?'':'hidden'}>${warning}</p>
   ${previous&&screen==='home'?`<div class="notice sc-old">В браузере есть запись первого выпуска. Можно добавить прежние отметки в текущий профиль. ${personal}</div>`:''}
   ${lesson?'':`<div class="hm hm-step"><strong>${({home:'Уроки и рабочие задачи',catalog:'Выбирайте по рабочей задаче',saved:'Здесь сохранены страницы уроков',progress:'Подтвердите результат на новой задаче',share:'Превратите приём в упражнение',integrations:'Проверьте доступ до работы с реальными данными'})[screen]}</strong>
   ${['progress','catalog'].includes(screen)?nextLesson():''}
   <div class="hm-line">${({
    home:'<a href="#ai">Проверить ответ</a>'+boardButton('todo','Обязательные уроки'),
    catalog:'<a href="#learn">Собрать свой маршрут</a>'+boardButton('all','Уроки команды'),
    saved:'<a href="#notes">Закладки из чатов</a>',
    progress:'<a href="#proof">Рабочая проба</a><a href="#skills">Карта навыков</a>',
    share:'<a href="#create">Собрать урок</a>'+boardButton('all','Общий каталог'),
    integrations:'<a href="#apps">Подключения и симулятор 1С</a>'
   })[screen]}</div></div>`}
   ${body}${screen==='progress'?transfer:''}
   <div class="sc-foot">${e(s.thread.role)} · ${s.account?'Данные этого сеанса':'Личный учебный маршрут'} · Самопроверка не меняет результаты проверки навыков ИИ.</div></div>`
 }
 function showMatches(query){
  el('matches').innerHTML=findLessons(query).map(l=>`<a href="${path(l.id)}" class="progress-row"><b>${e(l.title)}</b>${meta(l)}</a>`).join('')||'<p>Совпадений нет. Попробуйте другое слово.</p>'
 }
 function openSearch(){
  show('Поиск по урокам','<input type="search" id="sc-query" aria-label="Поиск по урокам" placeholder="Например, остаток или доступ" maxlength="120"><div id="sc-matches" aria-live="polite"></div>')
  showMatches('');el('query').focus()
 }
 function suggestions(){
  request++
  const form=el('lookup')
  const id=form.elements.section.value
  el('sources').textContent='';form.elements.query.value=''
  el('suggestions').innerHTML=terms[id].map(term=>button('term',term,null,'secondary compact',`data-value="${e(term)}"`)).join('')
 }
 function openMentor(){
  const pick=lesson||(screen==='home'?getLesson(track):recommended(state))
  const row=lesson&&state.progress[lesson.id]
  if(row?.page===3&&!row.completed)return show('Самостоятельная работа','<p>Завершите задание без подсказок. Можно вернуться на предыдущий шаг и повторить материал.</p>')
  show('Наставник по урокам',`<p>Поиск по учебным инструкциям без вызова ИИ. Используйте вымышленные данные.</p>
    <form id="sc-lookup"><label>Раздел<select name="section">${lessons.map(l=>`<option value="${l.id}" ${l.id===pick.id?'selected':''}>${e(l.title)}</option>`).join('')}</select></label>
    <label>Что нужно уточнить?<input name="query" type="search" maxlength="300" required placeholder="Ключевое слово"></label>
    <div id="sc-suggestions" class="actions"></div><button type="submit" class="btn primary">Найти в разделе</button></form>
    <div id="sc-sources" aria-live="polite"></div>`)
  suggestions();el('lookup').elements.query.focus()
 }
 async function lookup({section:sectionId,query}){
  if(!getLesson(sectionId)||!query?.trim())return notice('Введите слово для поиска.')
  if(riskReason(query)||/[<>\p{Cf}]/u.test(query))return notice('Уберите разметку и личные данные.')
  const id=++request,target=el('sources')
  target.textContent='Ищем в выбранном разделе…'
  let hits,remote=false
  if(serverMode)try{
   const result=await post('references',{dept:s.thread.dept,sectionId,query:query.trim()})
   if(Array.isArray(result.results)){hits=result.results;remote=true}
  }catch{}
  if(request!==id||!target.isConnected||!dialog().open||key!==classKey(s))return
  hits??=localReferences(sectionId,query)
  const list=hits.filter(x=>x.id?.startsWith(sectionId+'-')).slice(0,3).map(x=>`<article class="block blue"><h4>${e(x.title)} · v${e(x.version)}</h4><p>${e(x.excerpt)}</p></article>`).join('')
  target.innerHTML=`<p>${remote?'Локальная память SQLite':serverMode?'Сервер недоступен. Поиск в учебной базе браузера':'Учебная база в браузере'}</p>${list||'<p>Подходящей инструкции нет. Попробуйте другое слово.</p>'}
   <a class="btn secondary" href="${path(sectionId)}">Открыть урок</a>`
 }
 function draftPreview(){
  const {title,steps,check}=state.draft
  if(![title,steps,check].every(s=>s.trim()))return notice('Заполните все поля памятки.')
  if(issue(state.draft))return notice('Сначала уберите из памятки личные данные и секреты.')
  preview=JSON.stringify(state.draft)
  show('Проверьте памятку',`<div class="block preserve"><h3>${e(title)}</h3><p>${e(steps)}</p><h4>Проверка</h4><p>${e(check)}</p></div>
   <p>Проверьте, что нет внутренних данных. Файл останется на вашем устройстве.</p>
   <div class="actions">${button('close','Изменить',null,'secondary')}${button('download','Скачать .txt','Download')}</div>`)
 }
 function proposalView(raw,fromOld=false){
  const record=restoreRecord(raw)
  if(!fromOld)record.draft=blankDraft()
  const merged=mergeSchool(state,record)
  const done=x=>Object.values(x.progress).filter(v=>v.completed).length
  proposal={key,merged,fromOld}
  show('Объединить отметки?',`<p>Текущая должность — ${e(s.thread.role)}. Пройдено уроков — ${done(state)} → ${done(merged)}. Закладок — ${state.saved.length} → ${merged.saved.length}.</p>
  <p>Завершённые уроки и свой черновик сохранятся. ${fromOld?'Если поле памятки пусто, перенесётся и допустимый старый черновик. Исходная запись останется без изменений. Убедитесь, что она ваша.':''}</p>
  <div class="actions">${button('merge','Объединить','Check')}${button('close','Отмена',null,'secondary')}</div>`)
 }
 async function action(act,id){
  if(s.page!=='school'||key!==classKey(s))return
  if(act==='board'){
   if(!['todo','all'].includes(id))return
   delete s.portal.boardFocus
   s.portal.adminBoard={tab:id}
   location.hash='#office'
   return
  }
  const row=lesson&&state.progress[lesson.id]
  const pop=dialog().open
  if(act==='close')return dialog().close()
  if(act==='search')return openSearch()
  if(act==='mentor')return openMentor()
  if(act==='term'&&el('lookup')&&terms[el('lookup').elements.section.value].includes(id)){
   el('lookup').elements.query.value=id;return el('lookup').requestSubmit()
  }
  if(act==='help')return show('Как проходить уроки',`<h3>Выберите маршрут</h3><p>На главной доступны запрос к ИИ, первый рабочий день и автоматизация. В каталоге шесть уроков. Ctrl K открывает поиск.</p>
   <h3>Пройдите четыре шага</h3><p>Изучите метод и пример. На практике ответьте на вопросы. Затем выполните самостоятельное задание. На последнем этапе подсказки отключены.</p>
   <h3>Вернитесь к работе</h3><p>При включённой истории сохраняются этап, ответы теста и закладки. Самостоятельная работа и пробный запуск сбрасываются при выходе из задания. Для переноса используйте <a href="#school/progress">Мой прогресс</a>.</p>
   <h3>Быстрый доступ</h3><p>Если браузер поддерживает установку веб-приложения, откройте портал через локальный сервер и воспользуйтесь меню браузера.</p>`)
  if(act==='profile')return show('Профиль ученика',`<p>${e(s.account?.id||'Анна Волкова')} · ${e(s.thread.role)}</p>
    <p>${s.account?'Данные доступны в текущем сеансе.':'В учебном режиме профиль не защищён паролем. На общем компьютере используйте отдельный профиль браузера.'}</p>
    <div class="actions"><a class="btn secondary" href="#school/progress">Мой прогресс</a>${button('help','Помощь')}</div>`)
  if(act==='track'&&['automation','first-day','prompt-writing'].includes(id)){
   track=id;draw('',true);return main().querySelector('.switch [aria-pressed=true]')?.focus({preventScroll:true})
  }
  if(act==='filter'&&(id==='Все'||lessons.some(l=>l.topic===id))){
   category=id;draw('',true);return main().querySelector('.filters [aria-pressed=true]')?.focus({preventScroll:true})
  }
  if(act==='bookmark'&&getLesson(id)){
   const on=!state.saved.includes(id)
   state.saved=on?[...state.saved,id]:state.saved.filter(x=>x!==id)
   persist()
   if(screen==='saved')draw('',true)
   else{
    const b=main().querySelector(`[data-act="sc-bookmark"][data-value="${id}"]`)
    b.setAttribute('aria-pressed',String(on))
    b.title=(on?'Убрать из закладок':'В закладки')+' · '+getLesson(id).title
    b.setAttribute('aria-label',b.title)
    main().querySelector('.sc-nav').outerHTML=sidebar(screen,state)
   }
   if(!blocked)notice(on?'Урок добавлен в закладки':'Урок убран из закладок')
   return
  }
  if(act==='export')return download('Happy-Mentor-Lessons.json',JSON.stringify({...state,draft:blankDraft()}),'application/json')
  if(act==='import')return show('Перенести отметки',`<label>Файл с отметками уроков<input id="sc-file" type="file" accept=".json,application/json"></label>${button('load','Проверить файл','FolderOpen')}`)
  if(act==='old'||act==='load'){
   try{
    if(act==='old'&&previous&&!s.account)return proposalView(vault().getItem(storageKey),true)
    const file=el('file')?.files?.[0],start=key
    if(!file||file.size>64000)return notice('Выберите JSON с отметками до 64 КБ.')
    const raw=await file.text()
    if(dialog().open&&key===start&&el('file')?.files?.[0]===file)proposalView(raw)
   }catch{notice('Не удалось прочитать отметки. Текущие результаты сохранены.')}
   return
  }
  if(act==='merge'&&pop&&proposal?.key===key){
   state=proposal.merged
   if(proposal.fromOld)previous=false
   proposal=null;persist();dialog().close();return draw('',true)
  }
  if(screen==='share'){
   if(act==='clear-draft')return show('Удалить черновик?',`<p>Удалится только личный черновик из этого раздела.</p><div class="actions">${button('close','Отмена',null,'secondary')}${button('delete','Удалить')}</div>`)
   if(act==='delete'&&pop){state.draft=blankDraft();persist();dialog().close();return draw()}
   if(act==='download'&&pop&&preview===JSON.stringify(state.draft)&&!issue(state.draft)){
    const {title,steps,check}=state.draft
    return download('pamyatka.txt','\uFEFF'+title+'\n\n'+steps+'\n\nПроверка\n'+check,'text/plain;charset=utf-8')
   }
  }
  if(!row)return
  if(act==='hint'&&row.page===2&&!row.reviewed&&/^\d$/u.test(id)){
   const b=main().querySelector(`[data-act="sc-hint"][data-value="${id}"]`)
   if(!b||b.hidden)return
   const level=Number(b.dataset.level||0),p=document.createElement('p')
   p.textContent=hintFor(lesson,Number(id),level);b.nextElementSibling.append(p)
   b.dataset.level=String(level+1);b.textContent=level?'Показать критерий':'Показать действие'
   if(level>=2)b.hidden=true
   return
  }
  if(act==='copy')return copy(lesson.prompt)
  if(act==='restart')return show('Начать этот урок заново?',`<p>Сбросятся только ответы и отметка этого урока.</p><div class="actions">${button('close','Отмена',null,'secondary')}${button('confirm-restart','Начать заново')}</div>`)
  if(act==='confirm-restart'&&pop){dialog().close();state.progress[lesson.id]=emptyAttempt(lesson)}
  else if(act==='back')row.page=Math.max(0,row.page-1)
  else if(act==='next'&&row.page<3&&(row.page!==2||canReview(row,lesson)))row.page++
  else if(act==='retry'&&row.page===2&&!canReview(row,lesson))row.reviewed=false
  else return
  persist();draw()
 }
 function input(field){
  if(key!==classKey(s))return
  const form=field.form?.id
  if(field.id==='sc-query')return showMatches(field.value)
  if(form==='sc-lookup'){request++;el('sources').textContent='';if(field.name==='section')suggestions()}
  if(form==='sc-draft'&&Object.hasOwn(state.draft,field.name)){
   preview='';state.draft[field.name]=field.value
   const unsafe=issue(state.draft)
   if(el('privacy'))el('privacy').textContent=unsafe?'Уберите личные данные и секреты. Этот черновик не сохранён.':''
   if(!unsafe)persist()
  }
  if(form==='sc-quiz'&&lesson&&!state.progress[lesson.id].reviewed&&/^q\d+$/u.test(field.name)){
   state.progress[lesson.id].answers[Number(field.name.slice(1))]=Number(field.value);persist()
  }
  if(form==='sc-sim'||form==='sc-independent'){review='';el('comparison')?.replaceChildren();el('sim-result')?.replaceChildren()}
 }
 function submit(form,data){
  if(s.page!=='school'||key!==classKey(s)||!form.isConnected||!form.checkValidity())return
  if(form.id==='sc-lookup')return lookup(data)
  if(form.id==='sc-draft'&&screen==='share')return draftPreview()
  if(!lesson)return
  const row=state.progress[lesson.id]
  if(form.id==='sc-quiz'&&row.page===2&&!row.reviewed){
   row.answers=lesson.exercise.questions.map((_,n)=>Number(data['q'+n]))
   row.reviewed=true;persist();return draw('score',true)
  }
  if(row.page!==3||!canReview(row,lesson)||row.completed)return
  if(form.id==='sc-sim'&&lesson.id==='automation'){
   const manual=sampleRows.map((_,i)=>Number(data['s'+i]))
   const {results,passed}=simulate({op:data.op,bad:Number(data.bad)},manual)
   el('sim-result').innerHTML=`<div class="block ${passed?'green':'warn'}"><b>${passed?'Совпали все 7 строк':'Проверьте расхождения и повторите запуск'}</b>
    ${results.map((r,i)=>`<p>${sampleRows[i][0]} · ${labels[r.actual]} ${!r.manualOK?' · проверьте ручную метку':''}${!r.ruleOK?' · ошибка правила':''}</p>`).join('')}</div>`
   el('sim-result').scrollIntoView({block:'nearest'})
   if(!passed){review='';el('comparison').replaceChildren();return}
  }else if(form.id==='sc-independent'&&lesson.id!=='automation'){
   if(!data.work?.trim())return notice('Сначала напишите свой вариант.')
   if(riskReason(data.work))return notice('Уберите из текста личные данные и секреты.')
  }else if(form.id==='sc-confirm'&&review===lesson.id&&lesson.checklist.every((_,n)=>data['check'+n]==='on')){
   row.completed=true
   if(lesson.id==='first-day'&&!state.progress.automation.completed)track='automation'
   persist();return draw()
  }else return
  review=lesson.id
  el('comparison').innerHTML=comparison(lesson)
  if(form.id==='sc-independent')el('comparison').focus()
 }
 function overview(){
  init()
  return lessons.flatMap(l=>{
   const row=state.progress[l.id]
   return row.started?[{id:'course-'+l.id,title:l.title,goal:l.goal,completed:row.completed}]:[]
  })
 }
 return {page,action,input,submit,reset,openSearch,overview}
}
