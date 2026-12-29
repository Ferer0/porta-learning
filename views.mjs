import { icon as i } from './icons.mjs'
import { findDept, findApp, getTopic, available, integrations } from './mentor.mjs'
import { roleProfile, roleGoal } from './profile.mjs'
import { captureButton } from './capture.mjs'
import { voiceButton } from './voice.mjs'
import { questionStatus } from './pilot.mjs'
import { message } from './answer.mjs'
import { revisionStrip } from './revision-ui.mjs'
import { branchPanel } from './branches.mjs'
export { profileForm, compactProfile, roleOptions } from './settings.mjs'
import { noteForm as graphNoteForm } from './graph.mjs'
export { graphView as notes, noteList } from './graph.mjs'
// Старый вызов noteForm(note) использует общий редактор с теми же правилами проверки.
export const noteForm=(note={})=>graphNoteForm({thread:{}},note)
export { memosView as expertise } from './memos.mjs'
export { connectionsView as apps } from './connections.mjs'

export const e = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export function btn(act,label,icon='',kind='button',value='',extra='') {
  return `<button type="button" class="${kind}" data-act="${act}" data-value="${e(value)}" ${extra}>${icon?i(icon,18):''}${e(label)}</button>`
}
export const tool=(act,label,glyph,val='',kind='')=>btn(act,'',glyph,'tool '+kind,val,`title="${e(label)}" aria-label="${e(label)}"`)
export const orb = (className='orb')=>`<img src="./art/orb.png" alt="" class="${className}" width="128" height="128">`
const display = t=>t.branch?'Ветка · '+(t.messages[0]?.text||'Закладки'):t.messages.find(m=>m.role==='user')?.text?.slice(0,90)||'Новый диалог'
const sourceType={public:'Открытая документация',team:'Опыт коллег',demo:'Учебный пример'}
// Порядок идентификаторов используется при проверке совместимости старых маршрутов.
export const navigation=[
 ['admin','ShieldCheck','Админ-панель'],
 ['course','ClipboardCheck','Учебное ТЗ'],
 ['signals','Lightbulb','Сигналы отдела'],
 ['office','LayoutGrid','Проекты и поручения'],
 ['reports','ChartNoAxesColumn','План и отчёты'],
 ['books','LibraryBig','Библиотека'],
 ['workspace','Settings2','Рабочая среда'],
 ['chat','MessagesSquare','Чат с наставником'],
 ['teacher','GraduationCap','Уроки по ИИ'],
 ['ai','Sparkles','Практика с ИИ'],
 ['school','LibraryBig','Каталог уроков'],
 ['setup','SlidersHorizontal','Настройки ИИ'],
 ['proof','ClipboardCheck','Проверка навыков ИИ'],
 ['cabinet','UserRound','Личный кабинет'],
 ['shift','Compass','План смены'],
 ['projects','Users','Коллеги и практикум'],
 ['rooms','Layers','Совместная работа'],
 ['learn','Target','Урок по своей задаче'],
 ['work','FileCheck2','Проверка работы по ТЗ'],
 ['skills','Route','Карта навыков'],
 ['notes','Bookmark','Подсказки'],
 ['share','Users','Памятки'],
 ['ideas','Lightbulb','Предложения по улучшению'],
 ['memory','BrainCircuit','Память'],
 ['apps','Plug','Интеграции'],
 ['usage','ChartNoAxesColumn','Расходы и лимиты API']
]
export const screenTitles={setup:'Настройки ИИ',proof:'Проверка навыков ИИ',guide:'Справочник настроек ИИ',cost:'Калькулятор расходов',talk:'Тренажёр диалога',lab:'Сравнение ответов ИИ',create:'Создание урока',notes:'Закладки'}
export const screenTitle=(page,sub)=>Object.hasOwn(screenTitles,sub)?screenTitles[sub]:navigation.find(n=>n[0]===page)?.[2]||'Порта'
const groups=[
 [null,['admin']],
 ['Моя работа',['chat','cabinet','office','work','reports','notes','setup']],
 ['Обучение',['teacher','ai','school','course','learn','proof']],
 ['Команда',['rooms','books','projects','ideas','signals']],
 ['Инструменты',['usage','apps','memory','workspace']]
]
const aliases={admin:'админ панель администратор администрирование управление главное тз обязательные мини-уроки назначения сотрудники права',office:'главное тз помощь заявки обязательные навыки проекты уроки администратор',notes:'закладки',teacher:'преподаватель',cabinet:'календарь профиль мои задания поручения сегодня',projects:'помощь заявки обязательные навыки администратор',rooms:'пространства групповой урок процесс передать работу общий документ',ideas:'советы',school:'моё обучение',setup:'мастер настройки',usage:'экономия калькулятор'}
const directEditors=[['personal','Пользовательские настройки'],['tutor','Гид'],['chat','Рабочий чат'],['project','Инструкции проекта'],['code','Codex']].map(([key,title])=>`<a href="#setup/${key}" data-find="инструкции ${({personal:'персонализация',tutor:'учить обучение наставник',chat:'одна задача',project:'командные правила',code:'кодекс программирование'})[key]}" hidden class="nav-child">${title}</a>`).join('')
function menu(page,state,proofDue){
 const parent=({share:'notes',skills:'notes',shift:'cabinet',talk:'teacher',create:'teacher',lab:'teacher',guide:'setup',cost:'usage'})[page]
 const children={notes:['share','skills'],cabinet:['shift'],teacher:['talk','lab','create'],setup:['guide'],usage:['cost']}
 const related=id=>(children[id]||[]).map(k=>`<a href="#${k}" ${page===k?'aria-current="page"':''} data-find="${k==='shift'?'моя смена':k==='lab'?'лаборатория':''}" class="nav-child" ${page===id||parent===id?'':'hidden'}>${screenTitle(k,k)}</a>`).join('')
 return groups.map(([title,items])=>`<div class="nav-group${title?'':' nav-admin'}">${title?`<div class="nav-label">${title}</div>`:''}${items.map(id=>{
  const [,glyph,name]=navigation.find(entry=>entry[0]===id)
  return `<a href="#${id}" ${page===id?'aria-current="page"':''} data-find="${aliases[id]||''}">${i(glyph,18)}<span>${name}</span>${id==='notes'&&state.notes.length?`<small title="Закладки">${state.notes.length}</small>`:''}${id==='proof'&&proofDue?`<small class="pf-badge" title="Пора повторить">${proofDue}</small>`:''}</a>${related(id)}${id==='setup'?directEditors:''}`
 }).join('')}</div>`).join('')
}
export const modeTitle = m=>m==='new'?'Я новичок':'Я уже работаю'

