import { icon } from './icons.mjs'
import { e } from './views.mjs'
import { callCore } from './portal-api.mjs'

const roles={employee:'Сотрудник',manager:'Руководитель',expert:'Эксперт',admin:'Администратор'}
const groups={study:'Обучение',team:'Команда',quality:'Контроль',system:'Система'}
const permissions={admin:'Администратор',manager:'Руководитель',leaders:'Руководитель или администратор',review:'Эксперт, руководитель или администратор',expert:'Эксперт',member:'Все сотрудники'}
const rights={admin:['admin'],manager:['manager'],leaders:['admin','manager'],review:['admin','manager','expert'],expert:['expert']}
const can=(actor,perm)=>perm==='member'||rights[perm]?.includes(actor.rights)
const board=(tab='all',create='',kind='')=>({tab,create,kind})
// Permission labels describe actions. The individual screens and server check the specific resource.
export const adminTools=[
 ['brief','study','FileText','Главное ТЗ','Опишите, что делаете сейчас, что изменится и чему научиться. Выберите получателей и срок.','admin',board('all','brief')],
 ['sent','study','ClipboardList','Мои публикации','Черновики, выпуски, версии, получатели, попытки и отзыв своих материалов.','member',board('own')],
 ['review','study','ClipboardCheck','Проверка материалов и решений','Проверить чужую публикацию, вернуть на доработку или оценить самостоятельную попытку.','leaders',board('review')],
 ['moderate','study','ShieldCheck','Отзыв и модерация','Выберите доступный урок или опыт коллег. Отзыв публикации остановит открытые назначения этой версии.','leaders',board()],
 ['lesson','study','BookOpen','Создать урок','Добавить факты, пример, ошибку и практику. Передать другому проверяющему.','member',board('all','lesson')],
 ['mini','study','Sparkles','Создать мини-урок','Собрать короткое занятие по одному рабочему навыку и отправить на проверку.','member',board('all','mini')],
 ['experience','study','BookMarked','Опыт коллег','Сохранить проверяемый пример из работы и подготовить его к публикации.','member',board('all','experience')],
 ['assigned','study','Target','Назначить навык','Выберите материал в каталоге, откройте «Назначить навык сотрудникам», укажите людей своего отдела и срок.','manager',board()],
 ['published','study','ListChecks','Обязательные уроки','Все доступные вам публикации главного ТЗ, сроки и результаты в карточках.','member',board('all','','brief')],
 ['mine','study','GraduationCap','Мои задания','Начать или продолжить урок, сдать результат, изменить интервал напоминаний.','member',board('todo')],
 ['project','team','BriefcaseBusiness','Создать проект','Описать запуск, доступ, техническое задание и порядок работы.','member',board('all','project')],
 ['help','team','HeartHandshake','Объявить о помощи','Опубликовать на весь офис заявку с навыками, сроком и количеством мест.','manager',board('all','help')],
 ['responses','team','Users','Помощь и отклики','Заявки и условия участия. Автор рассматривает заявки и подтверждает исполнителей.','member',board('help')],
 ['rooms','team','Layers','Рабочие пространства','Совместные занятия, участники, восстановление редактора по правилам комнаты, проверка и завершение.','member','rooms'],
 ['handoff','team','Workflow','Смена и передача ТЗ','Сводка работы своего отдела, результаты, препятствия и исправления на вкладке руководителя.','leaders','shift'],
 ['inbox','team','Bell','Уведомления','Открыть доступное событие, отметить прочитанным или скрыть уведомление.','member',board('inbox')],
 ['books','quality','LibraryBig','Проверка библиотеки','Новые версии книг и инструкций. Эксперт и руководитель проверяют свой отдел, администратор — также компанию и другие отделы.','review','books'],
 ['proof','quality','BadgeCheck','Навыки отдела','Откройте отчёт отдела в проверке навыков. Рассмотрите возражение или назначьте повтор на других данных.','leaders','proof'],
 ['signals','quality','Lightbulb','Сигналы и решения','Сводка отдела, решение по проблеме, измерения до и после. Администратор может выбрать другой отдел.','leaders','signals'],
 ['reports','quality','ChartNoAxesColumn','План и отчёты','Проверить планы, факт и подтверждения. Видны только свои и открытые для вас работы.','leaders','reports'],
 ['expert','quality','MessagesSquare','Вопросы эксперту и опыт','Вопросы сотрудников, пробелы в инструкциях, рассмотрение примеров отдела. Отдельная роль эксперта.','expert','ideas'],
 ['memos','quality','NotebookPen','Проверка памяток','Рассмотреть опыт коллег, опубликовать инструкцию для отдела или отозвать её.','expert','share'],
 ['cases','quality','BookKey','Примеры в памяти','Утвердить или отозвать доступные учебные кейсы. Набор зависит от отдела и должности.','expert','memory'],
 ['practice','quality','UserCheck','Наблюдение за практикой','Работа со сменой и наблюдение за выполнением практических заданий отдела.','expert','shift'],
 ['legacy','team','History','Прежний каталог','Карточки коллег и прежние учебные материалы. Новые назначения учитываются в «Проектах и поручениях».','member','projects'],
 ['usage','system','SlidersHorizontal','Лимиты и ставка API','Настроить дневные лимиты профиля, отдела и всего сервера, указать оценочную стоимость 1 000 токенов.','admin','usage'],
 ['costs','system','ChartNoAxesCombined','Расходы по отделам','Отчёт за день, неделю или месяц, операции и общий расход. Администратор видит сводку портала.','leaders','usage'],
 ['workspace','system','UserRound','Профили и доступ','Проверить текущие права и режим. В демо можно выбрать участника. Здесь же доступны архив версий и инструкция по резервным копиям.','member','workspace'],
 ['connect','system','Plug','Подключения','Проверить возможности локального режима и испытать обмен на учебных данных. Внешние системы отключены.','member','apps']
]
const roleName=p=>roles[p.actor.rights]||'Участник'
const link=(key,text,glyph='ArrowRight',style='')=>`<button type="button" class="${style}" data-ap-open="${key}">${e(text)}${icon(glyph,17)}</button>`
const emblem=`<svg class="ap-emblem" viewBox="0 0 220 140" aria-hidden="true">
 <defs><linearGradient id="ap-grad" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#93f8de"/><stop offset="1" stop-color="#56a8dd"/></linearGradient></defs>
 <g fill="#18374a" stroke="#52b6c4" stroke-linejoin="round"><path opacity=".36" d="M22 84 110 43 198 84 110 126Z"/><path opacity=".55" d="M22 70 110 29 198 70 110 112Z"/><path d="M22 56 110 15 198 56 110 98Z"/></g>
 <path fill="url(#ap-grad)" d="m110 22 34 12v23c0 25-16 38-34 47-18-9-34-22-34-47V34z"/><path stroke="#113948" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round" d="m94 60 11 11 22-24"/>
 <g fill="#94efdb"><circle cx="22" cy="56" r="3"/><circle cx="198" cy="56" r="3"/><circle cx="110" cy="126" r="3"/></g></svg>`

