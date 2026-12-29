import { reasons,changeReview } from './catalog-rules.mjs'
import { memoContent } from './contributions.mjs'
import { findDept, getTopic } from './mentor.mjs'
import { e, btn, tool } from './views.mjs'
import { icon as i } from './icons.mjs'
import { roleProfile } from './profile.mjs'
import { riskReason } from './privacy.mjs'
import { reviewer } from './pilot.mjs'
import { interviewFields, experienceEnabled, gapTopic, shortInterview } from './experience-data.mjs'
import { experienceDetails, interviewEntry, interviewInputs, interviewStep, advanceInterview, shortQuestions, pairExercise, pairFeedback } from './experience-ui.mjs'

const storageKey = 'happy-legacy:memos:1'
const limit = 200
const maxBytes = 8192
const signature = 'Памятка · Хеппи Наследство'
const prefixes = ['1. ', '2. ', '3. ', 'Проверка — ']
const extended = [...prefixes,...Object.values(interviewFields).map(([label])=>label+' — ')]
const invalidText = 'Проверьте название, три шага и результат. Уберите ссылки, контакты, секреты и команды для ИИ.'
const invalidFile = 'Нужна памятка из приложения целиком. Скопируйте её заново или выберите исходный файл .txt до 8 КБ.'
// Начало и завершение зависят от отдела, ключевое действие — от должности.
const memoSteps = {
  warehouse: ['Найдите нужную строку в накладной или заявке.', 'Запишите фактическое количество по каждой позиции и отметьте расхождения.'],
  sales: ['Выпишите из заявки товар, варианты и количество.', 'Соберите условия в один черновик и отметьте, что ещё нужно согласовать.'],
  support: ['Сопоставьте сообщение покупателя с данными заказа.', 'Сформулируйте следующий шаг и проверьте его по инструкции отдела.'],
  content: ['Найдите утверждённые данные по артикулу и варианту товара.', 'Отметьте спорные места и повторите сверку после правки.'],
  marketing: ['Выпишите из условий акции товары, размер скидки и даты.', 'Проверьте исправленную версию в предпросмотре перед запуском.'],
  hr: ['Выберите одну типичную задачу на первую неделю.', 'Внесите в план срок, способ проверки и того, кто даст обратную связь.'],
  it: ['Назовите систему и опишите ожидаемый результат.', 'Запишите шаги до сбоя и фактический результат на учебных данных.'],
  finance: ['Найдите заказ и соответствующую версию счёта.', 'Опишите расхождение и отметьте, что нужно подтвердить у ответственного.'],
  purchasing: ['Укажите, сколько единиц товара нужно и к какому сроку.', 'Запишите сопоставимые условия и вопросы для уточнения у поставщика.'],
  logistics: ['Уточните номер отправления, обещанный срок и часовой пояс.', 'Запишите отклонение от плана и то, что ещё нужно уточнить.'],
  analytics: ['Уточните период и условия отбора в каждом отчёте.', 'Покажите на одном номере заказа, почему результаты различаются.'],
  management: ['Выберите исполнителя и сформулируйте поручение.', 'Попросите исполнителя назвать срок и показать пример результата.'],
}
function memoExample({dept,role},topic) {
  // Для памятки по общей справке из чата важнее шаги выбранной темы.
  if(topic?.dept==='all') return topic
  const {question:title,example:scenario,focus,check}=roleProfile(dept,role)
  const [start,finish]=Object.hasOwn(memoSteps,dept)?memoSteps[dept]:
    ['Запишите задачу своими словами.', 'Договоритесь о сроке проверки.']
  return {title,scenario,steps:[start,focus,finish],check}
}
function sampleCard(thread,collapsed) {
  const row=memoExample(thread)
  const sample=`<article class="memo-sample">
    <div><div class="memo-caption">${i('Lightbulb',18)}Учебный пример</div><p>${e(row.scenario)}</p></div>
    ${content(row)}</article>`
  return collapsed?`<details><summary class="plain">Пример памятки по вашей задаче ${i('ChevronDown',16)}</summary>${sample}</details>`:sample
}

// Один и тот же обычный текст можно прочесть без приложения или импортировать.
// В нём нет профиля, отдела, идентификаторов, переписки и статуса публикации.
export function memoText(input) {
  const {title, steps, check, interview} = memoContent(input)
  return [signature, title, '', ...steps.map((step,n)=>prefixes[n]+step), '', prefixes[3]+check,
    ...Object.values(interview||{}).map((value,n)=>extended[n+4]+value)].join('\n')
}

