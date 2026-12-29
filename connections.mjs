import { btn, e, tool } from './views.mjs'
import { icon } from './icons.mjs'
import { findApp, getTopic, integrations, tutor } from './mentor.mjs'
import { riskReason } from './privacy.mjs'
import { roleProfile } from './profile.mjs'
import { screenActions, screenGuidance, screenIssues, screenPlan } from './screen-help.mjs'

const methods = {
  text: {title:'Текст',icon:'TextQuote',hint:'Вставьте вопрос из любой программы или откройте файл TXT.',accept:'.txt'},
  csv: {title:'CSV и TSV',icon:'Table2',hint:'Выберите вопрос из столбца таблицы по его заголовку.',accept:'.csv,.tsv',field:'Заголовок столбца'},
  json: {title:'JSON',icon:'FileCode2',hint:'Выберите текстовое поле объекта или списка объектов.',accept:'.json',field:'Имя поля'},
  rest: {title:'REST API',icon:'CodeXml',hint:'Сервер приложения запрашивает подсказку по HTTP.',route:'ask'},
  webhook: {title:'Вебхук',icon:'Zap',hint:'Сценарий автоматизации передаёт событие по запросу сотрудника.',route:'webhook'},
  rpc: {title:'JSON-RPC',icon:'Network',hint:'Система вызывает метод mentor.ask с именованными параметрами.',route:'rpc'},
  mcp: {title:'MCP',icon:'Plug',hint:'Клиент MCP получает подсказку через инструмент mentor_ask.',route:'mcp'},
}
const formats = Object.keys(methods)
const groups = ['В браузере','Через сервер']
const limit = 32
const bytes = 65536
const storeKey = 'happy-legacy:connections:1'
const entry = value => value && typeof value==='object' && !Array.isArray(value)
const only = (value,fields) => entry(value) && Object.keys(value).every(key=>fields.includes(key))
const byteLength = text => new TextEncoder().encode(text).length
const json = data => JSON.stringify(data,null,2)
const mapped = kind => !!methods[kind].field
const example = kind => ({kind,app:'',field:mapped(kind)?'question':'',name:'Мой инструмент'})
const appCode = app => ['erp','1c'].includes(app)?app:'web'

function readJSON(raw) {
  try{return JSON.parse(raw)}
  catch{throw Error('Проверьте синтаксис JSON. Используйте двойные кавычки и уберите лишние запятые.')}
}

// В хранилище попадают только подписи, формат и выбранная тема. Даже
// при импорте мы не принимаем адреса, заголовки запросов и тексты вопросов.
function label(value) {
  if(typeof value!=='string' || value.length>48)throw Error('Укажите короткое название до 48 символов.')
  const text=value.normalize('NFKC').trim().replace(/ +/g,' ')
  if(!/^[\p{L}\d_][\p{L}\d _()+:.-]{0,47}$/u.test(text) || !/\p{L}/u.test(text) ||
     /^(?:__proto__|prototype|constructor)$/i.test(text) || /[a-z0-9_-]{24}/i.test(text) ||
     /(?:^|[\s:])(?:sk[-_]|gh[pousr]_|xox[baprs]-|github_pat_|www\.|https?:)/i.test(text) ||
     /парол|секрет|токен|password|token|secret|bearer|authorization|api[ _-]?key|ключ[ _-]?api/i.test(text) || riskReason(text))
    throw Error('Для названия и поля используйте короткие подписи без ссылок, контактов и секретов.')
  return text
}

export function connectionConfig(data) {
  if(!only(data,['kind','app','name','field']) || typeof data.kind!=='string' ||
     !Object.hasOwn(methods,data.kind) || (data.app!=='' && !findApp(data.app)))
    throw Error('Укажите доступный способ и тему. Лишние поля в настройках запрещены.')
  const {kind,app}=data
  if(!mapped(kind) && data.field!==undefined && data.field!=='')throw Error('Название поля нужно только для CSV, TSV или JSON.')
  const name=label(data.name)
  const field=mapped(kind)?label(data.field):''
  if(riskReason(name+' '+field))throw Error('Уберите контакты и секреты из настроек.')
  return {name,kind,app,field}
}

function checkNames(list) {
  if(list.length>limit)throw Error('В этом браузере можно создать до 32 подключений.')
  const names=new Set(list.map(item=>item.name.toLowerCase()))
  if(names.size!==list.length)throw Error('Такое название уже есть. Задайте другое название.')
  return list
}

export function importConnections(raw) {
  if(typeof raw!=='string' || raw.length>bytes || byteLength(raw)>bytes)throw Error('Файл настроек должен быть до 64 КБ.')
  const data=readJSON(raw.replace(/^\uFEFF/,''))
  if(!only(data,['version','connections']) || data.version!==1 || !Array.isArray(data.connections) || !data.connections.length)
    throw Error('Выберите JSON с настройками из раздела «Интеграции».')
  return checkNames(data.connections.map(connectionConfig))
}

export function exportConnections(list) {
  return json({version:1,connections:checkNames(list.map(({kind,app,name,field})=>connectionConfig({kind,app,name,field})))})
}

