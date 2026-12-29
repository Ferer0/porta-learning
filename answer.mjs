import {portalLabel} from './portal-help.mjs'
import { icon as i } from './icons.mjs'
import { wrongOptions } from './pilot.mjs'
import { feedbackBar } from './feedback.mjs'
import { supportLevel } from './growth.mjs'
import { e, btn, tool, describeIssue, orb } from './views.mjs'
import { getTopic } from './mentor.mjs'
import { basis, outdatedSource } from './trust.mjs'
import { rolePractice } from './role-practice.mjs'
import { roleProfile, roleGoal } from './profile.mjs'
import { voiceReadButton } from './voice.mjs'
import { normalizeGuide, defineTerms } from './explain.mjs'
import { studioTools } from './studio.mjs'
import { audioTool } from './playback.mjs'
import { revisionCard, stepLinks } from './revision-ui.mjs'

function exercise(m,n,k,t){
  const quiz=k.challenge
  if(!m.challenge||!quiz)return ''
  const practice=m.answer===quiz.correct&&k.dept===t.dept&&rolePractice(t.dept,t.role)
  return `<div class="practice"><h4>Попробуйте сами</h4><p>${e(quiz.question)}</p>
    ${quiz.choices.map((c,j)=>btn('choice',c,m.answer===j?(j===quiz.correct?'CircleCheck':'CircleAlert'):'','answer '+(m.answer===j?(j===quiz.correct?'ok':'wrong'):''),n+':'+j,m.answer===quiz.correct?'disabled':'')).join('')}
    ${Number.isInteger(m.answer)?`<p role="status">${m.answer===quiz.correct?'Верно. '+e(quiz.explain):'Ещё раз сверьте условия. '+e(k.check)}</p>`:''}
    ${practice?`<section class="solo"><h4>Самостоятельно · ${e(t.role)}</h4><p>${e(practice[0])}</p>
      <details><summary>${i('ClipboardCheck',17)}Сверить свой результат</summary><p>${e(practice[1])}</p></details></section>`:''}
    ${practice?btn('skill-start','Потренироваться на другой ситуации','Route','button','role'):''}
    </div>`
}