export function parseMemoText(text) {
  if (typeof text!=='string' || text.length>maxBytes || new TextEncoder().encode(text).length>maxBytes)
    throw Error(invalidFile)
  const [header,title,...lines] = text.trim().split(/\r\n?|\n/).filter(line=>line.trim())
  const detail = lines.length===extended.length
  if (header!==signature || !detail && lines.length!==4 || !lines.every((line,n)=>line.startsWith(extended[n])))
    throw Error(invalidFile)
  const [first,second,third,check,...rest] = lines.map((line,n)=>line.slice(extended[n].length))
  const interview=detail?Object.fromEntries(Object.keys(interviewFields).map((key,n)=>[key,rest[n]])):undefined
  return memoContent({title,steps:[first,second,third],check,interview})
}

export function restoreMemos(raw) {
  let rows
  try { rows = JSON.parse(raw) } catch { return [] }
  if (!Array.isArray(rows)) return []
  const result = [], seen = new Set()
  for (const row of rows.slice(0,limit)) {
    if (!row || typeof row.id!=='string' || !/^m-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(row.id)
      || seen.has(row.id) || !findDept(row.dept) || !['new','pro','received'].includes(row.origin)
      || !Number.isSafeInteger(row.updated) || row.updated<0 || row.updated>8.64e15) continue
    try {
      const {id,dept,origin,updated} = row
      const sourceClip=typeof row.sourceClip==='string'&&/^[a-f0-9-]{36}$/i.test(row.sourceClip)?row.sourceClip:''
      if(row.role!==undefined&&!findDept(dept).roles.includes(row.role))continue
      const role=row.role
      result.push({id,dept,origin,updated,...(sourceClip?{sourceClip}:{}),...(role?{role}:{}),...memoContent(row)})
      seen.add(id)
    } catch { /* Повреждённая запись не мешает восстановить соседние. */ }
  }
  return result
}

function sameText(a,b) {
  return a.title===b.title && a.check===b.check && a.steps.every((step,n)=>step===b.steps?.[n])
    && Object.keys(interviewFields).every(key=>a.interview?.[key]===b.interview?.[key])
}

function canSubmit(s,row) {
  return s.thread.mode==='pro' && row?.origin==='pro' && row.dept===s.thread.dept
    && (!row.interview || experienceEnabled(s))
    && !s.records.some(r=>r.dept===row.dept && r.status!=='revoked' && sameText(row,r))
}

function content(row) {
  return `<div class="memo-content"><h3>${e(row.title)}</h3>
    <ol>${row.steps.map(line=>`<li>${e(line)}</li>`).join('')}</ol>
    <div class="memo-check">${i('CircleCheck',19)}<div><b>Как себя проверить</b><p>${e(row.check)}</p></div></div>
    ${experienceDetails(row)}</div>`
}

const proposeButton = (s,row) => canSubmit(s,row)
  ? btn('memo-preview','Предложить отделу','Users','button',row.id) : ''
const date = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric'})
const statusNames = {pending:'На проверке',published:'В памяти отдела',revoked:'Отозвана'}

function personalCard(s,row) {
  const label = row.origin==='received' ? 'От коллеги' :
    row.origin==='new' && s.thread.mode==='pro' ? 'Создана в режиме новичка' : 'Моя памятка'
  return `<article class="memo-card">
    <div class="memo-meta">${i(row.origin==='received'?'UserRound':'NotebookPen',16)}
      ${label}${row.interview?' · Интервью':''} · ${e(date.format(row.updated))}</div>
    <h3>${e(row.title)}</h3>
    <p>${e(row.check)}</p>
    <div class="row">${btn('memo-open','Открыть','BookOpen','button',row.id)}
    ${btn('memo-share','Передать','Share2','button',row.id)}${proposeButton(s,row)}</div>
  </article>`
}

function teamCard(row) {
  const published = row.status==='published'
  return `<article class="memo-card">
    <div class="memo-meta memo-${row.status}">${i(published?'ShieldCheck':row.status==='pending'?'Clock3':'CircleMinus',16)}
      ${statusNames[row.status]}${row.interview?' · С практикой':''}</div>
    <h3>${e(row.title)}</h3><p>${e(row.check)}</p>
    <div class="row">
      ${published ? btn('memo-read','Читать','BookOpen','button',row.id)+btn('ask-note','Спросить наставника','MessagesSquare','plain',row.id) : ''}
      ${published && row.interview ? btn('memo-train','Разобрать две ситуации','ClipboardCheck','primary',row.id) : ''}
      ${row.status==='pending' ? btn('review','Проверить','ClipboardCheck','button',row.id) : ''}
      ${row.status==='revoked' ? btn('review','Открыть','BookOpen','button',row.id) : ''}
    </div>
  </article>`
}