export function requestExample({kind,app,field},thread) {
  // У серверных примеров отдел задан на сервере и может отличаться от чата.
  const profile=thread && !methods[kind]?.route && roleProfile(thread.dept,thread.role)
  const question=profile && app===profile.app ? profile.question : findApp(app)?.prompt || 'Как запросить доступ к разделу?'
  const ask={app:appCode(app),question}
  const rpc={jsonrpc:'2.0',id:1}
  switch(kind){
    case 'text':return question
    case 'csv':return field+'\r\n"'+question.replaceAll('"','""')+'"'
    case 'json':return json({[field]:question})
    case 'rest':return json(ask)
    case 'webhook':return json({event:'mentor.ask',data:ask})
    case 'rpc':return json({...rpc,method:'mentor.ask',params:ask})
    case 'mcp':return json({...rpc,method:'tools/call',params:{name:'mentor_ask',arguments:ask}})
    default:throw Error('Выберите способ подключения.')
  }
}

function csvColumn(text,field) {
  // Принимаем выгрузки с запятой, точкой с запятой и табуляцией.
  // Разделитель определяется по первому знаку вне кавычек в заголовке.
  const table=[]
  let separator='', row=[], value='', quoted=false, closed=false
  for(let n=0;n<=text.length;n++){
    const c=text[n]??'\n'
    if(quoted){
      if(c!=='"')value+=c
      else if(text[n+1]==='"'){value+='"';n++}
      else {quoted=false;closed=true}
      continue
    }
    if(!table.length && !separator && ',;\t'.includes(c))separator=c
    if(c==='\n' || c===separator){
      row.push(value.trim())
      value='';closed=false
      if(c==='\n'){
        if(row.length>1 || row[0])table.push(row)
        row=[]
      }
    }else if(c==='"' && !value && !closed)quoted=true
    else if(c==='"' || closed)throw Error('Проверьте кавычки в CSV.')
    else value+=c
  }
  if(quoted)throw Error('Закройте кавычки в CSV.')
  const [head=[],...rows]=table
  const index=head.indexOf(field)
  if(index<0 || index!==head.lastIndexOf(field))throw Error('В таблице нужен один столбец «'+field+'».')
  if(rows.some(row=>row.length!==head.length))throw Error('В одной из строк CSV другое число столбцов.')
  return rows.map(row=>row[index])
}

function cleanQuestion(value,max=500) {
  if(typeof value!=='string' || value.length>max || !value.trim() || /[<>\p{C}]/u.test(value))
    throw Error('Нужен вопрос в одну строку до '+max+' символов. Уберите разметку и служебные знаки.')
  const question=value.trim()
  const risk=riskReason(question)
  if(risk)throw Error(risk)
  if(/^(?:[=+@-])|(?:https?:|www\.|:\/\/)|[a-z0-9_-]{28}/i.test(question.normalize('NFKC').trim()))
    throw Error('Уберите ссылки, формулы и длинные идентификаторы.')
  return question
}

function serverQuestion(kind,body,app) {
  const invalid=()=>{throw Error('Проверьте формат запроса и выбранную тему по схеме подключения.')}
  let ask=body
  if(kind==='webhook'){
    if(!only(body,['event','data']) || body.event!=='mentor.ask')invalid()
    ask=body.data
  }
  if(kind==='rpc' || kind==='mcp'){
    if(!only(body,['jsonrpc','id','method','params']) || body.jsonrpc!=='2.0' ||
      !(Number.isSafeInteger(body.id) || (typeof body.id==='string' && /^[a-zA-Z0-9._-]{1,64}$/.test(body.id))))invalid()
    ask=body.params
    if(kind==='mcp'){
      if(body.method!=='tools/call' || !only(ask,['name','arguments','_meta']) || ask.name!=='mentor_ask')invalid()
      ask=ask.arguments
    }else if(body.method!=='mentor.ask')invalid()
  }
  if(!only(ask,['app','question','context']) || ask.app!==appCode(app))invalid()
  if(Object.hasOwn(ask,'context') && ask.context!==''){
    cleanQuestion(ask.context,200)
    if(riskReason(ask.question+' '+ask.context))invalid()
  }
  return ask.question
}

export function extractQuestions({kind,app,field},raw) {
  if(typeof raw!=='string' || raw.length>bytes || byteLength(raw)>bytes)throw Error('Выберите пример до 64 КБ.')
  const text=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  let rows
  if(kind==='text')rows=[text.trim()]
  else if(kind==='csv')rows=csvColumn(text,field)
  else if(kind==='json'){
    const data=readJSON(text)
    rows=(Array.isArray(data)?data:[data]).map(row=>{
      if(!entry(row) || !Object.hasOwn(row,field))throw Error('В каждом объекте нужно поле «'+field+'».')
      return row[field]
    })
  }else{
    if(!Object.hasOwn(methods,kind) || byteLength(raw)>4096)throw Error('Для сервера нужен запрос до 4096 байт.')
    rows=[serverQuestion(kind,readJSON(text),app)]
  }
  if(!rows.length || rows.length>100)throw Error('Укажите от 1 до 100 вопросов.')
  return rows.map((row,n)=>{
    try{return cleanQuestion(row)}
    catch(err){throw Error((rows.length>1?'Вопрос '+(n+1)+'. ':'')+err.message)}
  })
}


