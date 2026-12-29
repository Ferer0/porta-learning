import { e,btn,tool } from './views.mjs'
import { icon as i } from './icons.mjs'
import { findDept } from './mentor.mjs'
import { samples,privateTopic } from './learn-data.mjs'
import { complete } from './learn-state.mjs'
import { thoughtTask } from './lesson-path.mjs'
import { trustLabel,lessonBasis } from './trust.mjs'
import { roleField } from './lesson-role.mjs'
import { lessonFields } from './lesson-fields.mjs'

const label=(icon,text)=>`<span class="ln-label">${i(icon,16)} ${e(text)}</span>`
const profileTag=thread=>btn('profile',findDept(thread.dept).name+' · '+thread.role,'BriefcaseBusiness','plain ln-profile')
const cap=name=>`<span class="ln-caption">${e(name)}</span>`
const details=(title,body)=>`<details class="ln-details"><summary>${e(title)}${i('ChevronDown',17)}</summary>${body}</details>`
const arrow=(title,action,value='',disabled=false)=>btn(action,title,'ArrowRight','primary ln-go',value,disabled?'disabled':'')
const wait=text=>`<div role="status" class="ln-wait">${i('RefreshCw',18)}${e(text)}</div>`
const fail=issue=>issue?`<div class="ln-error" role="alert">${i('CircleAlert',18)}<span>${e(issue)}</span></div>`:''
function recentRow(row){
  const step=row.finished?'Практика пройдена':row.step===3?'Самостоятельная практика':'Шаг '+(row.step+1)+' из 3'
  return `<article class="ln-recent"><button type="button" class="ln-resume" data-act="ln-resume" data-value="${row.id}">
    <span class="ln-glyph">${i(row.finished?'CircleCheck':'History',20)}</span><span><b>${e(row.lesson.title)}</b>
    <small>${e(step)} · ${row.mode==='new'?'С нуля':'С опытом'}</small></span>${i('ChevronRight',18)}</button>
    ${tool('ln-remove','Удалить урок «'+row.lesson.title+'»','Trash2',row.id)}</article>`
}
export function learnProgress(s){
  const rows=s.learn?.recent?.()||[]
  return `<section class="ln-skills"><div class="between"><h2>Мои мини-уроки</h2>${btn('ln-new','Начать новый урок','GraduationCap','button')}</div>
    ${rows.length?rows.slice(0,3).map(recentRow).join(''):'<p>Выберите тему для самостоятельного занятия. Здесь появятся ваши шаги и практика.</p>'}
    ${rows.length>3?btn('ln-new','Все мои уроки','ArrowRight','plain'):''}</section>`
}
function landing(s,st){
  const {thread}=s
  const examples=samples(thread)
  const rows=s.learn.recent()
  const archived=s.learn.outdated?.()||[]
  const can=s.status.online&&s.status.learn
  return `<section class="ln-home">
    <div class="between ln-eyebrow">${label('GraduationCap','Личный мини-урок')}${profileTag(thread)}</div>
    <h1>Урок по своей задаче</h1>
    <p class="ln-lead">Наставник разберёт навык за три шага, покажет пример и даст задание для практики.</p>
    <form class="ln-start" id="ln-start" autocomplete="off">
      <label for="ln-topic">Чему хотите научиться?</label>
      <textarea name="topic" id="ln-topic" maxlength="500" minlength="3" required rows="2" placeholder="Например, настроить агента в ChatGPT для работы по расписанию">${e(st.topic)}</textarea>
      ${st.clarify?'<p role="status" class="ln-clarify">Выберите одну рабочую задачу. Достаточно описать цель или результат. Если уже знаете, в какой программе будете работать, добавьте её ниже.</p>':''}
      <label for="ln-goal">${st.clarify?'Что хотите сделать?':'Где пригодится <small>Необязательно</small>'}</label>
      <input id="ln-goal" name="goal" value="${e(st.goal)}" maxlength="340" placeholder="Для утренней сводки по заказам">
      <details class="ln-details" id="ln-details" ${st.details||st.clarify?'open':''}><summary>Уточнить программу, опыт и результат ${i('ChevronDown',17)}</summary>
        ${roleField(s,st)}
        <label for="ln-tool">Какие программы доступны?</label>
        <input id="ln-tool" name="tool" maxlength="100" placeholder="Например, 1С и Excel" value="${e(st.tool)}">
        ${s.personal?.enabled()?' <div class="row">'+s.personal.data().tools.slice(0,4).map((x,n)=>btn('ln-tools',x,'Plus','plain',n)).join('')+'</div>':''}
        <label for="ln-before">Что уже умеете?</label>
        <input id="ln-before" name="before" maxlength="200" placeholder="Умею выгружать список заказов" value="${e(st.before)}">
        <label for="ln-outcome">Как должен выглядеть результат?</label>
        <input id="ln-outcome" name="outcome" maxlength="200" placeholder="Таблица с суммой по каждой категории" value="${e(st.outcome)}">
      </details>
      <div class="between ln-actions"><div role="group" aria-label="Ваш опыт в этом навыке" class="ln-switch">
        ${[['new','С нуля'],['pro','Есть опыт']].map(([key,title])=>btn('ln-level',title,key==='new'?'GraduationCap':'Zap','ln-pick',key,'aria-pressed="'+(st.level===key)+'"')).join('')}</div>
        <button type="submit" class="primary ln-go" ${s.busy?'disabled':''}>Начать урок ${i('ArrowRight',18)}</button>
      </div>
      <div class="ln-policy">${i('Lock',15)}<span>${can?'Сначала проверим местную базу. Отправка в OpenAI только по вашему выбору.':'Поиск по учебной базе и памяти отдела. Для новых тем доступен импорт урока.'} Используйте вымышленные данные.</span></div>
    </form>
    ${st.loading?wait('Наставник составляет ваш урок…'):''}
    ${fail(st.error)}
    ${st.suggestions.length?`<section class="ln-unmatched" role="status"><h2>Какой результат вам нужен?</h2>
      ${st.suggestions.map(k=>btn('ln-choose',k.title,'BookOpen','button',k.id)).join('')}</section>`:''}
    ${st.missing&&!st.loading?`<section class="ln-unmatched" role="status"><h2>Для этой темы нужен новый урок</h2>
      <p>Подходящего материала в доступной памяти пока нет. ${can?'Наставник может составить занятие под вашу цель.':s.status.local?'В автономном файле можно вставить готовый разбор. Для прямого ответа модели откройте серверную версию.':s.status.model?'Включите ответы OpenAI в настройках или перенесите урок из другого чата.':'Можно скопировать запрос, отправить его в свой чат с ИИ и вставить полученный разбор сюда.'}</p>
      <div class="row">${can?btn('ln-generate','Составить с OpenAI','Sparkles','primary'):!s.status.local?btn('settings','Настройки ответов','Settings2'):''}
      ${btn('ln-prompt','Скопировать запрос','Copy')}${btn('ln-import','Вставить урок','ClipboardList')}</div></section>`:''}
    <div class="ln-other">${can&&!st.missing?btn('ln-generate','Составить с OpenAI · платно','Sparkles','plain'):''}
      ${!st.missing?btn('ln-import','Вставить готовый урок','ClipboardList','plain'):''}</div>
    <h2>Попробуйте на примере</h2>
    <div class="ln-samples">${examples.map((x,index)=>`<button type="button" data-act="ln-sample" data-value="${index}">
       <span class="ln-glyph">${i(x.icon,20)}</span>${i('ArrowUpRight',17)}<b>${e(x.label)}</b>
       <small>${['Работа по расписанию','Анализ данных','По вашей должности'][index]}</small></button>`).join('')}</div>
    ${rows.length?`<div class="ln-archive"><h2>Мои уроки</h2>${rows.slice(0,3).map(recentRow).join('')}
      ${rows.length>3?details('Остальные уроки · '+(rows.length-3),rows.slice(3).map(recentRow).join('')):''}</div>`:''}
    ${archived.length?`<section class="ln-warning"><h2>Предыдущие версии · ${archived.length}</h2><p>Источник изменился, отозван или временно недоступен. Эти попытки не подтверждают знание текущих правил. Найдите действующую версию в памяти отдела.</p>
      ${archived.map(r=>`<div class="between"><span>${r.finished?'Практика пройдена':'Урок начат'}${r.version?' · версия '+r.version:''}</span>${tool('ln-remove','Удалить архивную попытку','Trash2',r.id)}</div>`).join('')}</section>`:''}
    <small class="ln-place">${s.learn.storageHint()}</small>
  </section>`
}