const lower = text => text.toLowerCase().replaceAll('ё','е')
const queryFor = s => s.memoQuery && s.memoQuery.dept===s.thread.dept && s.memoQuery.role===s.thread.role ? s.memoQuery.text : ''
function lists(s) {
  const {dept,mode} = s.thread
  const pro = mode==='pro'
  const query = lower(queryFor(s)).trim()
  const matches = row => row.dept===dept && (!query || lower([row.title,...row.steps,row.check,...Object.values(row.interview||{})].join(' ')).includes(query))
  const own = (s.memoShelf?.rows || []).filter(row=>matches(row)&&(!row.role||row.role===s.thread.role))
  const team = s.records.filter(row=>typeof row?.status==='string' && Object.hasOwn(statusNames,row.status)
    && (reviewer(s) || row.status==='published') && matches(row))
  if (query && !own.length && !team.length)
    return '<p class="memo-empty">Совпадений нет. Попробуйте другое слово или очистите поиск.</p>'
  const heading = (title,count) => `<h2>${title} <span>${count}</span></h2>`
  return `${own.length || !query ? `<section>${heading('Мои памятки',own.length)}
    ${!query?sampleCard(s.thread,own.length||team.length):''}
    ${own.length ? `<div class="memo-grid">${own.map(row=>personalCard(s,row)).join('')}</div>` :
      team.length ? '<p class="memo-hint">Уже есть текст от коллеги? Нажмите «Получить», чтобы сохранить свою копию.</p>' : ''}
    </section>` : ''}
    ${team.length || (pro && !query) ? `<section>${heading('Памятки отдела',team.length)}
      ${pro ? `<p class="memo-hint">Предложить отделу можно свой приём, записанный в режиме «Я уже работаю». ${s.account?'Публикацию подтверждает другой сотрудник с правами эксперта.':'В демо заявку можно проверить в роли эксперта.'}
        ${s.status.local?'Память отдела работает только в этом браузере.':'Проверенные советы доступны на этом локальном сервере.'}</p>` : ''}
      ${team.length ? `<div class="memo-grid">${team.map(teamCard).join('')}</div>` : ''}
    </section>` : ''}`
}

export function memosView(s) {
  const {dept,mode,role} = s.thread
  const {goal}=roleProfile(dept,role)
  const hasRows = s.memoShelf?.rows.some(row=>row.dept===dept&&(!row.role||row.role===role))
    || s.records.some(row=>row.dept===dept && (reviewer(s) || row.status==='published'))
  return `<div class="sub memo-page">
    <div class="between memo-head"><h1>Памятки</h1><div class="row">
      ${btn('memo-new','Создать памятку','Plus','primary')}${btn('memo-import','Получить','FolderOpen')}
      ${mode==='pro'?btn('interview','Короткое интервью','MessagesSquare'):''}
    </div></div>
    <p class="memo-lead">${mode==='pro'?
      `Опишите в трёх шагах свой приём для задачи «${e(goal)}» и добавьте проверку для коллеги.`:
      `Начните с задачи «${e(goal)}». Запишите три шага и способ проверить себя.`}</p>
    ${interviewEntry(s)}
    <div class="memo-toolbar">
      <div class="memo-meta">${i('Lock',15)}${e(findDept(dept)?.name)} · ${role?e(role)+' · ':''}${s.memoShelf?.temporary?'Личные записи только до закрытия вкладки':'Личные записи в этом браузере'}</div>
      ${hasRows || queryFor(s) ? `<input type="search" id="memo-search" aria-label="Поиск по памяткам" placeholder="Поиск по памяткам" maxlength="120" value="${e(queryFor(s))}">` : ''}
    </div>
    <div id="memo-lists">${lists(s)}</div>
  </div>`
}