const iconBox=(glyph,kind='')=>`<span class="conn-icon ${kind}">${icon(glyph,21)}</span>`
const groupKinds=group=>formats.filter(key=>!!methods[key].route===!!group)
const byTopic=app=>findApp(app)?.short||'Без темы'

function customCard(c) {
  const format=methods[c.kind]
  return `<article class="conn-saved">
    ${iconBox(format.icon)}<div class="conn-name"><h3>${e(c.name)}</h3>
      <small>${format.title}${c.field?' · '+e(c.field):''}${c.app?' · '+e(byTopic(c.app)):''}</small></div>
    <div class="row conn-tools">
      ${btn('conn-use','В чат','MessagesSquare','button',c.id)}
      ${btn('conn-test','Проверить','','plain',c.id)}
      ${tool('conn-scheme','Схема подключения · '+c.name,'Workflow',c.id)}
      ${tool('conn-edit','Изменить · '+c.name,'PencilLine',c.id)}
      ${tool('conn-delete','Удалить · '+c.name,'Trash2',c.id)}
    </div></article>`
}

function savedList(list) {
  return `${list.length>5?'<input id="conn-query" type="search" autocomplete="off" placeholder="Найти по названию или способу" aria-label="Поиск подключений">':''}
    <div id="conn-list" class="conn-list">${list.map(customCard).join('')}</div>`
}

function suggestedTopics({dept,role}) {
  const {app}=roleProfile(dept,role)
  return integrations.toSorted((a,b)=>Number(b.id===app)-Number(a.id===app))
}

function topicCard(a,thread,profile) {
  const suggested=a.id===profile.app
  const tag=thread.app===a.id?'В чате':suggested?'Для вас':''
  return `<article class="conn-topic${suggested?' conn-group':''}">
    <div class="conn-topline">${iconBox(({ '1c':'Boxes',excel:'FileSpreadsheet',erp:'Workflow',ai:'Sparkles'})[a.id]||'Plug','conn-'+e(a.id))}
      <h3>${e(a.title)}</h3>${tag?`<small>${tag}</small>`:''}</div>
    <p>${e(a.description)}${suggested?`<br><b>${e(profile.question)}</b>`:''}</p>
    <div class="row">
      ${suggested?btn('conn-role','В черновик','PencilLine','button',a.id):''}
      ${btn('choose-app','Открыть в чате','','button',a.id)}
      ${btn('conn-topic','Пример подсказки','','plain',a.id)}
      ${a.id==='1c'?btn('conn-screen','Объяснить этот экран','Monitor','conn-chip'):''}
    </div></article>`
}

export function connectionsView(s) {
  const list=s.connections||[]
  const {dept,role,mode}=s.thread
  const profile=roleProfile(dept,role)
  const suggested=findApp(profile.app)
  return `<div class="sub conn-page">
    <div class="conn-heading"><h1>Интеграции</h1>
      <div class="row">${btn('conn-guide','Схема подключения','Workflow')}
      ${btn('api','API наставника','CodeXml')}
      ${btn('conn-new','Создать подключение','Plus','primary')}</div>
    </div>
    <p class="intro"><b>${e(role)} · ${e(suggested.short)}</b> ${mode==='pro'?e(profile.focus):
      'Перенесите учебный вопрос в черновик и проверьте текст перед отправкой.'}</p>
    <section class="sim-door">
      <span class="sim-sign" aria-hidden="true">1С</span>
      <div><h2>Симулятор рабочего места</h2>
        <p>Найдите накладную и исправьте ошибки в черновике. Три учебные поставки без подключения к базе.</p></div>
      ${btn('sim-open','Открыть симулятор 1С','Monitor','primary')}
    </section>
    <div class="conn-heading"><h2>Темы для чата</h2></div>
    <div class="conn-grid">${suggestedTopics(s.thread).map(a=>topicCard(a,s.thread,profile)).join('')}</div>
    <p class="conn-caption">Тема помогает наставнику понять вопрос. Доступ к вашей программе не требуется.</p>
    <section class="conn-group"><h3>Память и модель</h3>
      <p>Проверьте доступные инструкции и памятки отдела. В настройках можно выбрать, как наставник будет отвечать.</p>
      <div class="row"><a class="button" href="#memory">Открыть память</a>${btn('settings','Настроить ответы','Settings2')}</div>
    </section>
    <div class="conn-heading"><h2>${list.length?'Мои подключения':'Способы подключения'}</h2>
      <div class="row">${list.length?btn('conn-export','Экспорт','Download','plain'):''}
      ${btn('conn-import','Импорт настроек','FolderOpen','plain')}</div>
    </div>
    ${s.connectionWarning?`<p class="conn-warning" role="status">${e(s.connectionWarning)}</p>`:''}
    ${list.length?savedList(list):
      `<div class="conn-grid">${groups.map((title,n)=>`<article class="conn-group">
        <h3>${icon(n?'Server':'Laptop',21)}${title}</h3>
        <p>${n?'Приложение передаёт вопрос и получает первый шаг с источником.':'Откройте файл или вставьте текст. В чат попадёт только выбранный вопрос.'}</p>
        <div class="row">${groupKinds(n).map(k=>btn('conn-new',methods[k].title,'','conn-chip',k)).join('')}</div>
      </article>`).join('')}</div>`}
  </div>`
}