function path(row){
  return `<nav class="ln-path" aria-label="Шаги урока">${[...row.lesson.steps.map(s=>s.title),'Практика'].map((title,index)=>{
    const done=index===3?row.finished:row.done.includes(index)
    const name=(index<3?'Шаг '+(index+1)+'. ':'')+title+(done?' · Пройдено':'')
    return `<button type="button" data-act="ln-step" data-value="${index}" aria-label="${e(name)}" class="${done?'ln-done':''}" ${row.step===index?'aria-current="step"':''}>
      <span>${done?i('Check',16):index===3?i('Target',17):index+1}</span><b>${e(title)}</b></button>`
  }).join('')}</nav>`
}
function part(name,text,icon,cls=''){
  return `<div class="ln-part ${cls}">${label(icon,name)}<p>${e(text)}</p></div>`
}
function instruction(row,format){
  const step=row.lesson.steps[row.step]
  const why=part('Зачем это нужно',step.why,'Lightbulb')
  const example=part('Пример',step.example,'TextQuote','ln-sample-text')
  return `<article class="ln-card"><div class="between">${cap('Шаг '+(row.step+1)+' из 3')}
    ${btn('ln-copy','Скопировать шаг','Copy','plain')}</div>
    <h2 tabindex="-1" id="ln-stage">${e(step.title)}</h2>
    ${row.lesson.private?`<div class="ln-stamp">${e(row.lesson.source)} · ${e(row.lesson.owner&&row.lesson.owner!==row.dept?row.lesson.owner:findDept(row.dept).name)}</div>`:''}
    <p class="ln-action">${e(step.action)}</p>
    ${format==='example'?example+why:format==='step'||format==='auto'&&row.mode==='new'?why+example:details('Объяснение и пример',why+example)}
    ${part('Как себя проверить',step.check,'CircleCheck','ln-good')}
    ${row.step===2?part('Частая ошибка',row.lesson.mistake,'CircleAlert','ln-caution'):''}
    <div class="between ln-move">${row.step?btn('ln-step','Назад','ArrowLeft','plain',row.step-1):'<span></span>'}
    ${arrow(row.step===2?'Перейти к практике':'Шаг выполнен','ln-next')}</div></article>`
}
function understanding(row){
  const [question,options]=thoughtTask(row.lesson)
  return `<article class="ln-card"><div class="between">${cap('Проверка понимания')}${btn('ln-fix','Исправить решение','ArrowLeft','plain')}</div>
    <h2 tabindex="-1" id="ln-stage">А если изменить условие?</h2>
    <form id="ln-proof" autocomplete="off">
      <fieldset><legend>${e(question)}</legend>
      ${options?options.map((text,n)=>`<label class="ln-check"><input type="radio" name="proof" value="${n}" required>${e(text)}</label>`).join(''):
        '<label for="ln-reflect">Объясните своими словами</label><textarea name="proof" id="ln-reflect" rows="4" minlength="24" maxlength="600" required placeholder="Что изменится и как это заметить?"></textarea><small>Открытый ответ останется самопроверкой.</small>'}
      </fieldset>
      <p role="status" id="ln-proof-hint"></p><button class="primary" type="submit">${i('CheckCheck',18)} Завершить урок</button>
    </form></article>`
}
function exercise(row,online,s){
  const {quiz,practice,criteria}=row.lesson
  const correct=!quiz||row.answer===quiz.correct
  if(row.finished)return `<article class="ln-card ln-end"><span class="ln-medal">${i('Award',34)}</span>
    <h2 tabindex="-1" id="ln-stage">Практика пройдена</h2><p>Вы сверили свою работу. Попробуйте применить навык ещё раз на другой задаче без подсказок.</p>
    ${part('Ваш результат',row.practice,'FileCheck2','ln-good')}
    ${row.reflection?part('При изменении условия',row.reflection,'Lightbulb'):''}
    <small>${row.verified?(row.solo?'Задание и контрольный вопрос решены самостоятельно.':'Вы разобрали задание с помощью. Закрепите навык самостоятельно.'):'Самопроверка записана в карте навыков. Это учебная отметка.'}</small>
    <div class="row">${s.mastery?.quick?.(row.id)||''}${btn('ln-map','Карта навыков','Route','primary')}${btn('ln-new','Новый навык','Plus')}</div></article>`
  if(row.proof)return understanding(row)
  return `<article class="ln-card"><div class="between">${cap('Практика')}${btn('ln-step','К шагам','ArrowLeft','plain',2)}</div>
    <h2 tabindex="-1" id="ln-stage">Попробуйте сами</h2>
    ${row.direct&&row.done.length<3?'<p class="ln-muted">Вы начали с практики. Вернуться к любому объяснению можно по номеру шага.</p>':''}
    ${quiz?`<h3>${e(quiz.question)}</h3><div class="ln-quiz">
      ${quiz.choices.map((choice,j)=>btn('ln-quiz',choice,row.answer===j?(correct?'CircleCheck':'CircleAlert'):'','ln-option '+(row.answer===j?(correct?'right':'miss'):''),j,correct?'disabled':'')).join('')}</div>
      ${row.answer>=0?`<div role="status">${part(correct?'Верно':'Сверьте условие и попробуйте ещё раз',correct?quiz.why:quiz.hint,correct?'Check':'Lightbulb',correct?'ln-good':'ln-caution')}${correct?'':btn('ln-step','Разобрать шаг с примером','Lightbulb','plain',row.lesson.id==='duplicates'?0:1)}</div>`:''}`:''}
    ${correct?`<form id="ln-practice" autocomplete="off"><h3>Самостоятельное задание</h3><p>${e(practice)}</p>
      ${lessonFields(row)}
      <label for="ln-result">Ваше решение и способ проверки</label>
      <textarea id="ln-result" name="practice" rows="4" minlength="12" maxlength="1000" required placeholder="Опишите, что у вас получилось…">${e(row.practice)}</textarea>
      <div class="row">${btn('ln-review','Подсказка по решению','MessageSquareText','button')}
        ${online?btn('ln-review-ai','Разобрать с OpenAI · платно','Sparkles','button'):''}</div>
      <div id="ln-advice" role="status"></div>
      <fieldset><legend>Проверьте себя</legend>${criteria.map((criterion,n)=>`<label class="ln-check"><input type="checkbox" name="criterion" value="${n}" ${row.checks.includes(n)?'checked':''}>${e(criterion)}</label>`).join('')}</fieldset>
      <p id="ln-remain" class="ln-muted">${e(remain(row))}</p>
      <button class="primary" type="submit" ${complete(row)?'':'disabled'}>${i('CheckCheck',18)} Проверить решение</button>
    </form>`:''}</article>`
}
export function remain(row){
  if(!row.direct&&row.done.length<3)return 'Пройдите шаги урока и отметьте их выполнение. Осталось шагов — '+(3-row.done.length)+'.'
  if(row.practice.trim().length<12)return 'Для завершения опишите результат своими словами, минимум 12 знаков.'
  return row.checks.length<3?'Отметьте критерии, которые вы проверили.':'Вы проверили все три критерия.'
}
function assistant(s,st,row,online){
  const talks=row.talk.filter(t=>t.step===row.step)
  return `<section class="ln-coach" aria-label="Диалог с наставником">
    <div class="ln-person"><span class="ln-glyph">${i('Bot',23)}</span><div><h2>Наставник</h2><small>${row.step===3?'Практика':'Шаг '+(row.step+1)} · ${row.lesson.private?'Только локально':online?'OpenAI доступен':'Локально'}</small></div></div>
    <p>${row.step===3?'Опишите, что вызвало трудность. Разберём ход решения.':'Спросите про этот шаг или расскажите, на чём остановились.'}</p>
    ${fail(st.error)}
    <div class="ln-chat" role="log" aria-live="polite">${talks.map(t=>`<div class="ln-you">${e(t.question)}</div><div class="ln-says">${t.online?trustLabel('model'):'<small>Наставник · Локально</small>'}<p>${e(t.message)}</p><p>${e(t.next)}</p></div>`).join('')}</div>
    ${st.loading?wait('Разбираю ваш вопрос…'):''}
    <div class="row ln-quick">${btn('ln-simple','Объясни проще','Lightbulb','plain')}${btn('ln-example','Покажи пример','TextQuote','plain')}${btn('ln-scheme',st.showMap?'Скрыть схему':'Показать схему','Route','plain','',`aria-expanded="${!!st.showMap}"`)}</div>
    ${details('Где возникла трудность?',`<div class="row ln-quick">${['Не вижу кнопку','Не понял термин','Результат другой'].map((x,n)=>btn('ln-reason',x,'','button',n)).join('')}${btn('ln-blocked','Подготовить вопрос эксперту','MessageSquareText','plain')}</div>`)}
    ${s.personal?.enabled()&&(talks.length||st.showMap)?btn('ln-useful','Запомнить полезный формат','Check','plain'):''}
    <form id="ln-ask" autocomplete="off"><textarea name="question" aria-label="Вопрос по текущему шагу" minlength="2" maxlength="1000" rows="3" required placeholder="Что именно непонятно?">${e(row.input)}</textarea>
      <div class="row"> <button type="submit" class="${online?'button':'primary'}" ${s.busy?'disabled':''}>${i('Send',16)} ${online?'Локально':'Спросить'}</button>
      ${online?btn('ln-ask-ai','OpenAI · платно','Sparkles','primary'):''}</div>
    </form>
    <small>${online?'Внешний разбор — только после подтверждения.':row.lesson.private?'Материалы отдела не отправляются модели.':row.origin==='import'?'Разбор по вставленному уроку.':'Подсказки по материалу урока.'}</small>
  </section>`
}
function flow(row,format){
  return `<section id="ln-flow" tabindex="-1"><h2>План работы</h2><ol>${row.lesson.steps.map((step,n)=>`<li><button type="button" data-act="ln-step" data-value="${n}" ${n===row.step?'aria-current="step"':''}><b>${n+1}. ${e(step.title)}</b><span>${e(format==='outline'?step.action:step.check)}</span></button></li>`).join('')}</ol></section>`
}
export function learnPage(s){
  const st=s.learn.current(),row=st.active
  if(!row)return `<div class="ln">${landing(s,st)}</div>`
  const l=row.lesson,format=s.personal?.format()||'auto'
  const shared=row.origin==='local'&&!l.private&&!privateTopic(l)
  const online=s.status.online&&s.status.learn&&!l.private&&row.origin!=='import'
  return `<div class="ln ln-lesson"><div class="between ln-back">${btn('ln-new','Мои уроки','ArrowLeft','plain')}
    <div class="row">${btn('ln-change','Я имел в виду другое','Settings2','plain')}${btn('ln-new','Новый навык','Plus','button')}</div></div>
    <div class="ln-byline">${label('GraduationCap',row.mode==='new'?'С нуля':'Есть опыт')}<span>${e(row.role)}</span>
    ${l.url?`<a href="${e(l.url)}" rel="noopener noreferrer" target="_blank">${e(l.source)} ${i('ArrowUpRight',14)}</a>`:`<span>${e(l.source)}</span>`}</div>
    <h1>${e(l.title)}</h1><p class="ln-lead">${e(l.outcome)}</p>
    <div class="proof-row">${lessonBasis(l,row.origin)}${row.step<3&&!row.finished?btn('ln-direct',row.direct?'Вернуться к практике':'Попробовать сразу','Zap','plain'):''}</div>
    ${[row.goal,row.tool,row.before,row.outcome].some(Boolean)?`<div class="ln-goal">${[row.goal&&'Цель · '+row.goal,row.tool&&'Программы · '+row.tool,row.before&&'Уже умею · '+row.before,row.outcome&&'Результат · '+row.outcome].filter(Boolean).map(x=>'<div>'+e(x)+'</div>').join('')}</div>`:''}
    ${row.origin!=='local'?'<small>Сверяйте названия команд и условия работы с официальной справкой. Учебный пример не устанавливает правила компании.</small>':''}
    ${path(row)}
    ${st.showMap?flow(row,format):''}
    ${btn('ln-to-coach','Спросить наставника','MessageSquareText','plain ln-to-coach')}
    <div class="ln-columns"><div>${row.step===3?exercise(row,online,s):instruction(row,format)}
      <div class="row ln-extra">${btn('ln-fragment','Показать, где застрял','ScanText','button')}
      ${s.rooms?btn('rm-new',shared?'Учиться группой':'Создать отдельный групповой урок','Layers','button',shared?'learn':'lesson'):''}
      ${s.field?btn('field-study','Разобрать вдвоём','Users','button')+btn('field-ask-lesson','Спросить эксперта','MessageCircle','plain',row.id)+(s.prefs.history?btn('field-pin-lesson','В план смены','Clock3','plain',row.id):''):''}
      ${l.private?'':btn('ln-note','В закладки','Bookmark','plain')+btn('ln-memo','Сделать памятку','BookOpen','plain')+(row.step===3&&(!l.quiz||row.answer===l.quiz.correct)?btn('ln-work','Проверить мою работу','FileCheck2','button'):'')}</div>
      ${l.private?'<p class="ln-stamp">Материал отдела доступен локально до изменения или отзыва источника.</p>':''}
    </div>${assistant(s,st,row,online)}</div>
    <small class="ln-place">${s.learn.storageHint()}</small></div>`
}