// В черновик попадают только видимые поля разбора. Не переносим текст ТЗ,
// вложения, переписку и данные из отозванной памятки.
function guideDraft(message) {
  if (message?.role!=='assistant' || !message.guide || message.branchCell ||
      message.source && (message.brief!==true || message.source.kind==='team')) return
  const {title,steps,check}=message.guide
  const skipped={hint:'Часть ответа не подходит для памятки. Запишите приём своими словами.'}
  if (!Array.isArray(steps) || !steps.length || steps.length>6) return skipped
  const selected=steps.slice(0,3)
  const fields=[title,...selected,check]
  if (fields.some(value=>typeof value!=='string'||value.length>750) || riskReason(fields.join(' '))) return skipped
  let shortened=false
  const fit=(value,limit)=>{
    if (value.length<=limit) return value
    shortened=true
    return value.slice(0,limit-1).replace(/[\uD800-\uDBFF]$/u,'')+'…'
  }
  try {
    // Проверяем содержимое по тем же правилам, что при сохранении.
    // Недостающие действия сотрудник допишет в пустые обязательные поля.
    const row=memoContent({title:fit(title,120),steps:[0,1,2].map(n=>fit(selected[n]??'…',400)),check:fit(check,400)})
    row.steps.length=selected.length
    const hint=steps.length>3?'Перенесены первые три шага. Сверьте их с полным разбором.':
      steps.length<3?'Допишите недостающие шаги.':'Проверьте черновик из ответа наставника.'
    return {...row,hint:hint+(shortened?' Длинные фрагменты сокращены.':'')}
  } catch { return skipped }
}

function formView(thread,row={},topic,quick=false) {
  const example = row.hint?{}:memoExample(thread,topic)
  const labels = quick?['Что сделать сначала?','Что сделать дальше?','Чем закончить?']:['С чего начать?', 'Какой приём помогает?', 'Чем закончить?']
  const hint = (value,suggestion) => !value&&suggestion?` placeholder="${e(suggestion)}"`:''
  return `<form id="memo-form" autocomplete="off">
    ${row.hint?`<p class="muted">${e(row.hint)}</p>`:''}
    ${!row.title && example.scenario?`<p class="muted">Учебная ситуация. ${e(example.scenario)}</p>`:''}
    <p class="muted">Используйте вымышленный пример без имён, контактов и ссылок. Сначала памятка сохранится у вас.</p>
    <label>${quick?'Какой вопрос вы часто слышите?':'Название памятки'}<input name="title" maxlength="120" required value="${e(row.title)}"${hint(row.title,example.title)}></label>
    ${labels.map((label,n)=>`<label>${n+1}. ${label}
      <textarea name="step${n}" rows="2" maxlength="400" required${hint(row.steps?.[n],example.steps?.[n])}>${e(row.steps?.[n])}</textarea></label>`).join('')}
    <label>Как проверить результат?<textarea name="check" rows="2" maxlength="400" required${hint(row.check,example.check)}>${e(row.check)}</textarea></label>
    ${quick?'<p class="muted">После сохранения проверьте текст. Вы сможете отдельно предложить его отделу.</p>':row.interview?interviewInputs(row):thread.mode==='pro'&&(!row.id||row.origin==='pro')?shortQuestions():''}
    <button class="primary" type="submit">Сохранить у себя</button>
  </form>`
}

function importView() {
  return `<form id="memo-import" autocomplete="off">
    <p>Вставьте весь текст от коллеги или выберите файл памятки. Сначала вы увидите, что в ней написано.</p>
    <label>Текст памятки<textarea name="text" rows="6" placeholder="${signature}…" required></textarea></label>
    <div class="row">
      <button class="primary" type="submit">Посмотреть</button>
      <label class="button memo-file">${i('FolderOpen',18)}Выбрать файл
        <input type="file" id="memo-file" accept=".txt,text/plain" aria-label="Выбрать файл памятки">
      </label>
    </div>
    <p class="muted">Подходит файл .txt из приложения до 8 КБ. Чтение происходит на этом устройстве.</p>
  </form>`
}

