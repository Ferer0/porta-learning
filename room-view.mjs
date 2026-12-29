import { withEvidence } from './work-evidence.mjs'
import { btn,e } from './views.mjs'
import { icon as ic } from './icons.mjs'
import { date,row,ok,check,select,info } from './field-ui.mjs'
import { seats,verbs,signoff,reviewable } from './room-state.mjs'

export const rb=(act,label,value='',kind='button',glyph='')=>btn('rm-'+act,label,glyph,kind,value)
export const who=(id,team)=>team?id:seats[id]||id
const person=(id,team)=>e(who(id,team))
const pill=(v,cls='')=>`<span class="rm-badge ${cls}">${e(v)}</span>`
const text=(label,v)=>v?`<div class="rm-copy"><small>${e(label)}</small><p>${e(v)}</p></div>`:''
const progress=(d,n)=>`<div class="rm-bar"><progress value="${d}" max="${n}"></progress><span>${d} из ${n}</span></div>`
const logo=kind=>`<span class="rm-logo ${kind}">${ic(kind==='lesson'?'GraduationCap':'Workflow',22)}</span>`
const kindName=k=>k==='lesson'?'Групповой урок':'Рабочий процесс'
const tab=(v,title,active)=>`<button type="button" class="plain" data-act="rm-tab" data-value="${e(v)}" aria-pressed="${v===active}">${e(title)}</button>`
const tabs=(options,active)=>'<div class="fd-tabs rm-tabs">'+options.map(([k,v])=>tab(k,v,active)).join('')+'</div>'
const avatar=(id,team)=>`<span title="${person(id,team)}" class="rm-avatar">${e(who(id,team).slice(0,2).toUpperCase())}</span>`
const canEdit=(r,me)=>r.editor===me&&!r.offer&&!r.finished
export function box(key,label,value,max,lines=2,props='',placeholder=''){
  return `<label class="rm-label">${e(label)}<textarea spellcheck="true" rows="${lines}" maxlength="${max}" name="${e(key)}" ${props} placeholder="${e(placeholder)}">\n${e(value)}</textarea></label>`
}
const input=(key,label,value,max,req='')=>`<label class="rm-label">${e(label)}<input name="${e(key)}" value="${e(value)}" maxlength="${max}" ${req}></label>`
export function wrap(html){return '<div class="fd rm-dialog">'+html+'</div>'}
export function localIdentity(me,team){
  return team?pill(me,'mint'):rb('identity','На экране · '+who(me,team),'','button','Users')
}
export function peopleOptions(people,team,selected=[]){
  return people.length?'<div class="rm-people">'+people.map(id=>check('member-'+id,who(id,team),false,selected.includes(id))).join('')+'</div>':
    info('Свободных участников в этом отделе нет. Можно сохранить пространство и пригласить их позже.')
}
function card(c,me,team){
  const joining=c.access==='invited',mine=c.waiting===me
  const label=joining?'Приглашение':mine?'Примите работу':c.finished?'Завершено':c.waiting?'Идёт передача':c.editor===me?'Вы ведёте':'В работе'
  const detail=joining?'Приглашает '+who(c.owner,team):'Сейчас ведёт '+who(c.editor,team)+' · Участников '+c.people
  return `<article class="fd-card rm-tile"><div class="rm-between"><div class="rm-meta">${logo(c.kind)}<small>${kindName(c.kind)}</small></div>${pill(label,mine||joining?'gold':c.editor===me&&!c.finished?'mint':'')}</div>
    <h3>${e(c.title)}</h3><small>${e(detail)}</small>
    ${joining?'<p>После вступления вам откроются общая работа и история группы.</p>':progress(c.done,c.total)+'<div class="rm-clamp">'+e(c.label)+'</div>'}
    <div class="rm-between"><small>${date(c.updated)}</small>
    ${joining?row(rb('decline','Отклонить',c.id,'plain'),rb('join','Вступить',c.id,'primary')):rb('open',mine?'К передаче':'Открыть',c.id,mine?'primary':'button','ArrowRight')}</div></article>`
}
export function dashboard({me,team,cards,filter,loaded,error}){
  const groups={all:'Все',mine:'Я веду',incoming:'Входящие',lessons:'Уроки',closed:'Завершённые'}
  const incoming=c=>c.access==='invited'||c.waiting===me
  const tests={all:()=>true,mine:c=>!c.finished&&c.editor===me,incoming,lessons:c=>c.kind==='lesson',closed:c=>c.finished}
  const picked=cards.filter(tests[filter]).sort((a,b)=>Number(incoming(b))-Number(incoming(a)))
  return `<div class="rm-heading"><div><small>${team?'Командный режим':'На этом устройстве'}</small><h1>Совместная работа</h1></div>
    ${row(localIdentity(me,team),rb('refresh','Обновить','','plain','RefreshCw'))}</div>
    ${error?info(error):''}
    <div class="hm work-options"><div class="hm-grid"><section class="hm-card"><div class="work-option-icon">${ic('FileText',23)}</div><h3>Передать работу коллеге</h3><p>Сохраните общий черновик, укажите, что готово и с какого шага продолжить. Коллега принимает передачу и получает право редактирования.</p>${row(rb('new','Создать рабочий процесс','work','primary','Plus'),rb('new','Пример запуска проекта','pilot','plain','FileText'))}</section>
    <section class="hm-card"><div class="work-option-icon">${ic('GraduationCap',23)}</div><h3>Провести групповой урок</h3><p>Задайте три шага и критерий проверки. Каждый участник сдаёт своё решение и получает отзыв коллеги.</p>${row(rb('new','Создать групповой урок','lesson','button','Plus'),rb('new','Пример проверки ответа ИИ','claims','plain','FileText'))}</section></div></div>
    ${!team?`<div class="rm-local"><span>${ic('Laptop',18)} На одном экране переключайтесь между учебными участниками. Для другого устройства сохраните файл пространства.</span>${rb('import','Открыть файл','','plain','FolderOpen')}</div>`:''}
    ${loaded&&cards.length?tabs(Object.entries(groups).map(([v,t])=>[v,t+' · '+cards.filter(tests[v]).length]),filter):''}
    ${!loaded&&!error?info('Получаем список…'):picked.length?'<div class="rm-grid">'+picked.map(c=>card(c,me,team)).join('')+'</div>':cards.length?info('В этом разделе пока нет пространств.') :''}
    <section class="rm-examples"><h2>${cards.length?'Добавить из примера':'Попробуйте на готовом примере'}</h2><div class="rm-grid">
      <article class="fd-card"><div class="rm-meta">${logo('work')}<small>Рабочий процесс · шаг 2 из 3</small></div><h3>Сверка поставки по размерам</h3><p>Одна строка уже готова. Передайте коллеге расчёт со второй строки.</p>${rb('new','Открыть пример передачи','sample','button','ArrowRight')}</article>
      <article class="fd-card"><div class="rm-meta">${logo('lesson')}<small>Групповой урок · 3 шага</small></div><h3>Как проверить вывод ИИ</h3><p>Вместе разберите отчёт. Затем каждый проверит другой расчёт и объяснит ошибку.</p>${rb('new','Начать групповой урок','class','button','ArrowRight')}</article>
    </div></section>
    <small>Также можно начать из плана ТЗ, «Проверки работы» или открытого урока. Для тренировки используйте вымышленные данные.</small>`
}
export function editorForm(base,team){
  const {spec:v,doc:d,people}=base,lesson=v.kind==='lesson'
  return `<form id="rm-create" class="fd rm-dialog" autocomplete="off">
    ${info(lesson?'У группы один общий результат. Каждый участник отдельно проходит шаги и отправляет решение на проверку.':'Вы задаёте общие условия и начальный прогресс. Передача сохраняет текущую строку документа и заметки к шагам.')}
    ${input('title',lesson?'Какой навык осваиваем?':'Название процесса',v.title,150,'required minlength="2"')}
    ${box('brief',lesson?'Чему научится группа':'Задание и ограничения',d.brief,10000,3,'required','Что должно получиться и при каких условиях?')}
    ${base.pending?info('В поле чата есть неотправленный текст. Вы можете добавить его к документу и проверить перед созданием.')+rb('include-draft','Добавить набранный текст из чата','','button','Plus'):''}
    ${box('text','Рабочий документ · можно оставить незавершённым',d.text,16000,4,'','Начатый текст, промежуточный расчёт или общий ответ')}
    <div class="rm-between"><b>${lesson?'Программа урока':'План работы'}</b><small>${v.steps.length} из 12 шагов</small></div>
    ${v.steps.map((x,i)=>`<div class="rm-build"><div class="rm-between"><b>Шаг ${i+1}</b>${v.steps.length>1?rb('step-remove','Убрать',i,'plain','X'):''}</div>
      ${box('name'+i,'Действие',x.name,700,1,'required')}
      ${check('done'+i,'Уже выполнено',false,d.done.includes(i))}
      <details ${lesson&&i===0&&!x.guide?'open':''}><summary>${lesson?'Объяснение, пример и проверка':'Инструкция и промежуточный результат'}</summary>
        ${box('guide'+i,'Инструкция и пример',x.guide,2400,3)}${box('check'+i,'Как проверить шаг',x.check,750)}
        ${box('note'+i,'Что уже сделано',d.notes[i],1600)}</details></div>`).join('')}
    ${v.steps.length<12?rb('step-add','Добавить шаг','','button','Plus'):''}
    ${select('step','На каком шаге остановились?',v.steps.map((x,i)=>[i,(i+1)+'. '+x.name.slice(0,62)]),d.step)}
    ${box('criterion','Критерии готовности',v.criterion,1400,2,'required minlength="3"','Что и с чем сверить перед сдачей?')}
    ${lesson?box('practice','Самостоятельная задача для каждого',v.practice,1400,3,'required minlength="5"','Дайте похожий пример с другими исходными данными.'):''}
    ${box('next','Следующее действие',d.next,900)}
    ${box('blocker','Что мешает продолжить',d.blocker,900)}
    ${input('deadline','Срок',d.deadline,120)}${input('source','Источник или версия · без ссылок',v.source,300)}
    ${d.questions.map((q,i)=>box('q'+i,q.blocking?'Обязательный вопрос':'Вопрос',q.ask,480,2,'required')+box('a'+i,'Ответ',q.answer,600)).join('')}
    <b>${team?'Пригласить сотрудников отдела':'Кто будет работать за этим экраном?'}</b>
    ${peopleOptions(people,team,base.invite)}
    <small>${team?'Коллеги увидят заголовок приглашения. Общая работа откроется после вступления.':'Выбранные учебные профили сразу присоединятся. Сменить участника можно вверху пространства.'}</small>
    ${ok('Проверить перед созданием','ArrowRight')}</form>`
}
export function docSummary(spec,d,full=false){
  return `<section class="rm-preview">${progress(d.done.length,spec.steps.length)}
    <b>Шаг ${d.step+1} · ${e(spec.steps[d.step].name)}</b>
    ${text('Рабочий документ',d.text)||'<small>Рабочий документ пуст</small>'}
    ${text('На текущем шаге',d.notes[d.step])}${text('Дальше',d.next)}${text('Препятствие',d.blocker)}${text('Срок',d.deadline)}
    <details ${full?'open':''}><summary>Условия, план и вопросы</summary>${text('Задание',d.brief)}${text('Источник',spec.source)}
    ${spec.steps.map((x,i)=>`<article class="rm-step-review"><b>${d.done.includes(i)?'✓ ':''}${i+1}. ${e(x.name)}</b>${text('Пример',x.guide)}${text('Проверка',x.check)}${text('Заметка',d.notes[i])}</article>`).join('')}
    ${text('Критерий',spec.criterion)}${text('Практика',spec.practice)}
    ${d.questions.map(q=>text(q.ask,q.answer||'Вопрос открыт')).join('')}</details></section>`
}
export function createPreview(input,team){
  return `<form class="fd rm-dialog" id="rm-confirm"><h3>${e(input.spec.title)}</h3>
    ${info('Группа · '+(input.invite.map(id=>who(id,team)).join(', ')||'Пока только вы'))}
    ${docSummary(input.spec,input.doc,true)}
    <small>Личная переписка, история попыток и вложения остаются вне пространства. Общий документ и заметки будут сохраняться автоматически. Все вступившие участники увидят общие данные и историю.</small>
    ${check('ok','Проверил состав группы и все поля. Здесь только учебные данные, которыми можно поделиться.',true)}
    ${row(rb('edit','Исправить'),ok('Создать пространство','Plus'))}</form>`
}
function workPanel(r,me,team){
  const {doc:d,spec:v}=r,edit=canEdit(r,me),ro=edit?'':'readonly',step=v.steps[d.step]
  const position=d.focus==='stepNote'?'заметка шага':d.focus==='text'?'документ':d.focus==='brief'?'задание':d.focus==='next'?'следующее действие':d.focus==='deadline'?'срок':d.focus==='blocker'?'препятствие':'ответ на вопрос '+(Number(d.focus.slice(6))+1)
  const focus=`<div class="rm-position"><small id="rm-caret">${e(position)} · позиция ${d.cursor+1}</small>${rb('focus-here','К месту остановки','','plain','MousePointerClick')}</div>`
  return `<div class="rm-layout">
    <section class="fd-card rm-plan"><div class="rm-between"><h3>План работы</h3>${pill((d.step+1)+' / '+v.steps.length)}</div>
      ${progress(d.done.length,v.steps.length)}
      <div class="rm-steps">${v.steps.map((x,i)=>`<button type="button" class="rm-step ${d.step===i?'current':''}" data-act="rm-advance" data-value="${i}" aria-pressed="${d.step===i}">
       <span class="${d.done.includes(i)?'rm-complete':''}">${d.done.includes(i)?ic('Check',14):i+1}</span><b>${e(x.name)}</b></button>`).join('')}</div>
      <div class="rm-rule">${text('Сверить перед сдачей',v.criterion)}${text('Источник',v.source)}</div>
      ${edit?rb('finish','Завершить работу','','button','CheckCheck'):''}
      ${edit&&v.kind==='work'?rb('teach','Добавить групповой урок','','plain','GraduationCap'):''}
    </section>
    <section class="rm-sheet fd-card">
      <div class="rm-between"><small>Текущий шаг · ${d.step+1} из ${v.steps.length}</small>${d.done.includes(d.step)?pill('Проверен','mint'):pill('В работе')}</div>
      <h2>${e(step.name)}</h2>
      ${text('Порядок действий',step.guide)}${step.check?info('Проверка · '+step.check):''}
      <form class="rm-content" id="rm-content" autocomplete="off">
        <details class="rm-brief" ${['brief','deadline'].includes(d.focus)||!d.text?'open':''}><summary>Задание и срок ${d.deadline?'· '+e(d.deadline):''}</summary>
          ${box('brief','Условия',d.brief,10000,4,ro)}${input('deadline','Срок',d.deadline,120,ro)}</details>
        ${box('text','Рабочий документ',d.text,16000,8,ro,'Пишите здесь. Коллега увидит незавершённый текст и сможет продолжить в том же поле.')}
        ${focus}
        ${box('stepNote','Заметка к шагу '+(d.step+1),d.notes[d.step],1600,2,ro,'Что уже проверено на этом шаге?')}
        ${edit?row(rb('toggle',d.done.includes(d.step)?'Вернуть шаг в работу':'Готово, дальше','','primary','Check'),rb('save','Сохранить сейчас','','button','CheckCheck'),rb('mark','Контрольная точка','','plain','Pin')):''}
        <div class="rm-grid">${box('next','Следующее действие',d.next,900,3,ro,'Где продолжить?')}${box('blocker','Что мешает',d.blocker,900,3,ro,'Что нужно уточнить?')}</div>
        <div class="rm-between"><strong>Вопросы · ${d.questions.filter(x=>!x.answer.trim()).length} открыто</strong>${edit&&d.questions.length<12?rb('ask','Добавить','','plain','Plus'):''}</div>
        ${d.questions.map((q,i)=>box('answer'+i,(q.blocking?'До сдачи · ':'')+q.ask,q.answer,600,2,ro,'Впишите подтверждённый ответ')).join('')}
      </form>
      ${!edit&&!r.finished?info(r.offer?'На время передачи изменения приостановлены.':'Документ ведёт '+who(r.editor,team)+'. Для предложений откройте «Обсуждение».'):''}
    </section>
  </div>`
}
const states={learning:'Изучает',waiting:'Ждёт отзыва',revise:'На доработке',accepted:'Принято коллегой'}
function classPanel(r,me,team,answer){
  const v=r.spec,x=r.learners.find(p=>p.id===me),canSubmit=!r.finished&&['learning','revise'].includes(x.state)
  const status=y=>pill(states[y.state],y.state==='waiting'?'gold':y.state==='accepted'?'mint':'')
  const reviews=r.learners.filter(y=>y.id!==me&&y.answer)
  return `<div class="rm-layout">
    <section class="fd-card rm-plan"><h3>Группа · ${r.members.length}</h3>
      <small>Практику приняли у ${r.learners.filter(y=>y.state==='accepted').length} из ${r.members.length}</small>
      ${r.learners.map(y=>`<div class="rm-learner"><b>${person(y.id,team)}${me===y.id?' · вы':''}</b>${progress(y.done.length,v.steps.length)}${status(y)}</div>`).join('')}
      <small>Другой участник сверяет решение с критериями. Для допуска к работе требуется решение ответственного.</small>
      ${canEdit(r,me)&&r.addedLesson&&r.learners.every(y=>!y.done.length&&!y.attempts)?rb('unteach','Отменить урок до начала','','plain'):''}
    </section>
    <div class="rm-stack">
      <section class="fd-card"><div class="rm-between"><h2>Мои шаги</h2>${status(x)}</div>
        <p>${e(r.doc.brief)}</p>
        ${v.steps.map((a,i)=>`<details class="rm-learn" ${i===v.steps.findIndex((_,j)=>!x.done.includes(j))?'open':''}>
          <summary>${x.done.includes(i)?'✓ ':''}${i+1}. ${e(a.name)}</summary>
          ${text('Разбор',a.guide)}${text('Заметка группы',r.doc.notes[i])}${text('Самопроверка',a.check||v.criterion)}
          ${!x.done.includes(i)&&canSubmit?rb('study','Шаг выполнен',i,'button','Check'):''}</details>`).join('')}
      </section>
      <section class="fd-card"><h2>Самостоятельная практика</h2>${info(v.practice)}${text('Как проверить',v.criterion)}
        ${x.answer?text('Моя попытка · '+x.attempts,x.answer):''}
        ${x.feedback?text('Отзыв · '+who(x.reviewer,team),x.feedback):''}
        ${canSubmit?x.done.length===v.steps.length?`<form id="rm-practice">
          ${box('answer','Моё решение',answer??x.answer,3000,5,'required minlength="12"','Объясните свой способ и покажите проверку результата.')}
          <small>До отправки текст остаётся в этом браузере. После отправки решение доступно участникам группы.</small>
          ${check('share','Проверил решение и готов показать его группе',true)}${ok(x.attempts?'Отправить исправление':'Отправить на проверку','Send')}</form>`:info('Отметьте свои шаги в этом уроке, чтобы открыть форму ответа.'):''}
      </section>
      <section class="fd-card"><h2>Работы коллег</h2>
      ${reviews.map(y=>`<article class="rm-learn"><div class="rm-between"><b>${person(y.id,team)} · попытка ${y.attempts}</b>${status(y)}</div>
        ${text('Решение',y.answer)}${text('Отзыв',y.feedback)}
        ${reviewable(y)&&!r.finished?rb('review','Сверить и дать отзыв',y.id,'button','ClipboardCheck'):''}</article>`).join('')||'<p>Здесь появятся решения напарников.</p>'}
      </section>
    </div>
  </div>`
}
function journal(r,me,team){
  return `<div class="rm-grid rm-top"><section class="fd-card"><div class="rm-between"><h3>Контрольные точки</h3>${canEdit(r,me)?rb('mark','Добавить','','plain','Plus'):''}</div>
    <p>Последние шесть версий. Восстановление меняет документ и отметки плана. Учебные попытки, участники и сообщения сохранятся.</p>
    ${r.points.map(p=>`<div class="rm-event"><small>${date(p.time)} · ${person(p.user,team)} · шаг ${p.doc.step+1}</small><b>${e(p.label)}</b>
    ${rb('point','Сверить версию',p.seq,'plain','History')}</div>`).join('')}</section>
    <section class="fd-card"><h3>Журнал действий</h3>
      ${r.events.map(p=>`<div class="rm-event"><small>${date(p.time)} · ${person(p.user,team)}</small><b>${e(verbs[p.op])} · ${p.op==='study'?'шаг '+e(p.detail):'шаг '+(p.step+1)}</b>
        ${p.detail&&p.op!=='study'?'<p>'+e(p.detail.replace(/[a-z][a-z0-9-]+/g,id=>who(id,team)))+'</p>':''}</div>`).join('')}</section></div>`
}
function discussion(r,team){
  return `<section class="fd-card rm-talk"><h2>Обсуждение</h2>
    ${r.finished?'':`<form id="rm-post">${select('step','Обсудить шаг',r.spec.steps.map((v,i)=>[i,(i+1)+'. '+v.name.slice(0,68)]),r.doc.step)}
    ${box('text','Сообщение для всех участников','',1000,3,'required','Что нужно уточнить или изменить?')}${row(ok('Отправить','Send'))}</form>`}
    ${[...r.posts].reverse().map(v=>`<div class="rm-event">${text(who(v.user,team)+' · '+date(v.time)+' · шаг '+(v.step+1),v.text)}</div>`).join('')||'<p>Обсудите решение или оставьте вопрос к конкретному шагу.</p>'}
  </section>`
}
export function roomPage({r,me,team,tab:active,saveState,answer,err,recoverable=!team}){
  const mine=canEdit(r,me),incoming=r.offer?.to===me,teacher=r.spec.kind==='lesson'
  const note=r.events.find(x=>x.op==='offer')
  const accepted=r.events.find(x=>['accept','refuse','cancel','recover'].includes(x.op))?.op==='accept'
  const people=r.members.slice(0,5).map(id=>avatar(id,team)).join('')
  return `<div class="rm-heading rm-min">${row(rb('list','Все пространства','','plain','ArrowLeft'),localIdentity(me,team))}
      ${row(!team?rb('export','Сохранить файл','','plain','Download'):'',rb('refresh','Обновить','','plain','RefreshCw'))}</div>
    <section class="rm-title">
      <div class="rm-ident">${logo(r.spec.kind)}<div><small>${kindName(r.spec.kind)} · ${r.finished?'Завершено':r.offer?'Передача':'В работе'}</small><h1>${e(r.spec.title)}</h1></div></div>
      ${row(rb('members','Участники · '+r.members.length+(r.invited.length?' + '+r.invited.length:''),'','button','Users'),mine?rb('handoff','Передать работу','','primary','Share2'):r.finished&&[r.owner,r.editor].includes(me)?rb('reopen','Возобновить','','button','RotateCcw'):'')}
      ${recoverable&&r.owner===me&&r.editor!==me&&!r.finished?rb('recover','Вернуть редактирование','','button','RotateCcw'):''}
    </section>
    <div class="rm-between rm-byline"><div class="rm-meta"><span class="rm-faces">${people}</span>
      <small>Ведёт <b>${person(r.editor,team)}${r.editor===me?' · вы':''}</b></small></div>
      ${active==='work'&&mine?rb('focus','Продолжить с места остановки','','plain','MousePointerClick'):''}
      <small id="rm-saved" role="status">${e(saveState)}</small></div>
    <div id="rm-update" role="status">${err?info(err):''}</div>
    ${r.offer?`<section class="rm-handoff">${pill('Передача · '+who(r.editor,team)+' → '+who(r.offer.to,team),'gold')}
      <h3>Шаг ${r.doc.step+1} · ${e(r.spec.steps[r.doc.step].name)}</h3>${text('Комментарий исполнителя',r.offer.message)}
      ${row(incoming?rb('accept','Принять и продолжить','','primary','ArrowRight')+rb('refuse','Отклонить'):r.editor===me?rb('cancel','Отменить передачу'):'')}</section>`:
      accepted&&mine&&note?`<div class="rm-note">${text('При передаче · '+who(note.user,team),note.detail.slice(note.detail.indexOf(' · ')+3))}</div>`:''}
    ${tabs([['work','Общая работа'],...(teacher?[['study','Мой урок']]:[]),['talk','Обсуждение · '+r.posts.length],['history','История']],active)}
    ${active==='talk'?discussion(r,team):active==='history'?journal(r,me,team):active==='study'&&teacher?classPanel(r,me,team,answer):workPanel(r,me,team)}
    ${mine&&active==='work'?'<small>Рабочий документ сохраняется для всей группы. Готовые шаги и самостоятельная практика учитываются отдельно.</small>':''}`
}
export function memberDialog(r,me,team,people){
  const manage=!r.finished&&[r.owner,r.editor].includes(me)
  return wrap(`<p>Общая работа доступна только вступившим участникам. Изменять документ может текущий исполнитель.</p>
    ${r.members.map(id=>`<div class="rm-between"><div class="rm-meta">${avatar(id,team)}${person(id,team)}</div>${row(id===r.owner?pill('Организатор'):'',id===r.editor?pill('Ведёт','mint'):'')}</div>`).join('')}
    ${r.invited.map(id=>`<div class="rm-between"><span>${person(id,team)} · приглашение</span>${manage?rb('withdraw','Отозвать',id,'plain'):''}</div>`).join('')}
    ${manage&&people.length&&r.members.length+r.invited.length<12?`<form id="rm-invite">
      ${select('member',team?'Кого пригласить из своего отдела':'Добавить профиль для тренировки',[['','Выберите участника'],...people.map(x=>[x,who(x,team)])])}
      ${check('give','Новый участник получит доступ к общей работе, сообщениям, отправленным ответам и истории',true)}
      ${ok(team?'Пригласить':'Добавить участника','Users')}</form>`:''}`)
}
export function handoffDialog(r,team){
  const ids=r.members.filter(x=>x!==r.editor)
  if(!ids.length)return wrap(info('Для передачи нужен ещё один вступивший участник. Пригласите коллегу. В командном режиме дождитесь вступления и обновите список.')+rb('members','Участники','','primary','Users'))
  return `<form id="rm-offer" class="fd rm-dialog">
    ${select('to','Кто продолжит работу?',[['','Выберите участника'],...ids.map(id=>[id,who(id,team)])])}
    ${box('message','На каком месте продолжить?',r.doc.next.slice(0,600),600,3,'required minlength="3"','Что уже проверено и где продолжить?')}
    ${docSummary(r.spec,r.doc)}
    <small>После предложения документ будет зафиксирован. Получатель откроет тот же документ с курсором в сохранённой позиции. До принятия вы сможете отменить передачу.</small>
    ${check('agree','Проверил адресата и состояние работы',true)}${ok('Предложить передачу','Share2')}</form>`
}
export function reviewWarnings(spec,answer){
  const brief=[spec.practice,spec.criterion].filter(Boolean).join('\n')
  const rows=withEvidence({brief,work:answer},{items:[]}).checks||[]
  return rows.filter(x=>x.state==='conflict')
}
export function reviewPrompt(warnings,blocked=false){
  if(!blocked&&!warnings.length)return info('Сверьте решение с условиями. Автоматическая проверка охватывает только часть чисел и расчётов.')
  const list=warnings.slice(0,3).map(x=>`<li><b>${e(x.title)}</b> · ${e(x.claim.slice(0,180))}<br>${e(x.advice)}</li>`).join('')
  if(blocked)return `<section class="rm-math" role="alert"><strong>Ошибка в расчёте</strong><ul>${list}</ul>
    <p>Попросите коллегу исправить равенство. До исправления принять практику нельзя.</p></section>`
  return `<section class="rm-math" role="note"><strong>Проверьте до приёмки · расхождений ${warnings.length}</strong><ul>${list}</ul>
    <p>Если ошибка в решении, верните его на доработку. Если это разбор чужой ошибки, поясните вывод в отзыве.</p>
    ${check('verified','Я перепроверил расхождения и могу объяснить, почему принимаю решение')}</section>`
}
export function finishDialog(r){
  const issues=signoff(r)
  return wrap(issues.length?issues.map(info).join('')+rb('back','Вернуться к работе','','button'):
    docSummary(r.spec,r.doc)+'<form id="rm-finish">'+check('ready','Сверил результат с критериями. Можно завершить общую работу.',true)+ok('Завершить работу')+'</form>')
}