export function recent(state,active,showRole=false){
  return state.threads.length?state.threads.map(t=>`<div class="history-entry ${active===t.id?'selected':''}">
    ${btn('thread',showRole?t.role+' · '+display(t):display(t),'','history-link',t.id)}${tool('forget','Удалить диалог','Trash2',t.id)}</div>`).join(''):
    '<p class="history-empty">Здесь появятся ваши диалоги</p>'
}
export function side({state,thread,page,account,proofDue,portal}) {
  const threads=state.threads.filter(t=>t.dept===thread.dept&&t.role===thread.role)
  return `<div class="side-head"><a href="#chat" class="logo"><img src="./brand.svg" alt="" width="40" height="40"><div>Порта<span title="Учебные профили и данные сохраняются только в этом браузере. Вводите вымышленные данные.">${portal.mode==='personal'?'Личное':portal.mode==='pilot'?'Пилот':'Демо'} · в браузере</span></div></a>${tool('rail','Свернуть меню','PanelLeft','','rail-hide')}</div>
    ${btn('new','Новый чат','Plus','new-chat')}
    <div class="nav-scroll"><label class="nav-search">${i('Search',16)}<input type="search" id="nav-search" aria-label="Найти раздел" placeholder="Найти раздел" maxlength="70"></label>
    <button type="button" class="hm-search-all" data-act="hub-find">${i('Search',16)}Поиск по порталу</button>
    <nav aria-label="Разделы портала">${menu(page,state,proofDue)}<p hidden class="nav-empty" role="status">Раздел не найден</p></nav>
    <div class="history-title">Недавние ${tool('search','Найти диалог','Search')}</div><div class="history">${recent({threads},page==='chat'?thread.id:'')}</div></div>
    <div class="side-bottom">${btn('settings','Настройки портала','Settings2','settings')}
      ${btn('versions','Архив версий','History','settings')}
      ${account?btn('xp-logout','Выйти из сеанса','LogOut','settings'):''}
      <button class="profile" data-act="profile"><span class="avatar">${account?e(portal.actor.name.split(' ').map(w=>w[0]).slice(0,2).join('')):'АВ'}</span><span><b>${account?e(portal.actor.name):'Анна Волкова'}</b><small>${e(thread.role)}</small></span>${i('ChevronsUpDown',16)}</button></div>`
}

