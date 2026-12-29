import {demoCards,saveDemo,visibleVolunteers,directory,offerForm,freshness,reviewForm} from './catalog-ui.mjs'
import {e} from './views.mjs'
import {button as b,link,line,grid,card,input,select,form,date,searchBox} from './panels.mjs'
import {responseMatch,assignedOn,checkAttempt,inMyWork,guideFor,skillsList,skillMatch,sections,obstacles} from './team-rules.mjs'

const levelError='Пока не хватает уровня по одному из навыков. Отклик не отправлен.'
const levelsFor=(p,values)=>Object.fromEntries(p.tags.map((t,i)=>[t,Number(values['s'+i])]))
const kinds={project:'Проект',lesson:'Урок из опыта',brief:'Главное ТЗ',help:'Заявка на помощь',skill:'Обязательный навык'}
const levels=['Нет опыта','С подсказкой','Самостоятельно','Могу обучить']
const roles={student:'Сотрудник',colleague:'Коллега',lead:'Руководитель',admin:'Администратор'}
const check=(key,value,title)=>`<label class="hm-tick"><input type="checkbox" name="${key}" value="${e(value)}">${e(title)}</label>`
const target=k=>['brief','skill'].includes(k)
const guide=p=>guideFor(p.body).map(([t,v])=>`<p><b>${t}</b><br>${e(v)}</p>`).join('')
const confirm=`<label class="hm-tick"><input type="checkbox" name="confirmed" required>Проверил текст и аудиторию. Только обезличенные данные.</label>`
export function office({s,post,notice,modal,render,serverMode,chat}){
 let data,scope='',as='student',error='',filter='people',days=7,analysis,known='',busy=false,seq=0
 const key=()=>[s.thread.dept,s.account?.id,as].join('|')
 const call=async(action,args={})=>{
  if(data?.localCards&&!s.account&&['volunteer','unlist','flag','verify'].includes(action))return saveDemo(data,action,args)
  const result=await post('board',{...args,action,dept:s.thread.dept,...(!s.account?{as}:{})})
  return s.account?result:demoCards(result)
 }
 globalThis.document?.addEventListener('change',ev=>{
  const root=ev.target.closest?.('.hm-directory')
  if(!root||!data?.volunteers)return
  root.querySelector('#hm-volunteers').innerHTML=visibleVolunteers(data,root.querySelector('[name="find-tag"]').value,Number(root.querySelector('[name="find-level"]').value))
 })
 const find=id=>data?.rows.find(x=>x.id===id)
 const inbox=()=>data?.rows.filter(x=>inMyWork(x,data.id))||[]
 const pending=()=>data?.rows.filter(x=>x.dueNow||x.kind==='help'&&x.author!==data.id&&!x.closed&&!x.mine.hidden&&!x.mine.when)||[]
 function assignments(day){
  if(!serverMode)return ''
  if(error)return 'Прежний каталог · '+e(error)
  if(!data)return 'Проверяем назначения из прежнего каталога…'
  const now=new Date(),today=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
  const assigned=assignedOn(data.rows,day,today)
  if(!assigned.length)return ''
  return '<strong>Обязательные задания из прежнего каталога · '+assigned.length+'</strong>'+assigned.map(p=>{
   const due=p.due?p.due.split('-').reverse().join('.'):''
   const status=!due?'Без срока':p.due<today?'Просрочено · '+due:p.due===today?'Сегодня':'До '+due
   return b('start',status+' · '+p.title,p.id)
  }).join('')
 }
 function syncDay(){
  const target=document.querySelector('#hm-assigned')
  if(target)target.innerHTML=assignments(target.dataset.day)
 }
 function badge(){
  const n=pending().length
  const a=document.querySelector('.sidebar a[href="#projects"]')
  if(a){a.querySelector('small')?.remove();if(n)a.insertAdjacentHTML('beforeend',`<small aria-label="Уведомлений из прежнего каталога">${n}</small>`)}
  const token=pending().map(x=>x.id).join()
  if(token&&token!==known)notice('Прежний каталог · новых заявок и назначений — '+n)
  known=token
 }
 async function refresh(silent=false){
  if(!serverMode||busy)return
  const request=++seq,id=key()
  try{
   const next=await call('list')
   if(id!==key()||request!==seq)return
   const changed=error||JSON.stringify(next.rows)!==JSON.stringify(data?.rows)||JSON.stringify(next.volunteers)!==JSON.stringify(data?.volunteers)
   data=next;error='';syncDay()
   const audience=document.getElementById('hm-audience')
   if(audience)audience.textContent=next.lead?'свой отдел':'свои отметки'
   if(changed&&!document.querySelector('[data-hm-search]')?.value&&s.page==='projects'&&!document.querySelector('dialog[open]'))render()
   badge()
  }catch{if(request!==seq)return;error='Нет связи с каталогом. Отправка недоступна. Проверьте локальный сервер.';syncDay();if(!silent&&s.page==='projects')render()}
 }
 let trendSeq=0,trendLoading=false,trendError='',lastPage=''
 async function calculate(){
  const request=++trendSeq,owner=key()
  trendLoading=true;trendError=''
  try{
   const next=await call('trends',{days})
   if(request===trendSeq&&owner===key())analysis=next
  }catch{if(request===trendSeq)trendError='Нет связи с журналом. Повторите расчёт после подключения.'}
  finally{
   if(request===trendSeq){
    trendLoading=false
    const box=document.getElementById('hm-analysis')
    if(box&&owner===key())box.innerHTML=results()
   }
  }
 }
 function scopeCheck(){
  if(scope!==key()){trendSeq++;trendLoading=false;analysis=null;trendError='';data=null;known='';lastPage=''}
 }
 function sync(){
  if(scope!==key()){scope=key();data=null;analysis=null;known='';error='';syncDay();refresh()}
  badge()
  const entering=s.page==='ideas'&&lastPage!=='ideas'
  lastPage=s.page
  if(serverMode&&entering&&!trendLoading)calculate()
 }
 if(serverMode)setInterval(()=>{if(!document.hidden&&!document.querySelector('dialog[open]'))refresh(true)},45000)
 function compose(k,preset=''){
  const to=target(k),lesson=k==='lesson'
  const maker=Array.from(document.querySelectorAll('[data-tc^="maker-"]')).map(x=>x.value)
  modal(kinds[k],form('publish',
   `<p>${to?'Урок будет виден выбранным сотрудникам и вам.':lesson?'После проверки администратором урок доступен всей команде.':'Публикация для всего офиса. Не добавляйте закрытые документы.'}</p>`+
   input('title','Название',160,lesson?maker[0]||'':'')+
   input('body',k==='project'?'ТЗ проекта · цель, функции, вход, действия, результат':k==='brief'?'Что готовится и зачем':lesson?'Пример, ошибка и способ проверки':'Задача и ожидаемый результат',8000,lesson?maker.slice(1,6).join('\n'):'')+
   (k==='project'?b('preview','Собрать гайд из ТЗ')+'<div id="hm-preview"></div>':'')+
   (k==='help'?`<small>Подбор по ключевым словам. Проверьте и отметьте обязательные навыки.</small>${b('detect','Подобрать по описанию')}<div class="hm-tags">${skillsList.map(t=>check('tags',t,t)).join('')}</div>${select('level','Минимум для каждого навыка',{1:levels[1],2:levels[2],3:levels[3]},2)}`:'')+
   (to||lesson?input('expect',lesson?'Самостоятельная практика и критерий':'Что сотрудник должен попробовать и проверить',500,lesson?maker[6]||'':''):'')+
   (to?`<fieldset><legend>Получатели</legend>${line(b("audience","Выбрать всех","yes"),b("audience","Снять выбор","no"))}${data.users.map(id=>check('to',id,data.demo?roles[id]+' · '+id:id)).join('')}</fieldset>${input('due','Срок, если есть',10,'','type="date"')}${select('interval','Повтор после прочтения в открытом портале',{0:'Один раз',1:'Ежедневно',3:'Раз в три дня',7:'Раз в неделю'},0)}`:'')+
   confirm,lesson&&!data.admin?'На проверку':'Опубликовать',k))
  if(k==='help'){
   const f=document.querySelector('form[data-hub="publish"]')
   const tags=Array.from(f.querySelectorAll('[name=tags]'))
   for(const box of tags)if(preset&&box.value===preset){box.checked=true;box.dataset.manual='yes'}
   for(const box of tags)box.addEventListener('change',()=>{box.dataset.manual='yes'})
   for(const input of [f.elements.title,f.elements.body])input.addEventListener('input',()=>{
    const match=skillMatch(f.elements.title.value+' '+f.elements.body.value)
    for(const box of tags)if(!box.dataset.manual)box.checked=match.includes(box.value)
   })
  }
 }
 function page(){
  const heading='<h1>Коллеги и практикум</h1>'
  if(!serverMode)return heading+'Общие проекты и поручения доступны при запуске сервера.'
  if(error||!data)return heading+(error||'Получаем список…')+b('refresh','Обновить')
  const rows=data.rows.filter(p=>filter==='inbox'?inMyWork(p,data.id):(filter==='all'?!p.mine.hidden:filter===p.kind))
  const tools=line('<a href="#office">Открыть проекты, уроки и заявки →</a>',b('refresh','Обновить'))
  const buttons={all:'Все',inbox:'Мои задания',project:'Проекты',lesson:'Уроки коллег',brief:'Главное ТЗ',help:'Заявки на помощь',people:'Кто может помочь',skill:'Обязательные навыки'}
  const count=id=>id==='people'?(data.volunteers?.length||0):id==='inbox'?inbox().length:data.rows.filter(p=>id==='all'?!p.mine.hidden:p.kind===id).length
  const filters=`<div class="subnav" role="group" aria-label="Разделы каталога">${Object.entries(buttons).map(([id,title])=>`<button data-act="hub-filter" data-value="${id}" aria-pressed="${filter===id}">${title} <small>${count(id)}</small></button>`).join('')}</div>`
  const demo=data.demo?`<details class="office-role"><summary>Учебная роль · ${roles[data.id]||'Демо'}</summary>${line(...Object.entries(roles).map(([id,title])=>b('role',title,id,id===data.id)))}<small>Только тестовые данные. Записи общие на этом демосервере. Битрикс и внешние уведомления отключены.</small></details>`:''
  return `<div class="hm-title">${heading}${demo}</div><p>Здесь доступны добровольные карточки коллег и материалы прежнего учебного каталога. Новые публикации и назначения собраны в разделе «Проекты и поручения».</p>${tools}${filters}`+
  (filter==='people'?directory(data):rows.length?'<div data-hm-list>'+searchBox('Поиск по названию, тексту и навыкам')+grid(...rows.map(p=>boardCard(p,data)))+'</div>':(filter==='inbox'?'<p>В прежнем каталоге нет незавершённых назначений или открытых заявок для вас.</p>':'<div class="catalog-empty"><b>Публикаций пока нет</b><p>Выберите другой раздел или добавьте первый материал.</p></div>'))
 }
 async function send(action,args={}){
  if(busy)return
  busy=true;seq++
  const requestScope=key()
  try{
   const next=await call(action,args)
   if(requestScope!==key())return
   if(action==='signal'){trendSeq++;trendLoading=false;trendError='';analysis=next}
   else data=next
   error='';document.querySelector('#dialog').close()
   if(action==='publish'){
     filter='all'
     notice(args.kind==='lesson'&&!next.admin?'Урок отправлен на проверку.':'Опубликовано в каталоге.')
    }
   render()
   return true
  }finally{busy=false;if(requestScope!==key())refresh()}
 }
 async function act(a,v){
  if(a==='refresh')return refresh()
  if(a==='role'&&!s.account){as=v;filter='all';render();return}
  if(a==='offer'&&data?.volunteers)return modal('Мои навыки для коллег',offerForm(data))
  if(a==='unlist'&&data?.volunteers){
   if(globalThis.confirm('Убрать вашу карточку из поиска коллег? Прежние отклики останутся в заявках.'))return send('unlist',{confirmed:true})
   return
  }
  if(a==='invite-skill'&&data?.lead&&skillsList.includes(v))return compose('help',v)
  if(a==='filter'){filter=v;return render()}
  if(a==='new'){if(!data)return notice('Каталог недоступен. Проверьте сервер.');return compose(v)}
  if(a==='audience'){
   for(const box of document.querySelectorAll('form[data-hub="publish"] [name="to"]'))box.checked=v==='yes'
   return
  }
  if(a==='detect'||a==='preview'){
   const f=document.querySelector('form[data-hub="publish"]'),body=f.elements.body.value.trim()
   if(!body)return notice('Введите описание.')
   if(a==='preview'){document.querySelector('#hm-preview').innerHTML=guide({body});return}
   const tags=skillMatch(body)
   for(const box of f.querySelectorAll('[name=tags]'))if(tags.includes(box.value))box.checked=true
   return notice(tags.length?'Проверьте предложенные навыки.':'Нет уверенных совпадений. Выберите вручную.')
  }
  if(a==='period'){days=Number(v);analysis=null;const pending=calculate();render();return pending}
  const [id,member]=v.split('|'),p=find(id)
  if(!p)return
  if(a==='flag'||a==='verify'&&p.author===data.id)return modal(a==='flag'?'Сообщить об устаревшем шаге':'Проверка инструкции',reviewForm(p,data,a))
  if(a==='guide-chat')return chat(p.title,p.body,'Подготовь гайд для первого запуска по этому ТЗ. Раздели цель, необходимые данные, шаги, пример и проверку результата. Неизвестные кнопки и права вынеси в вопросы автору. Дай короткое задание для самопроверки.')
  if(a==='chat')return chat(p.title,p.body+(p.expect?'\nЗадание: '+p.expect:''),'Научи меня выполнить первый шаг. Как проверить результат?')
  if(a==='guide'||a==='start'||a==='study'){
   const assigned=a==='start'
   const exercise=form('attempt',
    '<small>Сделайте пробную попытку на обезличенном примере. Ответ останется в этой форме. '+(assigned?'Автор увидит только отметку и время.':'Отметка в журнал не передаётся.')+'</small>'+
    input('try','1. Что вы сделали на своём примере?',400)+input('verify','2. Что получилось и с чем вы это сверили?',400)+
    '<label class="hm-tick"><input name="confirmed" type="checkbox" required>Сверил результат с условием автора на другом примере</label>',
    assigned?'Завершить самопроверку':'Проверить заполнение',id)
   if(assigned&&!await send('start',{id}))return
   return modal(p.title,`<div class="hm"><small>${a==='guide'?'Разбор по строкам ТЗ · без внешней модели':assigned?'Обязательный мини-урок':'Урок из опыта'}</small>${a==='guide'?guide(p):''}<details ${a!=='guide'?'open':''}><summary>Условия автора</summary><p class="hm-pre">${e(p.body)}</p></details>${card('Попробуйте самостоятельно',e(p.expect||'Повторите действия на одном учебном примере. Сравните результат с ТЗ. Какое условие осталось непроверенным?'))}${line(a==='guide'?b('guide-chat','Подготовить запрос на гайд',id):'',b('chat','Уточнить в чате',id))}${exercise}</div>`)
  }
  if(a==='apply'){
   modal('Проверка соответствия',form('respond',card(p.title,'<p class="hm-pre">'+e(p.body)+'</p>')+`<p>Нужны все навыки на уровне «${levels[p.level]}» или выше. Это самооценка, окончательное решение у автора.</p>`+p.tags.map((t,i)=>select('s'+i,t,levels,0)).join('')+'<p data-match role="status"></p>'+check('free','yes','Помогу в свободное время')+input('when','Когда сможете начать?',100)+confirm,'Предложить помощь',id))
   const f=document.querySelector('form[data-hub="respond"]')
   const update=()=>{
    const d=Object.fromEntries(new FormData(f))
    const result=responseMatch(p,levelsFor(p,d),d.when)
    const error=f.querySelector('.hm-error')
    if(!result.missing.length&&error.textContent===levelError)error.textContent=''
    f.querySelector('[data-match]').textContent=result.text
   }
   f.elements.when.addEventListener('input',update)
   f.addEventListener('change',update)
   update()
   return
  }
  if(['approve','hide','accept'].includes(a))return send(a,{id,member,confirmed:true})
 }
 async function submit(f,d,fd){
  const id=f.dataset.id
  if(['volunteer','flag','verify'].includes(f.dataset.hub)){
   if(!data?.volunteers||!d.confirmed)throw Error('Проверьте доступ и подтвердите действие.')
   if(f.dataset.hub==='volunteer'){
    const values=Object.fromEntries(skillsList.map((t,i)=>[t,Number(d['s'+i])]))
    if(data.id!==id||!Object.values(values).some(x=>x>0))throw Error('Проверьте профиль и укажите хотя бы один навык.')
    return send('volunteer',{values:{...values,when:d.when},confirmed:true})
   }
   return send(f.dataset.hub,{id,reason:d.reason,version:d.version,confirmed:true})
  }
  if(f.dataset.hub==='attempt'){
   const p=find(id)
   if(!p)throw Error('Обновите каталог и откройте урок ещё раз.')
   const issue=checkAttempt(d)
   if(issue)throw Error(issue)
   if(target(p.kind))return send('finish',{id,confirmed:true})
   f.querySelector('.hm-error').textContent=''
   let result=f.querySelector('output')
   if(!result){result=document.createElement('output');f.append(result)}
   result.textContent='Вы описали действие и проверку. Содержание не оценивается автоматически. Сможете повторить при другом условии?'
   return
  }
  if(f.dataset.hub==='signal')return send('signal',{days,section:d.section,kind:d.kind,confirmed:true})
  if(f.dataset.hub==='publish'){
   const tags=fd.getAll('tags'),to=fd.getAll('to')
   if(id==='help'&&!tags.length||target(id)&&!to.length)throw Error('Отметьте обязательные навыки или получателей.')
   return send('publish',{...d,kind:id,to,tags,level:Number(d.level),interval:Number(d.interval),confirmed:!!d.confirmed})
  }
  const p=find(id)
  if(!p||p.kind!=='help'||p.closed)throw Error('Заявка больше недоступна. Обновите каталог.')
  const ls=levelsFor(p,d)
  if(responseMatch(p,ls,d.when).missing.length)throw Error(levelError)
  return send('respond',{id,levels:ls,when:d.when,free:!!d.free,confirmed:!!d.confirmed})
 }
 function results(){
  if(trendLoading)return '<p>Пересчитываем отметки…</p>'
  if(trendError)return '<p>'+trendError+'</p>'
  if(!analysis)return '<p>Для пересчёта выберите период.</p>'
  const proposal={lost:'Вынести частое действие ближе к началу сценария. Проверить, быстрее ли его находят.',repeat:'Проверить, можно ли заменить повтор шаблоном или автоматизацией.',error:'Воспроизвести ошибку и добавить проверку до отправки.',missing:'Дать короткий пример у проблемного шага.'}
  const actions={lost:'Сравнить время поиска действия до и после изменения.',repeat:'Измерить число ручных шагов и сверить итог на том же примере.',error:'Повторить случай с ошибкой и один корректный случай.',missing:'Дать новичку повторить шаг без помощи.'}
  const repeated=analysis.rows.filter(r=>r.count>=2)
  return `<p>Журнал препятствий · ${date(analysis.from)} — ${date(analysis.now)}</p>
  ${analysis.rows.map(r=>`<p>${sections[r.section]} · ${obstacles[r.kind]} · отметок ${r.count}, участников ${r.people}</p>`).join('')||'Нет отметок за период.'}
  <details open><summary>Идеи для портала · без автоматических правок</summary>
  ${repeated.map(r=>card(sections[r.section]+' · '+obstacles[r.kind],`<small>Отметок ${r.count} · участников ${r.people}. ${r.people===1?'Опыт одного человека. Проверьте на других сотрудниках.':''}</small><p>${proposal[r.kind]}</p><b>Как проверить</b><p>${actions[r.kind]}</p>`+b('effect-start','Замерить эффект',r.section+'|'+r.kind))).join('')||'Пока нет повторов.'}</details>`
 }
 function ideas(){
  return card('Проблемы в портале',!serverMode?'Для сводки нужен сервер.':`<small>Только явные отметки без текста чатов · <span id="hm-audience">${data?(data.lead?'свой отдел':'свои отметки'):'проверяем доступ'}</span>. Пересчёт при входе и выборе периода.</small>`+line(...[7,30,90].map(x=>b('period',x+' дней',x,x===days)))+
   `<div id="hm-analysis" aria-live="polite">${results()}</div>`+
   `<details><summary>Будущие расширения портала · отключены</summary><p>Здесь планируется просмотр предложений ИИ по новым функциям. Доступа к коду и общей памяти нет. Для запуска нужно согласовать права, изолированную проверку и откат.</p></details><details><summary>Отметить затруднение</summary>${form('signal',select('section','Раздел',sections)+select('kind','Что произошло',obstacles)+'<small>Будут записаны раздел, причина, время и идентификатор участника. Видно руководству отдела.</small>','Записать и пересчитать')}</details>`)
 }
 async function publications(){
  const owner=key(),result=await call('list')
  if(owner!==key())throw Error('Профиль сменился.')
  return result.rows.filter(p=>p.assigned&&!p.pending&&['lesson','project'].includes(p.kind))
 }
 async function openPublication(id){
  const owner=key(),next=await call('list')
  if(owner!==key()||!document.querySelector('#dialog[open] #hm-find'))return
  const p=next.rows.find(x=>x.id===id&&x.assigned&&!x.pending&&['project','lesson'].includes(x.kind))
  if(!p)throw Error('Изменились права.')
  data=next
  return act(p.kind==='project'?'guide':'study',id)
 }
 return {page,act,submit,sync,scopeCheck,ideas,pending,assignments,publications,openPublication}
}
export function boardCard(p,data){
  const mine=p.author===data.id
  let actions=b('chat','Разобрать с наставником',p.id)
  if(p.kind==='lesson'&&!p.pending)actions=b('study','Пройти урок из опыта',p.id,true)+actions
 if(p.kind==='project')actions=b('guide','Как пользоваться проектом',p.id,true)+actions
  if(p.pending&&data.admin)actions+=b('approve','Одобрить урок',p.id)
  let info=p.expect?`<p><b>Практика</b> · ${e(p.expect)}</p>`:''
  if(target(p.kind)&&p.assigned){
   info+=p.mine.done?'Отмечено сотрудником · '+date(p.mine.done):p.dueNow?'Обязательный мини-урок · напоминание':'В процессе · завершите самопроверку'
   if(!p.mine.done)actions=b('start',p.mine.started?'Продолжить':'Пройти мини-урок',p.id,true)+actions
  }
  if(mine&&target(p.kind))info+=`<details><summary>Получатели · самопроверка</summary>${p.to.map(id=>{const x=p.status[id];return `<p>${e(id)} · ${x?.done?'отметил выполнение '+date(x.done)+' · с открытия прошло '+Math.max(1,Math.ceil((x.done-x.started)/60000))+' мин (включая перерывы)':x?.started?'начал '+date(x.started):'назначено'}</p>`}).join('')}<small>Время между отметками не доказывает уровень навыка.</small></details>`
  if(p.kind==='help'){
   info+=`<p>${p.tags.map(e).join(' · ')} — ${levels[p.level]}</p>`
   if(mine&&!p.closed)info+=Object.entries(p.status).filter(([,r])=>r.when).map(([id,r])=>`<p>${e(id)} · ${r.free?'Помогу в свободное время · ':''}${e(r.when)}<br>${r.levels.map((v,i)=>e(p.tags[i])+' — '+levels[v]).join(', ')}</p>${b('accept','Подтвердить и собрать черновик Битрикса',p.id+'|'+id)}`).join('')
   if(!mine&&!p.closed)actions+=p.mine.when?`<strong>${p.mine.free?'Помогу в свободное время · ':''}${e(p.mine.when)}</strong>`:b('apply','Проверить навыки',p.id,true)+(p.mine.hidden?'':b('hide','× Пропустить',p.id))
   if(p.closed)info+=p.task?card('Битрикс · тестовый черновик',`Постановщик и наблюдатель — ${e(p.task.creator)}. Исполнитель — ${e(p.task.responsible)}. Начало — ${e(p.task.when)}. Внешней отправки нет.`):'Исполнитель выбран'
  }
  return card(p.title,`<small>${kinds[p.kind]} · ${e(p.author)} · ${date(p.at)} ${p.due?' · до '+e(p.due):''} ${p.pending?'· на проверке':''}</small><details><summary>Описание и условия</summary><p class="hm-pre">${e(p.body)}</p></details>${freshness(p,data)}${info}${line(actions)}`)
 }