function choices(name,options,value) {
  return `<div class="conn-choices">${options.map(([id,text])=>`<label><input type="radio" name="${name}" value="${e(id)}" ${id===value?'checked':''}><span>${e(text)}</span></label>`).join('')}</div>`
}

const configurations=[['unf','1С:УНФ'],['ut','1С:УТ']]
const configTitle=code=>configurations.find(([id])=>id===code)?.[1]
const demoVersions=code=>(code==='ut'?['11.5.10.1','11.5.11.1']:['3.0.10.17','3.0.11.3'])
  .map(v=>[v,v]).concat([['unknown','Не знаю']])
function versionsFor(code,current){
  const list=demoVersions(code)
  return choices('version',list,current||list[0][0])
}
const versionLabel=version=>version==='unknown'?'Не указана':version

function screenEditor(current={}) {
  const actions=screenActions.map(x=>[x.action,x.title])
  return `<form id="conn-screen-form" class="conn-screen" autocomplete="off">
    <p class="muted">Тренажёр 1С · Разбор в браузере. Наставник не видит ваш экран. Выберите признаки ситуации вручную.</p>
    <fieldset><legend>Учебная конфигурация</legend>${choices('configuration',configurations,current.configuration||'unf')}</fieldset>
    <fieldset><legend>Что нужно сделать?</legend>${choices('action',actions,current.action||'find')}</fieldset>
    <fieldset><legend>Что на экране?</legend>${choices('issue',screenIssues,current.issue||'empty')}</fieldset>
    <fieldset><legend>Версия учебной конфигурации</legend><div id="conn-versions">${versionsFor(current.configuration,current.version)}</div></fieldset>
    <div class="row"><button class="primary" type="submit">Предпросмотр</button>${btn('conn-screen-info','Как подключить 1С','','plain')}</div>
  </form>`
}

function screenPreview(body) {
  const plan=screenPlan(body)
  return `<form id="conn-screen-preview" class="conn-screen" autocomplete="off">
    <dl>${[['Программа',configTitle(plan.configuration)],['Версия',versionLabel(plan.version)],['Форма',plan.screen],['Задача',plan.title],['Ситуация',plan.issue]]
      .map(([k,v])=>`<dt>${e(k)}</dt><dd>${e(v)}</dd>`).join('')}</dl>
    <p class="muted">Только эти признаки. Снимки, документы и текст ошибки остаются у вас. В тренажёре нет сетевой отправки.</p>
    <details><summary>Пример запроса после согласия</summary><pre>${e(json(body))}</pre></details>
    <label class="conn-consent"><input type="checkbox" name="confirm" value="yes" required>Разрешаю разобрать выбранные признаки в браузере</label>
    <div class="row"><button class="primary" type="submit">Показать подсказку</button>${btn('conn-screen-edit','Изменить')}${btn('close','Отмена','','plain')}</div>
  </form>`
}

function screenResult(plan,dept) {
  const demoVersion=demoVersions(plan.configuration)[0][0]
  const answer=screenGuidance(plan,getTopic(plan.topic,dept),demoVersion)
  return `<div class="conn-screen">
    <p class="muted">${e(configTitle(plan.configuration))} · ${e(plan.screen)} · ${e(plan.issue)}</p>
    ${answer.version==='mismatch'?`<p class="muted">В примере ${e(plan.version)} · В тренажёре ${demoVersion}</p>`:''}
    <p class="${answer.version==='match'?'muted':'conn-warning'}">${e(answer.notice)}</p>
    <h3>Следующий шаг</h3><p>${e(answer.hint)}</p>
    <h3>Как себя проверить</h3><p>${e(answer.check)}</p>
    ${answer.source?btn('source',answer.source.source,'BookOpen','source',answer.source.id):''}
    <div class="row">${answer.source?btn('conn-screen-draft','В черновик чата','PencilLine','primary'):''}${btn('conn-screen-edit','Другой пример')}</div>
  </div>`
}

function screenSetup(s) {
  return `<div class="conn-detail conn-screen">
    <p>Попросите администратора учебной базы 1С:УТ или 1С:УНФ добавить команду «Объяснить этот экран» из примеров в папке examples.</p>
    ${serverCheck(s)}
    <ol><li>Для УТ выберите HAPPY_BRIDGE_1C_CONFIG=ut, для УНФ — unf. Задайте на сервере HAPPY_BRIDGE_DEPARTMENT, HAPPY_BRIDGE_TOKEN и для сверки версии HAPPY_BRIDGE_1C_VERSION.</li>
      <li>В 1С выберите задачу и тип ошибки. Перед отправкой проверьте форму и версию. Можно отменить запрос.</li>
      <li>Сервер 1С запрашивает один шаг, критерий и источник. Ключ остаётся на сервере. Документы не изменяются.</li></ol>
    <pre>POST ${e(endpoint({route:'screen'}))}</pre>
    <p class="muted">В тренажёре используются вымышленные номера версий. Подключение к рабочей базе он не проверяет.</p>
    <div class="row">${btn('conn-screen','Открыть тренажёр','Monitor','primary')}${btn('conn-guide','Все способы')}</div>
  </div>`
}