const issueText={
  budget:'Достигнут дневной лимит портала. Проверьте раздел «Расходы и лимиты API».',
  network:'Серверу не удалось соединиться с OpenAI. Проверьте доступ к api.openai.com.',
  timeout:'Ответ OpenAI не поступил вовремя. Запрос мог быть обработан.',
  auth:'OpenAI отклонил ключ. Проверьте ключ проекта и перезапустите сервер.',
  access:'OpenAI не разрешил доступ. Проверьте права проекта и доступность сервиса.',
  model:'Модель не найдена или недоступна для проекта.',
  request:'OpenAI отклонил параметры запроса.',
  quota:'OpenAI сообщил об исчерпанной квоте. Проверьте баланс и лимиты проекта.',
  rate:'OpenAI временно ограничил частоту запросов.',
  busy:'Достигнут локальный лимит. Запрос не отправлен.',
  service:'Не удалось получить ответ от OpenAI.',
  output:'OpenAI принял запрос, но ответ не прошёл проверку. Возможны расходы.'
}
export const describeIssue=code=>Object.hasOwn(issueText,code)?issueText[code]:issueText.service
export const footText=status=>(status.online?'OpenAI · Платно. Вопрос, профиль и учебный материал.':'Учебная база · Без внешней модели.')+' Не вводите пароли и личные данные.'
export const chatFoot=s=>s.thread.branch?'Личная ветка · Поиск по ячейкам без отправки в OpenAI.':s.status.version===0?'Перезапустите Start-Mentor.cmd для обновления сервера.':s.status.release==='0.7'?'Сервер 0.7 · Перезапустите для функций 0.8. '+footText(s.status):s.status.legacy?'Сервер 0.6 · Лимиты и проверка ответов 0.7 заработают после перезапуска. '+footText(s.status):footText(s.status)
export function header({page,thread,status,portal},sub){
  const dept=findDept(thread.dept)
  return `<header><div class="head-left">${tool('menu','Открыть меню','Menu','','mobile-menu')}${tool('rail','Развернуть меню','PanelLeft','','rail-show')}
    <a class="brand-name" href="#workspace">${portal.mode==='demo'?'Демо':portal.mode==='pilot'?'Пилот':'Личное'} · ${e(portal.actor.name.split(' ')[0])}</a><span class="divider">/</span><span class="head-page">${screenTitle(page,sub)}</span></div>
    <div class="head-right"><button class="status-button" data-act="settings" title="Режим ответов"><span class="dot ${status.online&&status.connection==='ok'?'live':''}"></span>${thread.branch?'Личная ветка':status.version===0?'Обновить сервер':!status.online?'Локально':status.connection==='limited'?'Лимит API':status.connection==='error'?'Сбой API':'OpenAI'}</button>
    <button class="dept" data-act="profile">${i('BriefcaseBusiness',17)}<span>${e(dept.name)}</span>${i('ChevronDown',15)}</button>
    ${tool('help','Помощь','CircleHelp','','help')}</div></header>`
}

export function suggestions(t){
  if(t.app){
    const a=findApp(t.app)
    return [[a.short,a.prompt,'Boxes'],['Разбор по шагам','Дай мини-урок. '+a.prompt,'BookOpen'],['Доступы','Как запросить доступ к разделу?','KeyRound']]
  }
  const profile=roleProfile(t.dept,t.role)
  return t.mode==='new'? [
    ['Первый день','С чего начать работу?','Compass'],
    ['Моя задача',profile.question,'BriefcaseBusiness'],
    [findApp(profile.app).short+' · подсказка',profile.app==='1c'?'Как найти документ в 1С?':findApp(profile.app).prompt,'Boxes']
  ]:[
    ['Рабочая ситуация',profile.question,'ScanText'],
    ['Автоматизация','Как проверить правило автоматизации?','Zap'],
    ['Работа с ИИ','Как составить запрос к ИИ?','Sparkles']
  ]
}