export function adminPage(s){
 const p=s.portal,who=p.actor,admin=can(who,'admin')
 const demo=p.mode==='demo'&&p.people.length>1
 const demoPicker=demo?`<details class="ap-picker"><summary>${icon('Users',17)} Сменить демопрофиль</summary>
 <p>Откроется другой учебный профиль в этой вкладке. Его данные и права хранятся отдельно.</p>
 <div>${['admin','manager','expert','employee'].filter(r=>r!==who.rights&&p.people.some(u=>u.rights===r)).map(r=>`<button type="button" data-ap-demo="${r}">${roles[r]} · ${e(p.people.find(u=>u.rights===r).name)}</button>`).join('')}</div>
 <a href="#workspace">Все профили →</a></details>`:''
 return `<section class="ap" aria-labelledby="ap-title">
 <div class="ap-top"><div><div class="ap-caption">Управление порталом</div><h1 id="ap-title">Админ-панель</h1></div>
 <div class="ap-actor"><span>${icon('ShieldCheck',17)}${e(roleName(p))} · ${e(who.name)}</span>${demoPicker}</div></div>
 <p class="ap-info" role="status" data-ap-status></p>
 <div class="ap-cover"><div><div class="ap-caption">Главное ТЗ</div><h2>Обязательный урок</h2>
 <p>Объясните команде, над чем работаете, что изменится и какой результат ждёте от каждого.</p>
 <div class="ap-actions">${admin?link('brief','Создать обязательный урок','Plus','ap-primary'):link('mine','Мои задания','ArrowRight','ap-primary')}${link('published','Все доступные уроки','BookOpen')}</div></div>${emblem}</div>
 <details class="ap-help"><summary>Как устроено обязательное обучение?</summary><ol>
 <li>Администратор заполняет «Главное ТЗ». В черновике он проверяет изменения, подготовку, практику, срок и аудиторию.</li>
 <li>После публикации сотрудники видят поручение в «Моих заданиях». Задание с подсказкой можно повторить.</li>
 <li>Самостоятельную попытку с доказательством рассматривает другой участник с правом проверки. Он подтверждает результат или возвращает его с пояснением.</li></ol>
 <p>Выдача учитывается внутри портала. Внешних рассылок нет. Если автору некому сдать урок, выберите группу без него.</p></details>
 <div class="ap-meter" data-ap-meter aria-live="polite"></div>
 <div class="ap-line"><h2>Возможности</h2><label>${icon('Search',18)}<input type="search" data-ap-search placeholder="Найти действие" aria-label="Найти действие"></label></div>
 <div class="ap-filters" role="group" aria-label="Группы действий">${Object.entries({all:'Все',...groups}).map(([key,title])=>`<button type="button" data-ap-filter="${key}" aria-pressed="${key==='all'}">${title}</button>`).join('')}</div>
 <p class="ap-hint">Панель видна всем. ${icon('Lock',14)} Для действий с замком нужна указанная роль. Нажмите на карточку, чтобы узнать подробности.</p>
 <div data-ap-list></div><div role="status" class="ap-count" data-ap-count></div></section>`
}
const norm=value=>value.toLocaleLowerCase('ru').replaceAll('ё','е')
export function toolGroups(actor,category,query){
 const words=norm(query.trim()).split(/\s+/).filter(Boolean)
 return Object.entries(groups).filter(([id])=>category==='all'||category===id).map(([id,title])=>{
  const rows=adminTools.filter(([key,group,ic,name,description,perm])=>group===id&&words.every(w=>norm([name,description,permissions[perm],title].join(' ')).includes(w)))
  return {title,items:rows.map(([key,group,ic,name,description,perm])=>({key,ic,name,description,required:permissions[perm],allowed:can(actor,perm)}))}
 }).filter(g=>g.items.length)
}
function renderActions(item){
 const {key,ic,name,description,required,allowed}=item
 const text=`<span class="ap-icon">${icon(ic,21)}</span><span class="ap-text"><b>${e(name)}</b><span>${e(description)}</span>${allowed?'':`<small>${e(required)}</small>`}</span>${icon(allowed?'ChevronRight':'Lock',17)}`
 return allowed?`<button class="ap-card" type="button" data-ap-open="${key}">${text}</button>`:
 `<details class="ap-locked"><summary class="ap-card">${text}</summary><p>Действие выполняет ${e(required.toLowerCase())}. Открыть эту функцию можно с соответствующими правами в <a href="#workspace">рабочей среде</a>.</p></details>`
}
export function boardMetrics(board,actor){
 const own=board.jobs.filter(j=>j.to===actor.id&&!['passed','cancelled'].includes(j.status)).length
 const material=board.cards.filter(c=>c.review).length
 const grading=board.jobs.filter(j=>j.mark&&j.status==='pending').length
 const inbox=board.notices.filter(n=>!n.read).length
 return [[own,'Мои задания','mine'],[inbox,'Новые события','inbox'],can(actor,'leaders')?[material+grading,'На проверку','review']:[board.cards.filter(c=>c.mine).length,'Мои публикации','sent']]
}
export function syncAdmin(s){
 const root=document.querySelector('.ap')
 if(!root||root.dataset.ready)return
 root.dataset.ready='true'
 const p=s.portal,$=sel=>root.querySelector(sel),search=$('[data-ap-search]'),list=$('[data-ap-list]'),meter=$('[data-ap-meter]'),msg=$('[data-ap-status]')
 let group='all',serial=0
 const draw=()=>{
   const sections=toolGroups(p.actor,group,search.value)
   list.innerHTML=sections.map(({title,items})=>`<section><h3>${e(title)}</h3><div class="ap-grid">${items.map(renderActions).join('')}</div></section>`).join('')||'<p>Ничего не найдено. Измените запрос или выберите другую группу.</p><button type="button" data-ap-reset>Сбросить поиск</button>'
   $('[data-ap-count]').textContent='Показано действий — '+sections.reduce((n,g)=>n+g.items.length,0)+' из '+adminTools.length
   root.querySelectorAll('[data-ap-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.apFilter===group)))
 }
 async function refresh(){
   const request=++serial
   meter.setAttribute('aria-busy','true')
   meter.innerHTML='<span>Загружаем сводку…</span>'
   try{
    const b=await callCore('board',{action:'list'})
    if(!root.isConnected||request!==serial)return
    meter.innerHTML=boardMetrics(b,p.actor).map(([n,label,key])=>`<button type="button" data-ap-open="${key}"><strong>${n}</strong><span>${label}</span></button>`).join('')+'<button type="button" data-ap-refresh aria-label="Обновить сводку" title="Обновить сводку">'+icon('RefreshCw',18)+'</button>'
   }catch{
    if(!root.isConnected||request!==serial)return
    meter.innerHTML='<span>Сводка недоступна. При необходимости войдите снова.</span><button type="button" data-ap-refresh>Повторить</button>'
   }finally{if(request===serial)meter.removeAttribute('aria-busy')}
 }
 search.addEventListener('input',draw)
 root.addEventListener('click',async ev=>{
  const button=ev.target.closest('button')
  if(!button)return
  ev.stopPropagation()
  const d=button.dataset
  if('apFilter' in d){group=d.apFilter;draw();return}
  if('apReset' in d){group='all';search.value='';draw();search.focus();return}
  if('apRefresh' in d)return refresh()
  if(d.apDemo&&p.mode==='demo'){
   const target=p.people.find(x=>x.rights===d.apDemo)
   if(!target||target.id===p.actor.id)return
   button.disabled=true
   try{await p.switchTo(target.id,'admin')}catch{msg.textContent='Не удалось сменить демопрофиль. Обновите страницу.';button.disabled=false}
   return
  }
  const action=adminTools.find(t=>t[0]===d.apOpen)
  if(!action||!can(p.actor,action[5]))return
  const to=action[6]
  if(typeof to==='string'){
   if(['usage','proof','handoff'].includes(action[0]))p.adminFocus=action[0]
   location.hash='#'+to
  }
  else {delete p.boardFocus;p.adminBoard={...to};location.hash='#office'}
 })
 draw()
 refresh()
}
