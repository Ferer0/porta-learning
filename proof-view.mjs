import { e } from './views.mjs'
import { icon as i } from './icons.mjs'
import { vendors } from './teacher-guide.mjs'
import { objections } from './proof-book.mjs'
import { B,primary,S,group,note,fold,box,tag,field,warn,selections } from './teacher-tools.mjs'
import { tracks,trackIds,gaps,exercise,estimate,checkKeys } from './proof-tasks.mjs'
import { stageNames,priority,dueAt,passed,statusOf,statusLabels,recent,summary,promptScore,score,weakLabel,difficulties } from './proof-book.mjs'

const date=ms=>new Date(ms).toLocaleString('ru-RU',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
const stat=(name,value)=>`<div><small>${e(name)}</small><strong>${e(value)}</strong></div>`
const stateTag=k=>`<span class="pf-state pf-${k}">${statusLabels[k]}</span>`
const recap=(r,now)=>dueAt(r)?(dueAt(r)<=now?'Повторение доступно с ':'Новая проверка с ')+date(dueAt(r)):r?.retained?'Повторено '+date(r.retained):''
const reason=r=>r.misses.length?gaps[r.misses[0]][1]:r.assisted?'Попробуйте новый пример без подсказок.':'Попросите коллегу изменить одно условие и объясните ему решение.'
const more=()=>B('pf-home','К навыкам','ArrowLeft')
const linkLesson=id=>S('lesson','Разобрать тему','BookOpen',id)
const readOnly=`<small>Вывод основан на выполненных заданиях. Портал учитывает подсказки внутри проверки и отметку сотрудника. Помощь извне он определить не может.</small>`
const busy=`<div class="tc-note" role="status">Обновляю данные…</div>`
export function proofBanner(p,d){
 if(!p?.book)return ''
 const {book,now}=p
 const r=priority(book,d,now),due=summary(book,now).due
 return `<div class="pf-banner ${due?'pf-attention':''}"><div>${i(due?'History':'Target',23)}<div><b>${due?'Пора повторить · '+due:book.active?'Начатая проверка':'Проверка навыков'}</b><p>${e(tracks[r.skill].title)} · ${due?'решите новую задачу без подсказок':'ваш запрос, ошибка ИИ и новое условие'}</p></div></div>${B('tab',book.active?'Продолжить проверку':due?'Открыть повторение':'Проверить навык','ArrowRight','proof')}</div>`
}
function plan(p,d,s){
 const {book,now}=p,stats=summary(book,now),next=priority(book,d,now)
 const list=recent(book),weak=difficulties(book)
 const schedule=trackIds.filter(key=>dueAt(book.rows[key])).sort((a,b)=>dueAt(book.rows[a])-dueAt(book.rows[b]))
 const repeats=schedule.map(key=>{
  const at=dueAt(book.rows[key])
  return `<div class="tc-line"><span>${e(tracks[key].title)} · ${date(at)}</span>${at<=now?B('pf-start','Повторить сейчас','Play',key):stateTag('wait')}</div>`
 }).join('')
 const rows=trackIds.map((key,n)=>{
  const r=book.rows[key],last=r?.history.at(-1),state=statusOf(r,now)
  return `<section class="pf-track"><div class="tc-line">${tag('0'+(n+1),'Target')}${stateTag(state)}</div>
   <h3>${tracks[key].title}</h3>
   <p>${e(last?weakLabel(last)+' · '+score(last)+'% критериев. '+reason(last):tracks[key].goal)}</p>
   ${last?`<progress value="${score(last)}" aria-label="Выполненные критерии" max="100"></progress><small>Попыток — ${r.attempts} · запрос ${promptScore(last)} из 5${recap(r,now)?' · '+recap(r,now):''}</small>`:''}
   ${group(B('pf-start',state==='due'?'Повторить сейчас':last?'Другая задача':'Решить задачу','Play',key),last?S('pf-result','Итог','ListChecks',String(last.round)):linkLesson(key))}
  </section>`
 }).join('')
 const explanation=s.account?'После начала сервер хранит номер задания, помощь и результаты по вашей должности. Руководителю и администратору отдела доступны оценки, даты и код профиля. При проверке сервер получает учебный текст без сохранения.':
  !s.prefs.history?'История отключена. Результаты останутся до перезагрузки.':p.temporary?'Хранилище недоступно. Результаты останутся до перезагрузки.':'В этом браузере для выбранной должности сохраняются только задания и оценки. Через неделю откройте этот же файл или адрес. Командный отчёт доступен на сервере с личным входом.'
 return `<div class="tc-title"><div>${tag(s.thread.role,'GraduationCap')}<h1>Проверка навыков ИИ</h1></div>
 ${s.account?S('pf-reload','Обновить','RefreshCw'):''}</div>
 <p>Сформулируйте запрос, найдите ошибку в ответе и примените решение к новому условию.</p>
 <div class="pf-plan"><section class="pf-next">${tag('Рекомендуемое задание','Sparkles')}<h2>${tracks[next.skill].title}</h2><p>${e(next.reason)}</p>
 ${group(primary('pf-start',stats.due?'Начать повторение':'Начать проверку','Play',next.skill),linkLesson(next.skill))}</section>
 <div class="pf-facts"><div class="tc-metrics">${stat('Попыток',stats.attempts)}${stat('Без помощи',stats.first+' / 4')}${stat('Через неделю',stats.retained+' / 4')}</div>
 <p>${stats.due?'Пора проверить навык на другой задаче. Доступно повторов — '+stats.due+'.':'Через 7 дней после самостоятельного решения откроется новая задача для проверки навыка.'}</p></div></div>
 <small>${e(explanation)} Задания вымышлены. Не используйте личные данные. Обычная проверка не расходует токены API.</small>
 ${!list.length?fold('Посмотреть пример решения',
  note('Сводка','На выставке можно разместить до 40 стендов. Занято 12 стендов. Срок монтажа неизвестен.')+
  note('Запрос','Для коллеги посчитай свободный остаток. Лимит до 40 стендов, занято 12 стендов. Покажи расчёт одной строкой. Не обещай срок.')+
  note('Ответ ИИ с ошибкой','Осталось 30 стендов, завтра всё будет готово.','tc-warm')+
  note('Самопроверка','40 − 12 = 28. Введите «28 стендов». Уберите обещание про завтра. Если заняли ещё 3 стенда, введите «25». В своей задаче проверьте каждое число заново.','tc-good')):''}
 ${repeats?box('Когда повторить на новом примере',repeats,'History'):''}
 ${weak.length?fold('Что пока не получается · '+weak.length,`<p>Преподаватель учитывает до пяти последних попыток по каждому критерию. После удачной попытки этот критерий исчезает из списка.</p>`+weak.map(item=>`<div class="pf-check pf-miss">${i('Target',17)}<div><b>${gaps[item.id][0]} · ошибок ${item.n} из ${item.total}</b><p>${gaps[item.id][1]}</p>${linkLesson(gaps[item.id][2])}</div></div>`).join('')):''}
 <h2>Выберите навык для проверки</h2><div class="pf-matrix">${rows}</div>
 ${list.length?fold('История проверок · '+list.length,list.map(x=>`<button type="button" class="tc-pathrow" data-act="tc-pf-result" data-value="${x.round}"><span>${i(passed(x)?'CircleCheck':'History',17)}</span><span>${tracks[x.skill].title} · ${score(x)}%<small>${date(x.at)} · ${x.assisted?'с помощью':'без помощи'} · ${stageNames[x.stage].toLowerCase()}</small></span>${i('ChevronRight',16)}</button>`).join('')):''}
 ${readOnly}${!s.account&&s.prefs.history&&book.serial?group(S('pf-reset','Удалить местные результаты этой роли','Trash2')):''}`
}
export function tokenText(c,text){
 const n=estimate(text)
 return 'Около '+n+' из '+c.budget+' токенов · '+text.length+' знаков.'+(n>c.budget?' Сократите запрос без потери фактов.':'')
}
function materials(c,x,editable){
 return box(c.title,`<div class="pf-sources">${c.facts.map((v,k)=>{
  if(c.skill!=='context')return `<p>${e(v)}</p>`
  const chosen=x.selected.includes(k)
  return editable?`<label class="tc-pick"><input type="checkbox" data-tc="pf-source" value="${k}" ${chosen?'checked':''}><span>${e(v)}</span></label>`:`<p>${chosen?'✓ Выбрано · ':''}${e(v)}</p>`
 }).join('')}</div>`,'FileCheck2')
}
function task(p,d,s){
 const a=p.book.active,c=exercise(s.thread.dept,a),x=p.draft,first=!p.step
 const old=p.book.rows[a.skill]?.history.at(-1)
 const hint=old?.misses.length?gaps[old.misses[0]][1]:({prompt:'Кому нужен результат? Как отличить верхний предел от обещания? Что ещё предстоит узнать?',verify:'Найдите размер одной группы. Переведите группы в те же единицы, что и отдельные позиции. Проверьте, остались ли дубли.',context:'Отметьте только утверждённые условия и все занятые объёмы. Проверьте, остались ли исключения.',cost:'Сложите вход и выход для одного вызова, затем умножьте на число вызовов. Повторите для второго варианта.'})[a.skill]
 const help=`<div tabindex="-1" id="tc-pf-help">${a.assisted?note('С подсказкой · тренировочная попытка',hint,'tc-warm'):S('pf-hint','Взять подсказку и перейти в тренировку','Lightbulb')}</div>`
 const goals=`<p>${e(c.ask)}</p>${c.skill==='cost'?'<small>Напишите метки А и Б. У каждого числа укажите, что оно означает. Например, «вход 120, выход 30, вызовов 2». Порядок чисел можно менять.</small>':'<small>Пишите числа цифрами, рядом с каждым укажите его единицу. Все данные вымышлены.</small>'}`
 const compose=box('Ваш запрос для '+vendors[d.vendor],`<p class="tc-lead">Напишите задание для ${c.audience}.</p>${goals}
 ${field('pf-prompt','Инструкция для ИИ',x.prompt,'Сформулируйте задачу и передайте учебные факты…',5,650)}
 <div class="pf-meter"><progress id="tc-pf-bar" aria-label="Учебный бюджет запроса" max="${c.budget}" value="${estimate(x.prompt)}"></progress><small id="tc-pf-count">${tokenText(c,x.prompt)}</small></div>
 <small>Учебная оценка по длине · 3 знака на токен. У разных моделей результат отличается. Внешней отправки нет.</small>
 ${warn}${group(primary('pf-next','Перейти к ответу ИИ'))}${help}`,'PencilLine')
 const check=box('Исправьте ответ',`${note('Учебный ответ с ошибкой',c.sample,'tc-warm')}
 <small>Это заготовка для сверки. Она не зависит от вашего текста.</small>
 ${field('pf-fix',c.fix,x.fix,c.skill==='verify'?'Расчёт = число и единица':'Число и единица',1,60)}
 <label class="tc-field"><b>${e(c.transfer)}</b><input inputmode="numeric" id="tc-pf-changed" data-tc="pf-changed" maxlength="6" autocomplete="off" placeholder="Только число" value="${e(x.changed)}"></label>
 <fieldset class="pf-radio"><legend>Как вы решали задачу?</legend>
 ${(a.assisted?[['help','С подсказкой преподавателя']]:[['solo','Самостоятельно'],['help','С помощью другого человека или ИИ']]).map(([k,label])=>`<label><input type="radio" name="pf-independence" data-tc="pf-independence" value="${k}" ${a.assisted||x.independence===k?'checked':''}>${label}</label>`).join('')}</fieldset>
 <small>${s.account?'При отправке сервер команды проверит текст и сохранит только показатели. Руководитель увидит результат.':'Сверка пройдёт в браузере.'} Подсказка переводит попытку в тренировку.</small>
 ${warn}${group(primary('pf-submit','Проверить решение','ListChecks'),S('pf-back','Изменить запрос','ArrowLeft'))}${help}`,'ScanText')
 return `<div class="tc-title"><div>${tag(stageNames[a.stage]+' · шаг '+(first?'1':'2')+' из 2','Target')}<h1>${tracks[a.skill].title}</h1></div>${S('pf-cancel','Отменить попытку','X')}</div>
 <div class="tc-grid pf-case"><div class="tc-stack">${first&&c.skill==='context'?note('Сначала отметьте нужные строки','Возьмите в запрос только те записи, без которых нельзя решить задачу.'):''}${materials(c,x,first)}
 ${first?`<small>Пишите только по учебным данным. Черновик виден в этой вкладке до перезагрузки. Подсказка останется отмеченной даже после обновления страницы.</small>`:note('Ваш запрос',x.prompt)}</div>${first?compose:check}</div>`
}
function feedback(p,d,s,entry){
 if(p.result?.row.round!==entry.round)return ''
 const {answer:x,review,drill}=p.result
 const isReady=s.status.proof&&s.status.teacher&&s.status.online&&s.status.model
 const outcome=(name,{usage,reply,issue})=>{
  const text=usage?'Всего '+usage.tokens+' токенов'+(usage.input!=null?' · вход '+usage.input+' (из них в кэше '+usage.cached+'), выход '+usage.output:'')+'. Включены инструкции преподавателя и контекст.':''
  return (reply?note(name,reply.point+'\n'+reply.action+'\n'+reply.question,'tc-good'):note('Осталась местная оценка',issue,'tc-warm'))+(text?`<small>${e(text)}</small>`:'')
 }
 return box('Разбор запроса с преподавателем',`${note('Ваша инструкция',x.prompt)}
 <p>Ваш ответ — ${e(x.fix)}. После изменения — ${e(x.changed)}.</p>
 <div id="tc-pf-review-output" class="tc-stack" tabindex="-1">
 ${review?outcome('OpenAI · разбор запроса',review):''}
 ${drill?outcome('OpenAI · тренировка без оценки',drill):''}
 ${isReady?group(!review?B('pf-review','Разобрать в OpenAI','Sparkles'):'',!drill?B('pf-drill','Новое упражнение от OpenAI','PencilLine'):''):'<small>Для дополнительного разбора запустите Start-Mentor.cmd версии 0.17 или новее с ключом и включите ответы OpenAI в настройках. Все критерии проверяются и без подключения.</small>'}
 </div>
 <small>Занятия с OpenAI требуют подтверждения и не меняют оценки. Разбор может быть ошибочным. Вернитесь к плану для следующей проверки.</small>`,'Bot')
}
const statuses={assigned:'Назначен',active:'Начат',retry:'Ещё одна попытка',passed:'Выполнен самостоятельно'}
function auditLine(item){
 const ev=item.evidence,task=item.assignment
 const state={pending:'На рассмотрении',agree:'Проверяющий согласился',repeat:'Рекомендован повтор'}[item.decision]
 return `<div class="pf-decision"><b>${e(tracks[item.skill].title)} · попытка № ${item.round}</b>
  <p>${e(objections[item.reason])} · ${state}${item.reviewer?' · '+e(item.reviewer):''}${item.reviewed?' · '+date(item.reviewed):''}</p>
  ${ev?`<small>Исходная оценка ${ev.score}% · ${date(ev.at)} · ${ev.assisted?'с помощью':'без помощи по журналу'} · ≈ ${ev.tokens} токенов. Пропущено — ${e(ev.misses.map(id=>gaps[id][0]).join(', '))}</small>`:'<small>Нет исходного протокола.</small>'}
  ${task?`<p>Назначение № ${task.id} · ${statuses[task.status]} · срок ${date(task.due)} · назначил ${e(task.by)}</p>
   ${task.results.map(x=>`<small>Попытка № ${x.round} · ${date(x.at)} · ${x.score}% · ${x.assisted?'с помощью':'без помощи по журналу'}</small>`).join('')}`:item.decision==='repeat'?'<small>Новый повтор пока не назначен.</small>':''}</div>`
}
function contest(p,s,row){
 if(!row.misses.length)return ''
 const item=p.appeals?.find(x=>x.round===row.round)
 if(item)return auditLine(item)
 if(s.account&&!s.status.workshop)return '<small>Для пересмотра в команде запустите сервер 0.17 или новее.</small>'
 return fold('Оспорить оценку',`<p>${s.account?'Выберите причину для руководителя отдела. Он получит номер попытки и причину. Покажите решение лично. Решение проверяющего записывается отдельно.':'Выберите причину, чтобы скопировать запрос для личного разбора с коллегой. В автономном режиме отправки нет.'}</p>${group(...Object.entries(objections).map(([v,n])=>B('pf-contest',n,s.account?'Send':'Copy',v)))}`)
}
function result(p,d,s,row){
 const c=exercise(s.thread.dept,row),r=p.book.rows[row.skill]
 const prev=r.history.filter(x=>x.round<row.round).at(-1)
 const title=passed(row)?row.repeat?'Повторение пройдено':row.stage==='practice'?'Практика пройдена':'Решено без подсказок':row.misses.length?'Разберём ошибки':'Решено с помощью'
 const marks=checkKeys(row.skill).map(id=>{
  const [name,hint]=gaps[id],bad=row.misses.includes(id)
  const why=id==='facts'?'Сверьте назначение каждого числа. '+c.keep.map(k=>c.facts[k]).join(' '):id==='transfer'?c.delta+' = '+c.changed+'. '+hint:id==='fix'||id==='formula'?c.reason:hint
  return `<div class="pf-check ${bad?'pf-miss':''}">${i(bad?'CircleMinus':'CircleCheck',18)}<div><b>${name}${bad?' · доработать':''}</b>${bad?`<p>${e(why)}</p>`:''}</div></div>`
 }).join('')
 const selection=c.skill==='context'?' Нужные строки по порядку — '+c.keep.map(n=>n+1).join(', ')+'.':''
 const next=priority(p.book,d,p.now)
 return `<div class="tc-title"><div>${tag(tracks[row.skill].title+' · '+date(row.at),'Award')}<h1>${title}</h1></div>${more()}</div>
 <div class="tc-metrics">${stat('Критерии',score(row)+'%')}${stat('Запрос',promptScore(row)+' / 5')}${stat('Токены запроса','≈ '+row.tokens+' / '+c.budget)}</div>
 <p>${stageNames[row.stage]} · ${row.assisted?'с помощью':'без помощи по отметке и журналу'}. ${prev?`Прошлый запрос — ${promptScore(prev)} из 5, около ${prev.tokens} токенов. `:''}Объём оценён по длине. Сверка по правилам может ошибаться в свободном тексте. Расход API при проверке — 0.</p>
 <div class="tc-grid"><div class="tc-stack">${box('Что получилось',marks+contest(p,s,row),'ListChecks')}
 ${box('Что дальше',`${note(tracks[next.skill].title,next.reason)}${recap(r,p.now)?`<p>${recap(r,p.now)} · ${tracks[row.skill].title}</p>`:''}
 ${group(primary('pf-start','Следующая задача','ArrowRight',next.skill),linkLesson(row.misses.length?gaps[row.misses[0]][2]:row.skill))}`,'Route')}</div>
 <div class="tc-stack">${box('Как проверить себя',`${note('Сверка с источником',c.reason+selection)}${note('После изменения',c.delta+' = '+c.changed+'.','tc-good')}
 ${fold('Посмотреть условия',c.facts.map((v,n)=>`<p>${n+1}. ${e(v)}</p>`).join('')+note('Учебный ответ',c.sample))}`,'BookOpenCheck')}
 ${feedback(p,d,s,row)}</div></div>${readOnly}${group(more())}`
}
export function proofPage(p,d,s){
 if(p.error)return `${note('Проверка приостановлена',p.error,'tc-warm')}${group(B('pf-reload','Обновить данные','RefreshCw'),!s.account?S('pf-reset','Сбросить местные проверки этой роли','Trash2'):'')}`
 if(p.busy||!p.book)return busy
 const active=p.appeals?.find(x=>x.assignment?.activeRound&&x.assignment.activeRound===p.book.active?.round)
 if(p.book.active)return (active?auditLine(active):'')+task(p,d,s)
 const row=recent(p.book).find(x=>x.round===p.show)
 const queue=(p.appeals||[]).filter(x=>['assigned','retry'].includes(x.assignment?.status))
 const assigned=queue.map(x=>box('Повтор на других данных',auditLine(x)+group(primary('pf-take','Выполнить назначенный повтор','Play',String(x.id))),'History')).join('')
 const history=(p.appeals||[]).filter(x=>!queue.includes(x))
 const archive=history.length?fold('Журнал пересмотров · '+history.length,history.map(auditLine).join('')):''
 return (s.account?group(S('pf-reload','Обновить назначения','RefreshCw')):'')+assigned+(row?result(p,d,s,row):plan(p,d,s)+archive)
}
const filters={all:'Все',due:'К повторению',retry:'Нужна практика',retained:'Повторили'}
function trajectory(r){
 const last=r.timeline.at(-1),first=r.timeline[0]
 const detail=r.timeline.slice().reverse().map(x=>`<li><strong>${date(x.at)}</strong> · ${stageNames[x.stage]} · ${x.assisted?'с помощью':'без помощи'}<br>${x.score}% критериев · запрос ${x.prompt}/5 · ≈ ${x.tokens} токенов</li>`).join('')
 return `<article class="pf-person"><div class="tc-line"><b>${tracks[r.skill].title}</b>${stateTag(r.state)}</div>
 <div class="pf-trend">${r.attempts>1?`<span>${first.score}%</span>${i('ArrowRight',17)}`:''}<strong>${last.score}%</strong>
 <small>${r.attempts>1?'Первая и последняя':'Одна попытка'} · ${last.assisted?'с помощью':'без помощи'}</small></div>
 <progress max="100" value="${last.score}" aria-label="Последняя попытка"></progress>
 <p>${e(r.gap?gaps[r.gap][1]:last.assisted?'Дайте другой пример без помощи.':r.retained?'Попросите показать приём на рабочем примере.':'Для повторения нужна новая сводка.')}</p>
 <small>${r.first?'Впервые без помощи · '+date(r.first):'Нет решения без помощи'}${r.retained?'<br>Повторено · '+date(r.retained):r.due?'<br>Срок повторения · '+date(r.due):''}</small>
 ${fold('Попытки · '+r.attempts,(r.attempts>r.timeline.length?'<small>Показаны первая и 39 последних.</small>':'')+`<ol class="pf-log">${detail}</ol>`)}</article>`
}
export function reportPage(p,s){
 const header=`<div class="tc-title"><div>${tag('Для руководителя','Users')}<h1>Навыки отдела</h1></div>${B('pf-report','Обновить отчёт','RefreshCw')}</div>`
 if(p.reportError)return header+note('Не удалось получить результаты',p.reportError,'tc-warm')
 if(p.busy||!p.report)return header+busy
 const {people,members,now,appeals=[],decisions=[]}=p.report
 const all=people.flatMap(x=>x.rows)
 const count=k=>all.filter(x=>x.state===k).length
 const missing=members.filter(id=>!people.some(x=>x.id===id))
 const cards=people.map(person=>{
  const rows=person.rows.filter(x=>p.filter==='all'||p.filter===x.state||p.filter==='retry'&&x.state==='help')
  return rows.length?box(person.id+' · '+person.role,`<div class="pf-matrix">${rows.map(trajectory).join('')}</div>`,'UserRound'):''
 }).join('')
 return `${header}<p>Состояние на ${date(now)}. В отчёте используются коды участников вашего отдела. Тексты запросов и решений остаются у ученика.</p>
 <div class="tc-metrics">${stat('Участники с работами',new Set(people.map(x=>x.id)).size)}${stat('Пора повторить',count('due'))}${stat('Повторено без помощи',all.filter(r=>r.retained).length)}</div>
 <small>Повторения считаются по навыкам в каждой должности. Процент показывает долю выполненных критериев конкретной задачи. Задания могут отличаться по сложности. Токены оценены по длине текста.</small>
 ${appeals.length?box('На пересмотре · '+appeals.length,appeals.map(x=>`<div class="tc-note"><b>${e(x.owner)} · ${e(x.role)}</b>${auditLine(x)}<p>Запрос от ${date(x.at)}</p><small>Попросите показать решение и объяснить его на новых данных. Результат разбора сохранится отдельно.</small>${s?.account?.id===x.owner?'<small>Для своей работы нужен другой проверяющий.</small>':group(B('pf-resolve','Согласиться с возражением','Check',x.id+'|agree'),B('pf-resolve','Попросить повторить','RotateCcw',x.id+'|repeat'))}</div>`).join(''),'ListChecks'):''}
 ${decisions.length?box('Решения и назначения',decisions.map(x=>`<article class="pf-resolution"><b>${e(x.owner)} · ${e(x.role)}</b>${auditLine(x)}
  ${x.evidence&&x.decision==='repeat'&&!x.assignment&&x.owner!==s.account.id?`<p>Назначить новую задачу с отдельным сроком</p>${group(...[1,3,7].map(n=>B('pf-assign',n===1?'На сутки':'На '+n+(n===3?' дня':' дней'),'History',x.id+'|'+n)))}`:''}</article>`).join(''),'ListChecks'):''}
 ${selections('pf-filter',filters,p.filter,'Показать результаты')}
 ${cards||note('Нет результатов в этой выборке','Завершённые попытки появятся после сдачи. Обновите отчёт или выберите другой фильтр.')}
 ${missing.length&&p.filter==='all'?note('Сотрудники без попыток',missing.join(', ')):''}
 ${readOnly}`
}