function composer(s,empty) {
  const {thread,busy}=s
  const app=findApp(thread.app)
  const hint=thread.branch?'Найдите подсказку в ветке…':app?'Что подсказать по '+app.short+'?':thread.mode==='new'?'Задайте вопрос или вставьте ТЗ…':'Опишите задачу или вставьте ТЗ для доработки…'
  const strip=revisionStrip(thread)
  return `<form id="composer" class="composer ${empty?'large':''}">
    ${thread.branch?'':`<div id="rv-strip">${strip}</div><button hidden id="rv-offer" data-act="brief" type="button"></button>`}
    <textarea id="question" name="question" aria-label="Вопрос наставнику" data-hint="${e(hint)}" placeholder="${strip?'Что получилось? Где возникла трудность?':e(hint)}" ${thread.branch?'maxlength="1024"':''} rows="2"></textarea>
    <div class="compose-tools">
      ${btn('mini','Мини-урок','BookOpen','chip','','title="Мини-урок по текущему вопросу"')}
      ${thread.branch?'':'<button type="button" class="chip ln-shortcut" data-act="ln-open" title="Урок по своей задаче" aria-label="Урок по своей задаче">'+i('GraduationCap',17)+'<span><span class="ln-verb">Урок по своей задаче</span><span class="ln-mobile">Мой навык</span></span></button>'}
      ${btn('memo-new','Памятка','NotebookPen','chip memo-shortcut','','data-selection aria-label="Создать памятку" title="Создать памятку"')}
      ${thread.branch?'':btn('brief','Улучшить ТЗ','FileText','chip brief-chip','','title="Доработать техническое задание" aria-label="Улучшить ТЗ"')}
      ${captureButton(s)}${voiceButton(s)}
      <button class="send" type="submit" title="Отправить" aria-label="Отправить" ${busy?'disabled':''}>${i('ArrowUp',22)}</button>
    </div>
  </form>`
}
// Рисуем только декоративные линии. На маленьких экранах масштаб сохраняет центр.
function resonance(){
  const strands=Array.from({length:22},(_,n)=>{
    const f=n/21
    return `<path opacity="${.25+.46*f}" d="M0 ${74-26*f} C120 ${42+26*f} 166 ${138-150*f} 253 ${81-10*f} S370 ${27+103*f} 450 75 S562 ${134-152*f} 671 ${64+15*f} S824 ${70+89*f} 900 ${65-20*f}"/>`
  }).join('')
  return `<div class="resonance" aria-hidden="true"><svg viewBox="0 0 900 150" fill="none" preserveAspectRatio="none">
    <defs><linearGradient id="tide"><stop stop-color="#335ee7" stop-opacity="0"/><stop offset=".23" stop-color="#4476fc"/><stop offset=".46" stop-color="#6cdbff"/><stop offset=".55" stop-color="#9bbaff"/><stop offset=".76" stop-color="#5074ff"/><stop offset="1" stop-color="#397df7" stop-opacity="0"/></linearGradient></defs>
    <g stroke="url(#tide)" stroke-width=".75">${strands}</g>
    <g fill="#99cbff"><circle cx="238" cy="68" r="2"/><circle cx="329" cy="47" r="1.5"/><circle cx="696" cy="85" r="1.9"/><circle cx="565" cy="98" r="1.3"/></g>
  </svg>${orb()}</div>`
}
function welcome({thread,account}){
  const newbie=thread.mode==='new'
  const goal=roleGoal(thread.dept,thread.role)
  const app=findApp(thread.app)
  return `<div class="welcome">
    ${resonance()}<h1>${app?'Работа в '+e(app.short):(newbie?'С чего начнём, ':'Что разберём, ')+'<span>'+e(account?.id||'Анна')+'?</span>'}</h1>
    <button class="role-badge" data-act="profile">${i('BriefcaseBusiness',15)}${e(thread.role)}${i('ChevronDown',14)}</button>
    <p>${app?e(app.description):e(newbie?'Помогу '+goal[0].toLowerCase()+goal.slice(1)+' или разобрать другую задачу по шагам.':'Опишите рабочую ситуацию. Разберём варианты и способ проверки результата.')}</p>
  </div>`
}
export function modes(thread){
  return `<div class="modes" role="group" aria-label="Опыт работы">${['new','pro'].map(m=>
    btn('mode',modeTitle(m),m==='new'?'GraduationCap':'BriefcaseBusiness','mode',m,`aria-pressed="${thread.mode===m}"`)).join('')}</div>`
}