const mediaTitles={photo:'Фото',screen:'Снимок окна',voice:'Голосовое сообщение',video:'Видео'}
const sampleTopics={
  receiving:{heading:'Учебная накладная № 128',cols:['Размер','В документе','В коробке','Разница'],rows:[['S',8,7],['XL',3,4]],hint:'В каждой сумме 11 вещей. Недостачу S видно только при проверке отдельных строк.'},
  stock:{heading:'На складе и в продаже',cols:['Позиция','На складе','Свободно','В резерве'],rows:[['А-18',8,6],['Б-20',5,4]],hint:'В этом примере других ограничений нет. Товары под заказы пока нельзя продать повторно.'},
  'invoice-match':{heading:'Учебный счёт № 128',cols:['Строка','Заказ, ₽','Счёт, ₽','Разница'],rows:[['А-18',400,450],['Б-20',350,300]],hint:'Итог в обоих документах равен 750 ₽. Проверьте цену и количество по каждой строке до согласования.'},
  'report-difference':{heading:'Одни заказы в двух отчётах',cols:['День','Заказы','Строки','Разница'],rows:[['Пн',7,9],['Вт',5,5]],hint:'В понедельник в двух заказах было по две позиции. Одна строка соответствует позиции, а не всему заказу.'}
}
const shirt=`<svg aria-hidden="true" viewBox="0 0 42 40" width="30" height="28"><path d="M14 4c1 6 13 6 14 0l11 6-5 10-5-3v20H12V17l-5 3-5-10Z" fill="#397ce7" stroke="#8dc4ff" stroke-width="1.3"/><path d="M12 5q9 14 18 0M12 33h17" fill="none" stroke="#a9d2ff"/></svg>`
function sample(key){
  if(key==='pairs')return `<figure class="document-sample">
    <figcaption>${i('FileText',17)}Проверка одной позиции</figcaption>
    <table><thead><tr><th scope="col">Пачки</th><th scope="col">Пар в пачке</th><th scope="col">Всего пар</th><th scope="col">По документу</th></tr></thead>
    <tbody><tr><th scope="row">2</th><td>8</td><td class="minus">2 × 8 = 16</td><td>18 пар</td></tr></tbody></table>
    <p>Если в пачках разное количество пар, сначала посчитайте каждую пачку отдельно и сложите результаты.</p></figure>`
  if(!Object.hasOwn(sampleTopics,key))return ''
  const example=sampleTopics[key]
  return `<figure class="document-sample">
    <figcaption>${i('FileText',17)}${example.heading}</figcaption>
    <table><thead><tr>${example.cols.map(q=>`<th scope="col">${q}</th>`).join('')}</tr></thead>
    <tbody>${example.rows.map(([name,a,b])=>{
      const delta=key==='stock'?a-b:b-a
      return `<tr><th scope="row">${key==='receiving'?shirt:''}${name}</th><td>${a}</td><td>${b}</td><td class="${delta<0?'minus':delta>0?'plus':''}">${delta>0&&key!=='stock'?'+':''}${delta}</td></tr>`
    }).join('')}</tbody></table>
    <p>${example.hint}</p></figure>`
}
const section=(label,icon,body,open=false)=>body?`<details class="coach-more" ${open?'open':''}><summary>${i(icon,17)}${label}${i('ChevronDown',16)}</summary>${body}</details>`:''
function stepList(g,n,m,explain){
  if(g.steps.length===1)return `<div class="first-move">${i('ArrowRight',18)}<p>${explain(g.steps[0])}</p></div>`
  const completed=new Set(Array.isArray(m.done)?m.done.filter(x=>Number.isInteger(x)&&x>=0&&x<g.steps.length):[])
  return `<section class="task-steps"><div class="between"><b>Порядок действий</b><span aria-live="polite" class="step-status">${completed.size} из ${g.steps.length}</span></div>
    <ol>${g.steps.map((t,j)=>`<li><label><input type="checkbox" data-progress="${n}" value="${j}" ${completed.has(j)?'checked':''} aria-label="Шаг ${j+1} выполнен"><span><strong>${j+1}.</strong> ${explain(t)}</span></label></li>`).join('')}</ol></section>`
}
function guidance(m,k,s,n){
  const g=normalizeGuide(m.guide)
  const step=Math.max(0,Math.min(2,Number(m.context?.step)|0))
  const guide=!!k&&!m.lesson&&!m.brief&&!m.media&&!m.outline&&m.context?.topic===k.id&&g?.steps.length===1
  const seen=new Set()
  const explain=t=>e(defineTerms(t,seen))
  const role=s.thread.role,dept=s.thread.dept
  const roleLine=m.lesson?`<div class="lesson-goal">${i('Target',17)}${e(role)}${k?.dept===dept&&k.challenge?' · '+e(roleGoal(dept,role)):''}</div>`:''
  const source=k?btn('source',k.source,'BookOpenText','source',k.id):''
  if(!g&&['retry','correct','clarify','hint'].includes(m.attempt)){
    const [label,glyph]={retry:['Проверьте ещё раз','RotateCcw'],correct:['Шаг пройден','CircleCheck'],
      clarify:['Нужно уточнение','CircleHelp'],hint:['Подсказка к шагу','Lightbulb']}[m.attempt]
    const [first,...rest]=m.text.split(/\n\n+/u)
    return `<section class="xp-attempt ${m.attempt==='correct'?'xp-ok':''}">
      <div>${i(glyph,17)}${e(label)}</div>
      ${k?`<h3>${e(k.title)}</h3>`:''}<p>${explain(first)}</p>
      ${rest.map(text=>`<p>${explain(text)}</p>`).join('')}</section>${source}`
  }
  if(g&&m.revision&&m.brief)return revisionCard(m,n,s)+source
  if(!g)return `${roleLine}${k?`<h3>${e(k.title)}</h3>`:''}<p class="response">${m.definition?e(m.text):explain(m.text)}</p>${source}`
  const progress=guide?`<div class="coach-progress"><span>Шаг ${step+1} из 3</span>${[0,1,2].map(j=>`<i class="${step>=j?'on':''}"></i>`).join('')}</div>`:''
  const details=m.task?.depth==='detailed'
  const concise=m.task?.depth==='brief'&&!m.lesson&&!m.brief&&!m.media
  const rank=!details&&k?.dept===dept&&!k.id.startsWith('e-')&&!m.lesson&&!m.media&&!m.brief&&!m.context?.trouble?supportLevel(s,'role'):0
  const art=guide&&k.id==='one-c'
  const heading=`<h3>${e(g.title)}</h3>`
  const intro=`<p class="coach-summary">${explain(g.summary)}</p>`
  const method=g.method?`<p class="coach-method">${explain(g.method)}</p>`:''
  const list=stepList(g,n,m,explain)
  const illustration=k&&!m.lesson&&!m.media&&!m.brief&&m.provider==='local'?sample(k.id==='receiving'&&m.context?.units==='pairs'?'pairs':k.id):''
  const note=g.example?`<p>${e(defineTerms(g.example))}</p>`:''
  const roleCheck=k?.dept===dept&&k?.kind!=='team'&&!m.lesson&&!m.brief&&!m.media&&m.provider==='local'&&g.example===roleProfile(dept,role).example
    ?`<p class="role-check">${i('Check',16)}${e(roleProfile(dept,role).check)}</p>`:''
  const compare=g.mistake?`<p class="easy-miss">${e(defineTerms(g.mistake))}</p>`:''
  const check=`<div class="selfcheck"><details ${s.prefs?.checks!==false||m.lesson?'open':''}><summary>${i('CircleCheck',20)}Как себя проверить${i('ChevronDown',16)}</summary>
      <p>${explain(g.check)}</p></details>${source}</div>`
  return `${roleLine}${progress}
    <div class="coach-hero ${art?'with-art':''}"><div>${heading}${rank<2?intro:''}${m.brief||rank||concise?'':method}</div>
    ${art?'<span class="folder-art" aria-hidden="true"><span></span><b></b><i></i></span>':''}</div>
    ${m.brief?`<div class="best-method"><b>${i('Signpost',18)}С чего начать и почему</b>${method}</div>`:''}
    ${list}
    ${rank?btn('guide-full','Вернуть подробный разбор','Lightbulb','plain',n):''}
    <div class="more-pack" ${rank===3?'hidden':''}>
      ${concise&&!rank?section('Почему так','Info',method):''}
      ${section(illustration?'Пример со сверкой':'Учебный пример','Lightbulb',note+roleCheck+illustration,m.brief||m.lesson||details)}
      ${section('Где легко ошибиться','CircleAlert',compare,m.brief)}
    </div>
    ${check}${g.clarify?`<p class="ask-more">${i('CircleHelp',18)}${e(defineTerms(g.clarify))}</p>`:''}`
}
function userMessage(m,s){
  if(m.brief)return `<div class="from-user"><details class="user-brief"><summary>${i('FileText',16)}Исходное ТЗ ${i('ChevronDown',16)}</summary><p>${e(m.text)}</p></details></div>`
  const kind=m.media
  if(!Object.hasOwn(mediaTitles,kind))return `<div class="from-user"><p>${e(m.text)}</p></div>`
  const preview=s.previews?.get(m)
  const url=preview?.kind===kind&&preview?.url.startsWith('blob:')?e(preview.url):''
  const content=!url?'<small>Вложение не хранится в истории</small>':
    kind==='voice'?`<audio src="${url}" controls preload="metadata"></audio>`:kind==='video'?`<video src="${url}" controls playsinline preload="metadata"></video>`:
    `<button type="button" class="shot" data-act="zoom" data-value="${s.thread.messages.indexOf(m)}" aria-label="Увеличить снимок"><img alt="${mediaTitles[kind]}" src="${url}"></button>`
  return `<div class="from-user"><div class="attached"><b>${mediaTitles[kind]}</b>${content}<p>${e(m.text)}</p></div></div>`
}
export function slidesFor(m){
  if(!m||m.role!=='assistant'||m.missing||m.note)return
  const guide=normalizeGuide(m.guide)
  if(guide)return {title:guide.title,steps:guide.steps,check:guide.check}
  return {title:m.source?.title||'Подсказка наставника',steps:m.text.split(/\n+/).map(t=>t.trim()).filter(Boolean).slice(0,6),check:''}
}
export function message(m,n,s){
  if(m.role==='user')return userMessage(m,s)
  const destination=m.note&&m.portal&&portalLabel(m.portal)
  if(destination)return `<article class="from-tutor"><div class="reply"><small>Наставник · справка по порталу</small><p>${e(m.text)}</p><a class="button" href="#${e(m.portal)}">Открыть «${e(destination)}» →</a></div></article>`
  const source=m.source?getTopic(m.source.id,s.thread.dept,s.extra):null
  const outdated=outdatedSource(m.source,source)
  const k=outdated?null:source
  const active=n===s.thread.messages.length-1
  const label=m.branchTitle?'Личная ветка':m.brief?(m.provider==='openai'?'ТЗ · OpenAI':'ТЗ · Локально'):m.general?'Общий совет OpenAI':m.lesson?'Мини-урок':m.fallback?'Локальная подсказка':m.provider==='openai'?'OpenAI':k?.kind==='team'?'Опыт коллег':k?.kind==='public'?'Справка':''
  const canAct=!m.note&&!m.missing
  const topics=active&&m.missing&&Array.isArray(m.choices)?m.choices.slice(0,3).map(id=>getTopic(id,s.thread.dept,s.extra)).filter(Boolean):[]
  const badge=m.stepReply?'Шаг '+(m.stepReply.index+1)+' · '+(m.provider==='openai'?'OpenAI':'Локально'):label
  const overview=m.outline??s.thread.mode==='pro'
  const practice=k?exercise(m,n,k,s.thread):''
  const steps=active&&k&&!m.lesson&&!m.offer&&!m.brief&&!m.media?
    `${!overview&&s.thread.context.step<2?btn('next','Дальше','ArrowRight','primary continue'):''}${btn('simplify','Объяснить проще','','button')}${k.challenge?btn('accept','Разобрать на примере','','plain'):''}`:''
  const tools=canAct?voiceReadButton(n)+(!m.branchCell?tool('save','В закладки','Bookmark',n)+tool('memo-new','Создать памятку','NotebookPen',n):'')+tool('copy','Копировать ответ','Copy',n):''
  return `<article class="from-tutor"${m.shiftId?` data-shift-anchor="${e(m.shiftId)}"`:''}><div class="reply">
    <div class="reply-head">${orb('tiny')}<b>Наставник</b>${badge?`<small>${e(badge)}</small>`:''}<div class="reply-tools">${tools}</div></div>
    ${m.fallback?'<p class="caution">'+e(describeIssue(m.issue))+(m.quality?.ok===false?' '+e(m.quality.reason):'')+'</p>':''}
    ${outdated?'<p class="caution" role="status">Источник этой подсказки недоступен или обновлён. Откройте «Память» и сверьтесь с текущей версией.</p>':''}
    ${m.general?'<p class="caution">Общий совет. Сверьте его с правилами вашего отдела.</p>':''}
    ${m.branchTitle?`<h3>${e(m.branchTitle)}</h3>`:''}
    ${m.media?`<div class="media-note">${i('Paperclip',15)}${m.provider==='openai'?m.media==='video'?'Разбор выбранных кадров, без звука':m.media==='voice'?'По расшифровке записи':'По присланному снимку':m.fallback?'Вложение не разобрано':'Только по описанию. Файл остаётся на устройстве.'}</div>`:''}
    ${m.transcript?section('Текст записи','AudioLines',`<p>${e(m.transcript)}</p>`):''}
    ${guidance(m,k,s,n)}${active&&!outdated&&s.field?s.field.chat(m,n):''}${m.obstacle?'':practice}${m.stepReply?stepLinks(m,s):''}
    <div class="proof-row">${basis(m,k,outdated,s.extra)}</div>
    ${m.offer&&active?`<div class="practice"><h4>Разобрать на примере?</h4><p>Могу показать три шага и дать короткое задание.</p><div class="row">${btn('accept','Начать мини-урок','BookOpen','primary')}${btn('skip','Продолжить без урока')}</div></div>`:''}
    <div class="reply-actions">
      ${(m.note&&!m.media)||m.branchCell?'<a class="source" href="#notes">Открыть закладки</a>':''}
      ${m.branchCell&&active&&m.more?btn('next','Следующая ячейка','ArrowRight','button'):''}
      ${m.missing&&!m.privateSource&&active&&s.status.online&&!s.thread.branch?btn('general','Спросить у OpenAI без материалов компании','Sparkles','source'):''}
      ${topics.map(k=>btn('pick-topic',k.title,'BookOpen','button',k.id)).join('')}
      ${active&&m.missing&&!topics.length?btn('switch-dept','Выбрать отдел','BriefcaseBusiness','source'):''}
      ${active&&m.brief&&!m.revision?btn('brief-revise','Уточнить ТЗ','PencilLine','button',n):''}
      ${m.obstacle?'':steps}
    </div>
    ${m.obstacle&&(practice||steps)?`<details class="topic-more"><summary>Упражнение и действия по теме</summary>${practice}<div class="reply-actions">${steps}</div></details>`:''}
    ${canAct&&!m.branchCell?`<div class="formats">${studioTools(n)}${audioTool(n)}${Number.isSafeInteger(m.tokens)&&m.tokens>0?`<small class="meter" title="Токенов по данным OpenAI">${m.tokens.toLocaleString('ru-RU')} токенов</small>`:''}</div>
      <div id="studio-slot-${n}" class="studio-slot"></div><div id="audio-slot-${n}"></div>`:''}
    ${s.thread.branch?'':feedbackBar(m,n,k)}${wrongOptions(s,m,n,active)}
  </div></article>`
}