function editor(c,thread) {
  const method=methods[c.kind]
  const topics=suggestedTopics(thread)
  const name=`Например, ${(findApp(c.app)||topics[0]).short} (${thread.role})`
  return `<form id="conn-config" data-id="${e(c.id)}" autocomplete="off">
    <label>Название инструмента<input name="name" required maxlength="48" placeholder="${e(name)}" value="${e(c.name)}"></label>
    <fieldset><legend>Способ подключения</legend>
      ${choices('kind',formats.map(key=>[key,methods[key].title]),c.kind)}
      <p id="conn-hint" class="muted" role="status">${method.hint}</p></fieldset>
    <label id="conn-field" ${method.field?'':'hidden'}><span>${method.field||''}</span>
      <input name="field" placeholder="question" value="${e(c.field||'question')}" maxlength="48" required ${method.field?'':'disabled'}></label>
    <fieldset><legend>Тема в чате</legend>${choices('app',[['','Без темы'],...topics.map(a=>[a.id,a.short])],c.app)}</fieldset>
    <p class="muted">Сохраняются только настройки в этом браузере. Не вводите адреса, ключи или личные данные.</p>
    <div class="row"><button type="submit" class="primary">${c.id?'Сохранить изменения':'Создать подключение'}</button>${btn('close','Отмена')}</div>
  </form>`
}

function guide(list) {
  const option=c=>{
    const method=methods[c.kind]
    return `<button type="button" class="option" data-act="conn-scheme" data-value="${e(c.id||c.kind)}">
      ${iconBox(method.icon)}<span><b>${e(c.name||method.title)}</b>
        <small>${c.name?method.title+' · '+e(byTopic(c.app)):method.hint}</small></span>${icon('ChevronRight',18)}</button>`
  }
  return `<div class="conn-guide">${list.length?'<h3>Мои подключения</h3>'+list.map(option).join(''):''}
    ${groups.map((title,n)=>`<h3>${title}</h3>${groupKinds(n).map(kind=>option({kind})).join('')}`).join('')}
    <h3>1С:УНФ и 1С:УТ</h3>${btn('conn-screen-info','Объяснить этот экран','Monitor','option')}</div>`
}

function endpoint(format) {
  const origin=globalThis.location?.origin
  const local=/^http:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}$/.test(origin)?origin:'http://127.0.0.1:4317'
  return local+'/api/v1/mentor/'+format.route
}

function serverCheck(s) {
  if(s.status.local)return '<p class="conn-warning">В автономном файле работает проверка формата. Для приёма запросов запустите портал через Start-Mentor.cmd.</p>'
  const enabled=s.status.bridge && s.status.version>=3
  return `<div class="conn-server">${btn('conn-status','Проверить сервер','RefreshCw','plain')}
    <small id="conn-status" role="status">${enabled?'Приём запросов включён. Доступ приложения проверяется отдельно.':'Узнайте, включён ли приём запросов.'}</small></div>`
}

function instructions(c,s) {
  const format=methods[c.kind], server=!!format.route, ref=c.id||c.kind
  const response=c.kind==='mcp'?'Прочитайте JSON из result.content[0].text.':c.kind==='rpc'?'Откройте поле result.':'Сверьте ответ.'
  const steps=server?[
    'На локальном сервере задайте отдел HAPPY_BRIDGE_DEPARTMENT и отдельный секрет HAPPY_BRIDGE_TOKEN. Перезапустите портал.',
    c.kind==='mcp'?'В клиенте MCP выберите Streamable HTTP. Выполните initialize, notifications/initialized и tools/list. Вызовите mentor_ask после подтверждения сотрудника.':
      c.kind==='webhook'?'В автоматизации свяжите кнопку «Подсказка» с событием mentor.ask. Передавайте только обезличенный вопрос.':
      c.kind==='rpc'?'На сервере приложения вызовите mentor.ask с идентификатором запроса и объектом params.':
      'После подтверждения сотрудника передайте обезличенный вопрос с сервера приложения.',
    response+' В hint нужен один шаг, в source — источник или null, если подходящей инструкции нет.',
  ]:[
    c.field?'Подготовьте файл UTF-8. Укажите «'+c.field+'» как '+format.field.toLowerCase()+'.':'Скопируйте один вопрос из инструмента или подготовьте файл TXT в кодировке UTF-8.',
    'Нажмите «В чат» у подключения. Вставьте текст или откройте файл до 64 КБ.',
    'Просмотрите вопрос, перенесите в черновик и проверьте его перед отправкой.',
  ]
  const path=[c.name,format.title,server?'Подсказка':'Черновик']
  const headers=['Content-Type: application/json','Authorization: Bearer <секрет сервера>']
  if(c.kind==='mcp')headers.push('Accept: application/json, text/event-stream','MCP-Protocol-Version: 2025-06-18')
  return `<div class="conn-detail">
    <div class="conn-path">${path.map(name=>'<span>'+e(name)+'</span>').join(icon('ArrowRight',17))}</div>
    ${server?serverCheck(s):''}
    <ol>${steps.map(step=>'<li>'+e(step)+'</li>').join('')}</ol>
    ${server?`<div class="conn-code"><b>POST</b>${tool('conn-endpoint','Копировать адрес','Copy',ref)}</div>
      <pre>${e(endpoint(format))}\n${e(headers.join('\n'))}</pre>
      <p class="muted">Локальный адрес для приложения на том же компьютере. Секрет хранится только на сервере. Запросы из браузера запрещены.</p>`:''}
    <div class="conn-code"><b>Пример${server?' запроса':''}</b>${tool('conn-copy','Копировать пример','Copy',ref)}</div>
    <pre>${e(requestExample(c,s.thread))}</pre>
    <div class="row">${c.id?btn('conn-test','Проверить формат','ClipboardCheck','primary',ref):
      btn('conn-new','Создать подключение','Plus','primary',ref)}
      ${btn('conn-guide','Все способы')}</div>
  </div>`
}