export function contexts(s){
  const count=available(s.thread.dept,s.extra).length
  const all={id:'',title:'Общая память',description:`Доступно материалов — ${count}`}
  return `<p>Выберите, с какой программой работаете. При смене контекста откроется новый диалог с текстом вашего вопроса. Вложения не переносятся.</p>
    <div class="hm-context">${[all,...integrations].map(x=>`<div class="context-pick">
      <button type="button" class="option" data-act="choose-app" data-value="${e(x.id)}" aria-pressed="${(s.thread.app||'')===x.id}">
        <span><b>${e(x.title)}</b><small>${e(x.description)}</small></span>${(s.thread.app||'')===x.id?i('Check'):''}</button>
      ${btn('hub-context','Связанные заметки','Bookmark','plain',x.id)}
      ${x.id?btn('test-app','Пример','BookOpen','plain',x.id,`aria-label="Пример подсказки для ${e(x.title)}"`):''}
    </div>`).join('')}</div>`
}
function portalName(s){const a=s.portal.actor;return a.id==='personal'?'коллега':a.name.split(' ')[0]}
export function chat(s){
  const {thread:t}=s
  const empty=!t.messages.length
  const context=t.branch?'':btn('context',findApp(t.app)?.short||'Контекст вопроса','Layers','plain','','title="Выбрать программу или общую память"')
  const foot=`<div class="route-foot"><span class="fineprint">${chatFoot(s)}</span>${btn('data-path','Куда уходят данные','ShieldCheck','plain route-data')}</div>`
  const saved=empty&&!t.branch&&!t.app?s.recall?.latestPin():null
  const topic=saved?getTopic(saved.id,t.dept,s.extra):null
  if(empty&&!t.branch)return `<div class="start pn-start"><div class="stage">
    <div class="pn-intro"><div><small>НАСТАВНИК &nbsp; / &nbsp; ${e(t.role)}</small><h1>${t.app?'Разберём '+e(findApp(t.app)?.short||t.app)+'?':(t.mode==='new'?'С чего начнём':'Что разберём')+', <span>'+e(portalName(s))+'?</span>'}</h1>${modes(t)}</div><img src="./layers.svg" width="270" height="156" alt=""></div>
    <div class="pn-day" data-portal-day><a href="#cabinet">Моя смена →</a></div>
    ${composer(s,true)}
    ${!t.app?`<div class="start-links"><a class="al-invite" href="#teacher">${i('GraduationCap',20)}<span><b>Уроки по ИИ</b><small>Как составить запрос</small></span>${i('ArrowRight',17)}</a>
    <a class="al-invite" href="#setup">${i('SlidersHorizontal',19)}<span><b>Настройки ИИ</b><small>Написать свои инструкции</small></span>${i('ArrowRight',17)}</a>
    <a class="al-invite" href="#work">${i('FileCheck2',19)}<span><b>Проверка работы по ТЗ</b><small>Найти, что упущено</small></span>${i('ArrowRight',17)}</a></div>`:''}
    <div class="fd-links">${context}${s.rooms?btn('rm-home','Совместная работа','Layers','plain'):''}${s.field?btn('field-tab','Тренировки','Target','plain','practice')+btn('field-tab','Передача ТЗ и работа в паре','Users','plain','team'):''}</div>
    ${topic?btn('recall-go','Продолжить · '+topic.title+' · Шаг\u00a0'+(saved.step+1),'History','recall-link',saved.id):''}
    ${s.prefs?.suggestions===false?'':`<div class="suggestions">${suggestions(t).map(([label,q,g],n)=>`<button type="button" class="suggestion" data-act="suggest" data-value="${n}"><span class="suggestion-name">${i(g,18)}${e(label)}<em>${i('ArrowUpRight',16)}</em></span><span>${e(q)}</span></button>`).join('')}</div>`}
    </div>${foot}</div>`
  return `<div class="talk">
    <div class="thread-label">${btn('profile',modeTitle(t.mode),'UserRound','plain')}<span>·</span><span>${e(t.role)}</span>${context}${t.study?btn('new','Выйти из урока','X','plain'):''}${t.branch?btn('new','Выйти из ветки','X','plain'):''}</div>
    <div id="transcript" role="log" aria-live="polite">${branchPanel(s)}${t.messages.map((m,n)=>message(m,n,s)).join('')}${questionStatus(s)}${s.trainingPlan?.prompt?.()||''}
    ${s.busy?`<div class="thinking">${e(s.pending||'Проверяю источники…')}</div>`:''}</div>
    <div class="bottom">${composer(s,false)}${foot}</div>
  </div>`
}

export function sourceView(k) {
  return `<small>${e(k.external&&k.authority==='policy'?'Регламент компании':sourceType[k.kind])}</small><h3>${e(k.title)}</h3><p>${e(k.source)}</p>
    ${k.kind==='team'?`<p>Ответственный отдел · ${e(findDept(k.dept)?.name||k.dept)}${k.owner?' · '+e(k.owner):''}${k.expires?' · До '+e(new Date(k.expires).toLocaleDateString('ru-RU')):''}</p>`:''}<ol>${k.steps.map(line=>`<li>${e(line)}</li>`).join('')}</ol>
    <h4>Как себя проверить</h4><p>${e(k.check)}</p>${k.url?`<a class="external" href="${e(k.url)}" target="_blank" rel="noopener noreferrer">Перейти к оригиналу ${i('ExternalLink',16)}</a>`:''}`
}