function download(row) {
  const file = new Blob([memoText(row)],{type:'text/plain;charset=utf-8'})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = 'Памятка.txt'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

export function installMemos({s,modal,notice,render,copy,contribute,storage,post}) {
  const shelf = {rows:[],temporary:false}
  const visible=row=>row.dept===s.thread.dept&&(!row.role||row.role===s.thread.role)
  // Список для поиска и карты ограничен активной должностью. Архив других ролей остаётся на месте.
  s.memoShelf={get rows(){return shelf.rows.filter(visible)},get temporary(){return shelf.temporary}}
  let raw, active
  globalThis.document?.getElementById?.('dialog')?.addEventListener?.('close',event=>{
    if(!event.target.open)active=null
  })
  const current = id => shelf.rows.find(row=>visible(row)&&row.id===id)
  const stale = 'Памятка изменилась или недоступна. Закройте окно и откройте её заново.'
  function sync() {
    if (shelf.temporary) return
    try {
      storage ??= globalThis.localStorage
      const value = storage.getItem(storageKey)
      if (value!==raw) {
        shelf.rows = restoreMemos(value)
        raw = value
      }
    } catch { shelf.temporary = true }
  }
  sync()
  globalThis.addEventListener?.('storage',event=>{
    if (shelf.temporary || event.key!==null && event.key!==storageKey) return
    sync()
    if (s.page==='share') render()
  })
  function commit(rows) {
    if (!shelf.temporary) {
      try {
        const value = JSON.stringify(rows)
        storage.setItem(storageKey,value)
        raw = value
      } catch { shelf.temporary = true }
    }
    shelf.rows = rows
    s.memoQuery = null
    if (s.page==='share') render()
  }
  function show(view,row,title,body,original=row) {
    active = {view,row,original,dept:s.thread.dept,role:s.thread.role,mode:s.thread.mode}
    modal(title,body)
  }
  // Отправить, перезаписать или удалить можно только просмотренную версию.
  function viewed(view) {
    const row = active?.original
    if (active?.view!==view || active.dept!==s.thread.dept || active.role!==s.thread.role || active.mode!==s.thread.mode) throw Error(stale)
    if (!row?.id) return active.row
    const saved = current(row.id)
    if (!saved || saved.updated!==row.updated || saved.origin!==row.origin || !sameText(row,saved)) throw Error(stale)
    return active.row
  }
  function open(row) {
    show('read',row,row.origin==='received'?'Памятка от коллеги':'Моя памятка',`
      ${content(row)}
      ${row.interview && !experienceEnabled(s)?'<p>Для передачи интервью на проверку нужен сервер 0.10. Личная копия доступна в этой версии.</p>':''}
      <div class="row memo-actions">
        ${btn('memo-share','Передать коллеге','Share2','primary',row.id)}${proposeButton(s,row)}
        ${tool('memo-edit','Изменить памятку','PencilLine',row.id)}${tool('memo-delete','Удалить памятку','Trash2',row.id)}
      </div>`)
  }
  function interview(index=0,answers={}) {
    show('interview',{index,answers},'Интервью с наставником',interviewStep(index,answers,memoExample(s.thread)))
  }
  function previewInterview(input,previous) {
    const source=active?.source
    const preview=memoContent(input)
    show('interview-preview',preview,'Памятка и задание',`${content(preview)}
      <p>Проверьте все условия. Копия останется у вас. Публикацию в отделе можно предложить отдельно после сохранения.</p>
      <div class="row">${btn('memo-interview-save','Сохранить у себя','Bookmark','primary')}
      ${btn('memo-interview-edit','Исправить текст','PenLine')}
      ${btn('memo-interview-stop','Не сохранять','X','plain')}</div>`,previous)
    active.source=source
  }
  async function exercise(id) {
    const row=s.records.find(item=>item.id===id && item.dept===s.thread.dept &&
      item.status==='published' && item.interview)
    if(!row)throw Error('Это упражнение уже недоступно. Обновите список памяток.')
    if(!s.status.local && experienceEnabled(s)){
      const {dept}=s.thread
      s.busy=true
      let record
      try{
        const reply=await post('experience',{action:'read',dept,id})
        record=reply.record
      }finally{s.busy=false}
      if(dept!==s.thread.dept)throw Error(stale)
      if(record?.dept!==dept || record.id!==id || record.status!=='published' || !sameText(row,record)){
        s.records=s.records.filter(r=>r.id!==id)
        if(s.extra)s.extra=s.extra.filter(r=>r.id!==id)
        render()
        throw Error(stale)
      }
    }
    return row
  }
  // Общая модалка выбирает первое текстовое поле. Здесь сначала нужно
  // прочитать обе ситуации, иначе клавиатура телефона закроет условия.
  function focusExercise() {
    const form=globalThis.document?.getElementById?.('memo-practice')
    if(!form)return
    form.querySelector('input[type=radio]')?.focus({preventScroll:true})
    const dialog=form.closest('dialog')
    if(dialog)dialog.scrollTop=0
  }
  function save(content,origin,previous) {
    const rows = shelf.rows.filter(row=>row.id!==previous?.id)
    const source=active?.source
    if(source&&(!source.valid()||rows.some(row=>row.sourceClip===source.id)))throw Error(stale)
    if (rows.some(row=>row.dept===s.thread.dept && (!row.role||row.role===s.thread.role) && sameText(content,row)))
      throw Error('Такая памятка уже есть у вас в этом отделе.')
    if (rows.length>=limit) throw Error('Сохранено 200 памяток. Удалите ненужную и попробуйте снова.')
    const sourceClip=source?.id||previous?.sourceClip
    const row = {id:previous?.id || 'm-'+crypto.randomUUID(),dept:s.thread.dept,role:s.thread.role,origin,
      updated:Date.now(),...(sourceClip?{sourceClip}:{}),...content}
    commit([row,...rows])
    open(row)
    notice(shelf.temporary?'Браузер не записал изменения. До закрытия вкладки сохраните файл.':'Памятка сохранена у вас.')
  }
  function receive(text) {
    viewed('import')
    const row = parseMemoText(text)
    show('incoming',row,'Памятка от коллеги',`${content(row)}
      <p class="muted">Сверьте совет с правилами отдела. Копия останется у вас.</p>
      <div class="row">${btn('memo-keep','Сохранить у себя','Plus','primary')}${btn('close','Отмена')}</div>`)
  }
  function assignedGaps() {
    if(!experienceEnabled(s) || !reviewer(s))return []
    return (s.experts?.gapRows?.()||[]).filter(r=>r.dept===s.thread.dept&&r.mineToWrite&&r.status==='assigned')
      .map(r=>gapTopic(r.code)).filter(Boolean)
  }
  function preview(row) {
    if (!canSubmit(s,row)) throw Error(stale)
    const topics=assignedGaps()
    show('preview',row,'Предложить отделу',`${content(row)}
      <form id="memo-proposal">
        <p>Проверьте текст для отдела «${e(findDept(row.dept).name)}».
        ${s.status.local?'В автономном файле заявка останется в браузере.':'Заявка сохранится на локальном сервере.'}
        ${row.interview?'В заявку войдут также исключения и учебная ситуация. ':''}
        Наставник сможет использовать копию после одобрения ${s.account?'другим экспертом отдела':'экспертом в демо'}.</p>
        ${topics.length?`<label>Связать с пробелом в памяти отдела
          <select name="gap"><option value="">Не связывать</option>
          ${topics.map(t=>`<option value="${t.code}">${e(t.title)}</option>`).join('')}</select>
          <small>Выберите тему, если памятка отвечает на этот вопрос. После публикации повторим поиск.</small></label>`:''}
        <label class="inline"><input name="confirmed" type="checkbox" required value="yes">
          Я проверил приём на практике и разрешаю добавить этот текст в память отдела.</label>
        <div class="row"><button type="submit" class="primary">Передать на проверку</button>
          ${btn('memo-edit','Исправить','PencilLine','button',row.id)}</div>
      </form>`)
    active.gaps=topics.map(t=>t.code)
  }
  async function memoCheck(row,act='memo-info'){
    const {dept,id}=row,verify=act==='memo-verify',item=globalThis.document?.getElementById?.('memo-check-state')
    if(!item||active?.view!=='team'||active.row!==row||s.thread.dept!==dept||item.dataset.busy)return
    const online=s.status?.memoReview,local=!s.account&&!online
    if(!online&&!local){item.textContent='Для проверки актуальности нужно обновить сервер.';return}
    const reason=item.querySelector('select')?.value
    if(act!=='memo-info'&&!confirm(verify?'Подтвердить сверку инструкции и снять замечания?':local?'Сохранить отметку для учебных ролей в этом браузере?':'Добавить отметку к памятке для отдела? Без текста работы и вашего имени.'))return
    item.dataset.busy='1'
    try{
      let review
      if(online){
        const result=await post('board',{dept,mode:s.thread.mode,id,action:act,reason,confirmed:act!=='memo-info'})
        review=result.review
      }else{
        const key='hm:memo-check:demo:'+dept+':'+id
        review=JSON.parse(storage.getItem(key)||'{}')
        if(act!=='memo-info'){
          if(verify&&!reviewer(s))throw Error(stale)
          review=changeReview({kind:'lesson',author:'expert',review},{action:verify?'verify':'flag',confirmed:true,reason,version:id.slice(-8)},'expert',Date.now())
          storage.setItem(key,JSON.stringify(review))
        }
      }
      if(!item.isConnected||active?.row!==row)return
      const flags=(review.flags||[]).filter(k=>Object.hasOwn(reasons,k)).map(k=>reasons[k])
      item.innerHTML=`<small>${local?'Учебные отметки только в этом браузере. ':''}${review.verified?'Проверено экспертом · '+e(date.format(review.verified)):'Дата последней сверки не указана.'}</small>
      ${flags.length?`<p>Требует сверки · ${e(flags.join(' · '))}</p>`:''}
      <label>Что устарело<select>${Object.entries(reasons).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>
      <div class="row">${btn('memo-flag','Сообщить об ошибке','CircleAlert','button',id)}${reviewer(s)?btn('memo-verify','Шаги проверены','CircleCheck','button',id):''}</div>`
    }catch{item.textContent='Сверку подтвердить не удалось. Проверьте подключение и доступность версии.'}
    finally{delete item.dataset.busy}
  }
  async function action(act,val) {
    if (!act.startsWith('memo-')) return false
    if (s.busy) return true
    sync()
    const row = current(val)
    switch (act) {
      case 'memo-quick':
        if(s.thread.mode==='pro')show('edit',null,'Поделиться опытом',formView(s.thread,{},null,true))
        break
      case 'memo-interview':
        if(s.thread.mode==='pro')interview()
        break
      case 'memo-interview-back': {
        const {index,answers}=viewed('interview')
        const form=globalThis.document?.getElementById('memo-interview')
        const data=form?Object.fromEntries(new FormData(form)):{}
        if(index>0)interview(index-1,{...answers,...data})
        break
      }
      case 'memo-interview-stop':
        active=null
        document.getElementById('dialog').close()
        break
      case 'memo-interview-edit': {
        const source=active.source
        const preview=viewed('interview-preview')
        show('edit',preview,'Изменить памятку и задание',formView(s.thread,preview),active.original)
        active.source=source
        break
      }
      case 'memo-interview-save':save(viewed('interview-preview'),'pro',active.original);break
      case 'memo-train': {
        const row=await exercise(val)
        const stopIndex=crypto.getRandomValues(new Uint8Array(1))[0]%2
        show('exercise',{version:row.id,stopIndex},'Две похожие ситуации',pairExercise(row,stopIndex,{},false,!s.status.local))
        focusExercise()
        break
      }
      case 'memo-new': {
        const message = s.thread.messages?.[val]
        const source = message?.source
        const topic = source && getTopic(source.id,s.thread.dept,s.extra)
        const draft=guideDraft(message)??{title:topic?.title}
        show('edit',null,'Создать памятку',formView(s.thread,draft,topic))
        break
      }
      case 'memo-import': show('import',null,'Получить памятку',importView()); break
      case 'memo-keep': save(viewed('incoming'),'received'); break
      case 'memo-flag':
      case 'memo-verify':
        if(active?.view==='team'&&active.row?.id===val&&s.records.some(x=>x.id===val&&x.status==='published'&&x.dept===s.thread.dept))await memoCheck(active.row,act)
        break
      case 'memo-read': {
        const approved = s.records.find(r=>r.id===val && r.dept===s.thread.dept && r.status==='published')
        if (!approved) throw Error(stale)
        show('team',approved,'Опыт коллег',content(approved)+`<details class="hm"><summary>Актуальность памятки · версия ${e(val.slice(-8))}</summary><p>Создана ${e(date.format(approved.createdAt))}. Имя автора скрыто.</p><div id="memo-check-state" role="status">Проверяем доступ…</div></details>`+(reviewer(s)
          ? `<div class="row">${btn('review','Отозвать из памяти','RotateCcw','button',approved.id)}</div>` : ''))
        await memoCheck(approved)
        break
      }
      case 'memo-open':
      case 'memo-edit':
      case 'memo-delete':
      case 'memo-share':
      case 'memo-preview':
        if (!row) throw Error(stale)
        if (act==='memo-open') open(row)
        if (act==='memo-edit') show('edit',row,'Изменить памятку',formView(s.thread,row))
        if (act==='memo-delete') show('delete',row,'Удалить личную памятку?',`
          <h3>${e(row.title)}</h3><p>Копии, которые вы передали коллегам, сохранятся.</p>
          <div class="row">${btn('memo-remove','Удалить','Trash2','danger')}${btn('close','Отмена')}</div>`)
        if (act==='memo-share') show('share',row,'Передать коллеге',`${content(row)}
          <p>Проверьте, что здесь нет личных данных. Передайте текст или файл сами по согласованному каналу.
            Коллега откроет раздел «Памятки» и нажмёт «Получить».</p>
          <div class="row">${btn('memo-copy','Скопировать текст','Copy','primary')}${btn('memo-download','Скачать .txt','Download')}</div>`)
        if (act==='memo-preview') preview(row)
        break
      case 'memo-remove': {
        const selected = viewed('delete')
        commit(shelf.rows.filter(item=>item!==selected))
        document.getElementById('dialog').close()
        notice(shelf.temporary?'Изменение только в этой вкладке. Хранилище недоступно.':'Личная памятка удалена.')
        break
      }
      case 'memo-copy': await copy(memoText(viewed('share'))); break
      case 'memo-download': download(viewed('share')); break
      default: return false
    }
    return true
  }
  async function submit(form,data) {
    if (!form.id.startsWith('memo-')) return false
    if (s.busy) return true
    sync()
    if (form.id==='memo-import') receive(data.text)
    else if (form.id==='memo-practice') {
      const {version,stopIndex}=viewed('exercise')
      const reason=typeof data.reason==='string'?data.reason.trim():''
      if(reason.length<12 || reason.length>500 || riskReason(reason))
        throw Error('Опишите причину остановки своими словами. Уберите контакты и секреты.')
      const approved=await exercise(version)
      if(active?.view!=='exercise' || active.row.version!==version)return true
      if(data['case'+stopIndex]!=='stop' || data['case'+(1-stopIndex)]!=='go'){
        modal('Попробуйте ещё раз',pairExercise(approved,stopIndex,data,true,!s.status.local))
        focusExercise()
      }else show('feedback',null,'Сверка решений',pairFeedback(approved,stopIndex,reason))
    }
    else if (form.id==='memo-interview') {
      const {index,answers}=viewed('interview')
      const result=advanceInterview(index,answers,data)
      if(result.memo)previewInterview(result.memo)
      else interview(index+1,result.answers)
    }
    else if (form.id==='memo-form') {
      const previous = viewed('edit')
      const origin = previous?.origin==='received' ? 'received'
        : previous?.origin==='new' || s.thread.mode!=='pro' ? 'new' : 'pro'
      const {title,step0,step1,step2,check} = data
      const interview=previous?.interview?Object.fromEntries(Object.keys(interviewFields).map(key=>[key,data[key]])):
        origin==='pro'?shortInterview(data):undefined
      const clean=memoContent({title,steps:[step0,step1,step2],check,interview})
      if(interview&&!previous?.interview)previewInterview(clean,previous)
      else save(clean,origin,active.original)
    } else if (form.id==='memo-proposal') {
      const row = viewed('preview')
      if (!canSubmit(s,row)) throw Error(stale)
      if (data.confirmed!=='yes') throw Error('Подтвердите согласие на передачу текста.')
      if (data.gap && (!active.gaps.includes(data.gap) || !assignedGaps().some(t=>t.code===data.gap)))throw Error(stale)
      s.busy = true
      try {
        await contribute({action:'submit',mode:'pro',confirmed:true,dept:row.dept,...memoContent(row),
          ...(data.gap?{gap:data.gap,insight:'manual'}:{})})
        active = null
      } finally { s.busy = false }
    } else return false
    return true
  }
  function input(field) {
    if (field.id!=='memo-search') return false
    s.memoQuery = {dept:s.thread.dept,role:s.thread.role,text:field.value}
    document.getElementById('memo-lists').innerHTML = lists(s)
    return true
  }
  async function change(field) {
    if (field.id!=='memo-file') return false
    const file = field.files[0], context = active
    if (!file) return true
    try {
      if (!file.size || file.size>maxBytes) throw Error(invalidFile)
      const text = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      if (field.closest('dialog')?.open && active===context && field.files[0]===file) receive(text)
    } catch (error) {
      if (active===context) notice(error.message==='INVALID_CONTRIBUTION' ? invalidText : invalidFile)
    } finally { if (field.files[0]===file) field.value = '' }
    return true
  }
  function fromLesson(message){
    const draft=guideDraft(message)
    if(!draft)return notice('Проверьте материал урока перед созданием памятки.')
    show('edit',null,'Памятка по шагу',formView(s.thread,draft))
  }
  function fromClip(text,training=false,link=null){
    const parts=text.split(/\n+|(?<=[.!?])\s+(?=[А-ЯЁA-Z])/u).map(x=>x.trim()).filter(Boolean)
    const steps=parts.slice(0,3).map(x=>Array.from(x).slice(0,400).join('').slice(0,400).replace(/[\ud800-\udbff]$/,''))
    const hint=training?'Это заготовка по навыку. Запишите свой пример и способ проверки, уберите личные данные. Текст вашей работы не переносился.':'Проверьте порядок и допишите шаги. Исходный фрагмент остаётся в личных ячейках.'
    const source=`<details><summary>Исходный фрагмент</summary><p class="hm-pre">${e(text)}</p></details>`
    show('edit',null,training?'Сохранить свой способ работы':'Из фрагмента в памятку',source+formView(s.thread,{steps,hint}))
    active.source=link
  }
  function personal(){
    sync()
    return s.memoShelf.rows
  }
  return {action,submit,input,change,fromLesson,fromClip,personal}
}