function fileInput(accept) {
  return `<label class="conn-file">${icon('FolderOpen',18)}Открыть файл
    <input id="conn-file" type="file" accept="${accept}"></label>`
}

function testForm(c,s,test,raw='') {
  const method=methods[c.kind]
  const placeholder=method.route?'Вставьте тело запроса в JSON без заголовков и секрета':'Вставьте обезличенный пример'
  return `<form id="conn-sample" data-id="${e(c.id)}" autocomplete="off">
    <label>${e(c.name)} · ${method.title}<textarea name="raw" rows="5" spellcheck="false" maxlength="65536" required placeholder="${placeholder}">${test?e(requestExample(c,s.thread)):e(raw)}</textarea></label>
    <div class="row">${fileInput(method.accept||'.json')}${btn('conn-example','Вставить пример','','plain',c.id)}</div>
    <p class="muted">${c.field?'Поле «'+e(c.field)+'». ':''}Проверка идёт в браузере. Не используйте рабочие документы, контакты и ключи. Выберите один вопрос для черновика.</p>
    ${method.route?serverCheck(s):''}
    <div class="row"><button class="primary" type="submit">${test?'Проверить формат':'Просмотреть вопросы'}</button>
      ${btn('conn-scheme','Схема подключения','','plain',c.id)}</div>
  </form>`
}

function questions(rows) {
  return `<form id="conn-questions"><p>Формат проверен. В чат попадёт только выбранный вопрос. Отправить его можно после просмотра черновика.</p>
    <fieldset class="conn-questions"><legend>Вопросы · ${rows.length}</legend>${rows.map((question,n)=>
    `<label><input type="radio" name="index" value="${n}" ${n===0?'checked':''}><span>${e(question)}</span></label>`).join('')}</fieldset>
    <div class="row"><button type="submit" class="primary">Перенести в чат</button>${btn('conn-back','Исправить')}</div></form>`
}


const addID = c => ({...c,id:crypto.randomUUID()})
const element = id => globalThis.document?.getElementById(id)
const storageWarning='Браузер не сохранил настройки. До закрытия вкладки можно скачать их через «Экспорт».'

function download(text) {
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
  const link=document.createElement('a')
  link.download='happy-connections.json'
  link.href=url
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

export function installConnections({s,modal,notice,render,copy,openConnection,post,serverMode,storage}) {
  let pending=null, incoming=null, last=null
  let preview, reviewed
  s.connections=[]
  s.connectionWarning=''
  try{
    storage??=globalThis.localStorage
    last=storage.getItem(storeKey)
    if(last)s.connections=importConnections(last).map(addID)
  }catch{
    s.connectionWarning=last?'Не удалось прочитать настройки. До перезагрузки используйте «Экспорт», чтобы сохранить новые подключения.':storageWarning
    storage=null
  }
  const dialog=element('dialog')
  dialog?.addEventListener('close',()=>{
    pending=null
    incoming=null
    preview=reviewed=undefined
    if(!dialog.open)dialog.querySelector('form[id^="conn-"]')?.remove()
  })
  const find=id=>s.connections.find(c=>c.id===id)
  function save(list,message) {
    checkNames(list)
    if(storage){
      try{
        if(storage.getItem(storeKey)!==last){
          notice('Настройки изменились в другой вкладке. Обновите страницу перед сохранением.')
          return
        }
        const raw=list.length?exportConnections(list):null
        if(raw===null)storage.removeItem(storeKey)
        else storage.setItem(storeKey,raw)
        last=raw
        s.connectionWarning=''
      }catch{s.connectionWarning=storageWarning}
    }
    s.connections=list
    dialog?.close()
    render()
    notice(s.connectionWarning||message)
  }

  async function checkServer() {
    if(!serverMode || s.status.local)return notice('Проверка сервера доступна в локальном портале.')
    const label=element('conn-status')
    const button=label?.previousElementSibling
    if(button?.disabled)return
    if(button)button.disabled=true
    const update=text=>{if(label)label.textContent=text;else notice(text)}
    update('Проверяю состояние API…')
    try{
      const data=await post('session',{dept:s.thread.dept})
      if(typeof data?.bridge!=='boolean')throw Error()
      if(!(data.version>=3)){
        s.status.bridge=false
        return update('Версия сервера устарела. Обновите портал и перезапустите Start-Mentor.cmd.')
      }
      s.status.bridge=data.bridge
      update(data.bridge?'Сервер принимает запросы. Проверьте доступ отдельным вызовом из приложения.':
        'Сервер доступен, приём запросов выключен. Проверьте настройки отдела и секрета.')
    }catch{
      s.status.bridge=false
      update('Не удалось проверить API. Убедитесь, что портал запущен и доступен.')
    }finally{if(button)button.disabled=false}
  }

  async function action(act,value='') {
    if(!act.startsWith('conn-'))return false
    const c=find(value)
    const item=c||(Object.hasOwn(methods,value)?example(value):null)
    switch(act){
      case 'conn-screen-info':modal('Как подключить 1С',screenSetup(s));break
      case 'conn-screen':
      case 'conn-screen-edit':{
        const current=act==='conn-screen-edit'?preview||reviewed:undefined
        preview=reviewed=undefined
        modal('Объяснить этот экран',screenEditor(current))
        break
      }
      case 'conn-screen-draft':{
        if(!reviewed)break
        const plan=screenPlan(reviewed)
        reviewed=undefined
        if(getTopic(plan.topic,s.thread.dept))
          openConnection({name:'Тренажёр 1С',app:'1c',question:plan.query+' '+plan.screen+'. '+plan.issue+'.'})
        break
      }
      case 'conn-new':
        modal('Новое подключение',editor({...example(item?.kind||'text'),name:''},s.thread))
        break
      case 'conn-edit':if(c)modal('Изменить подключение',editor(c,s.thread));break
      case 'conn-delete':
        if(c)modal('Удалить подключение?',`<p>Настройки «${e(c.name)}» исчезнут из этого браузера. Диалоги сохранятся. Серверный доступ не изменится.</p>
          <div class="row">${btn('conn-remove','Удалить','Trash2','danger',c.id)}${btn('close','Отмена')}</div>`)
        break
      case 'conn-remove':if(c)save(s.connections.filter(r=>r.id!==c.id),'Подключение удалено.');break
      case 'conn-guide':modal('Схема подключения',guide(s.connections));break
      case 'conn-api':
        modal('API наставника',`<p>${s.status?.bridge?'Внешний интерфейс включён на сервере.':'Для внешнего доступа нужен настроенный сервер.'} Приложение передаёт обезличенный вопрос с согласия сотрудника. Наставник возвращает подсказку и источник из доступных материалов.</p>
          <pre class="response">POST /api/v1/mentor/ask
Content-Type: application/json
Authorization: Bearer &lt;КЛЮЧ_ИНТЕГРАЦИИ&gt;

{"app":"1c","question":"Как найти документ в 1С?"}</pre>
          <p>Пример клиента 1С в файле <code>examples/one-c.bsl</code>. Настройка описана в <code>docs/bridge.md</code>. Отдел и ключ интеграции задаются на сервере отдельно от OpenAI. Не вставляйте ключи в чат.</p>`)
        break
      case 'conn-scheme':if(item)modal('Схема подключения',instructions(item,s));break
      case 'conn-copy':if(item)await copy(requestExample(item,s.thread));break
      case 'conn-endpoint':if(item && methods[item.kind].route)await copy(endpoint(methods[item.kind]));break
      case 'conn-status':await checkServer();break
      case 'conn-test':
      case 'conn-use':
        if(c)modal(act==='conn-test'?'Проверить формат':'Вопрос для чата',testForm(c,s,act==='conn-test'))
        break
      case 'conn-back':
        if(pending)modal('Вопрос для чата',testForm(pending.c,s,false,pending.raw))
        pending=null
        break
      case 'conn-example':{
        const input=element('conn-sample')?.elements.raw
        if(input && c){input.value=requestExample(c,s.thread);input.focus()}
        break
      }
      case 'conn-role':{
        const {dept,role}=s.thread
        const {app,question}=roleProfile(dept,role)
        if(value===app)openConnection({name:findApp(app).short,app,question})
        break
      }
      case 'conn-topic':{
        const app=findApp(value)
        if(!app)break
        const answer=tutor({dept:s.thread.dept,mode:s.thread.mode,role:s.thread.role,question:app.prompt,app:app.id},s.extra)
        modal('Пример подсказки',`<p class="muted">Учебный вопрос без обращения к программе.</p>
          <h3>${e(app.prompt)}</h3><p class="response">${e(answer.text)}</p>
          ${answer.source?btn('source',answer.source.source,'BookOpen','source',answer.source.id):''}
          <div class="row">${btn('choose-app','Открыть в чате','MessagesSquare','primary',app.id)}</div>`)
        break
      }
      case 'conn-import':
        modal('Импорт настроек',`<form id="conn-import" autocomplete="off">
          <label>Настройки в формате JSON<textarea name="raw" rows="5" spellcheck="false" maxlength="65536" required placeholder="Вставьте экспортированные настройки"></textarea></label>
          <div class="row">${fileInput('.json')}</div>
          <p class="muted">До 64 КБ. Проверьте названия и способы перед добавлением. Существующие подключения сохранятся.</p>
          <button type="submit" class="primary">Проверить настройки</button></form>`)
        break
      case 'conn-add':
        if(incoming)save([...incoming.map(addID),...s.connections],'Подключения добавлены.')
        incoming=null
        break
      case 'conn-export':
        if(s.connections.length)modal('Экспорт настроек',`<p>Файл содержит названия и способы подключения, темы и имена полей. Проверьте их перед передачей.</p>
          <textarea aria-label="Настройки для экспорта" rows="7" readonly>${e(exportConnections(s.connections))}</textarea>
          <div class="row">${btn('conn-download','Скачать JSON','Download','primary')}${btn('conn-copy-settings','Скопировать','Copy')}</div>`)
        break
      case 'conn-copy-settings':await copy(exportConnections(s.connections));break
      case 'conn-download':download(exportConnections(s.connections));break
      default:return false
    }
    return true
  }

  function submit(form,data) {
    if(!form.id.startsWith('conn-'))return false
    const id=form.dataset?.id
    const c=find(id)
    switch(form.id){
      case 'conn-screen-form':{
        const {action,issue,version,configuration='unf'}=data
        const screen=screenActions.find(x=>x.action===action)
        const packet={app:'1c',configuration,form:screen?.form,action,issue,version,confirmed:true}
        if(!demoVersions(configuration).some(([v])=>v===version) || !screenPlan(packet))throw Error('Проверьте выбранные признаки.')
        preview=packet
        reviewed=undefined
        modal('Проверьте признаки',screenPreview(packet))
        break
      }
      case 'conn-screen-preview':{
        if(!preview || data.confirm!=='yes')throw Error('Проверьте пример и подтвердите разбор.')
        reviewed=preview
        preview=undefined
        modal('Подсказка тренажёра',screenResult(screenPlan(reviewed),s.thread.dept))
        break
      }
      case 'conn-config':{
        const config=connectionConfig(data)
        if(id && !c)throw Error('Подключение уже удалено.')
        const next=c?s.connections.map(x=>x===c?{...config,id}:x):[addID(config),...s.connections]
        save(next,c?'Изменения сохранены.':'Настройки сохранены. Проверьте формат на примере.')
        break
      }
      case 'conn-import':{
        const list=importConnections(data.raw)
        checkNames([...s.connections,...list])
        incoming=list
        modal('Проверьте подключения',`<ol>${list.map(row=>`<li>${e(row.name)} · ${methods[row.kind].title} · ${e(byTopic(row.app))} ${e(row.field)}</li>`).join('')}</ol>
          <div class="row">${btn('conn-add','Добавить','Plus','primary')}${btn('conn-import','Исправить','','plain')}</div>`)
        break
      }
      case 'conn-sample':{
        if(!c)throw Error('Откройте подключение заново.')
        const rows=extractQuestions(c,data.raw)
        pending={c,rows,raw:data.raw}
        modal('Вопрос для чата',questions(rows))
        element('conn-questions')?.querySelector('input:checked')?.focus()
        break
      }
      case 'conn-questions':{
        if(!pending || !/^\d{1,2}$/.test(data.index) || !pending.rows[data.index])throw Error('Выберите вопрос.')
        const {name,app}=pending.c
        const question=pending.rows[data.index]
        pending=null
        openConnection({name,app,question})
        break
      }
      default:return false
    }
    return true
  }

  function input(field) {
    if(field.id==='conn-query'){
      const query=field.value.trim().toLowerCase()
      const matches=s.connections.filter(c=>[c.name,methods[c.kind].title,c.field,byTopic(c.app)]
        .join(' ').toLowerCase().includes(query))
      element('conn-list').innerHTML=matches.length?matches.map(customCard).join(''):
        '<p class="conn-no-results" role="status">Совпадений нет. Измените запрос или очистите поле.</p>'
      return true
    }
    if(field.form?.id!=='conn-config' || !['name','field'].includes(field.name))return false
    try{if(field.value)label(field.value);field.setCustomValidity('')}
    catch(err){field.setCustomValidity(err.message)}
    return true
  }

  function change(field) {
    if(field.form?.id==='conn-screen-form'&&field.name==='configuration'){
      element('conn-versions').innerHTML=versionsFor(field.value)
      return true
    }
    if(field.form?.id==='conn-config' && field.name==='kind'){
      const method=methods[field.value]
      const row=element('conn-field')
      row.hidden=!method.field
      row.querySelector('span').textContent=method.field||''
      field.form.elements.field.disabled=!method.field
      element('conn-hint').textContent=method.hint
      return true
    }
    if(field.id!=='conn-file')return false
    const file=field.files[0], target=field.form.elements.raw
    if(!file)return true
    field.value=''
    if(file.size>bytes){notice('Выберите файл до 64 КБ.');return true}
    const initial=target.value
    field.disabled=true
    file.arrayBuffer().then(buffer=>{
      const text=new TextDecoder('utf-8',{fatal:true}).decode(buffer)
      if(!target.isConnected)return
      if(initial!==target.value)return notice('Текст изменился. Если нужно, выберите файл ещё раз.')
      target.value=text
      target.focus()
    }).catch(()=>{if(target.isConnected)notice('Не удалось прочитать файл. Выберите текст в кодировке UTF-8.')})
      .finally(()=>{field.disabled=false})
    return true
  }

  return {action,submit,input,change}
}
