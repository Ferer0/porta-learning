import {setupHeader,survey,editor,applicationPanel} from './instruction-view.mjs'
import {destinations} from './instructions.mjs'
import { e } from './views.mjs'
import { icon as i } from './icons.mjs'
import { vendors,sites,links } from './teacher-guide.mjs'
import { B,primary,S,group,note,fold,box,tag,field,warn,selections,outbound } from './teacher-tools.mjs'
import { modes,modeTips,cases,caseIds,source,example,challenge,checklist,setupOptions,trials,experiments } from './workshop-core.mjs'
import { endAt,promptFor,labName,measure,compareMeasures,changedChecks,promptLab } from './training.mjs'
import { difficulties,summary } from './proof-book.mjs'
import { gaps } from './proof-tasks.mjs'
const titles=Object.fromEntries(caseIds.map(id=>[id,cases[id].title]))
const date=n=>new Date(n).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const select=(key,label,value,items)=>`<label class="tc-field"><b>${e(label)}</b><select data-tc="ws-${key}" id="tc-ws-${key}">${Object.entries(items).map(([v,n])=>`<option value="${e(v)}" ${value===v?'selected':''}>${e(n)}</option>`).join('')}</select></label>`
const heading=(label,title,aside='')=>`<div class="tc-title"><div>${tag(label,'Sparkles')}<h1>${e(title)}</h1></div>${aside}</div>`
const sidebar=(label,content,icon)=>box(label,content,icon,'ws-panel')
const yesno=(ok,good,bad)=>`<span class="ws-chip ${ok?'ws-ok':'ws-check'}">${e(ok?good:bad)}</span>`
function setup(w,d,s){
 const x=w.setup,name=vendors[d.vendor],role=s.thread.role,progress=Object.keys(x.marks).length
 const plan=checklist(d.vendor,x)
 const ok=Object.values(x.results).filter(v=>v==='ok').length
 const v=setupHeader(x,name)
 const nav=group(x.step===1?primary('ws-next','К текстам инструкций'):primary('ws-practice','Тренировать диалог','MessagesSquare'),B('ws-back',x.step===3?'Вернуться к тексту':'К анкете','ArrowLeft'))
 if(!x.step)return v+survey(x,role)
 if(x.step===1)return v+`<div class="tc-grid ws-layout"><div class="tc-stack">${note('Ваш сценарий · '+setupOptions.space[1][x.space],(x.daily||cases[x.task]?.title||'Другая задача')+' · '+(x.goalSkill||setupOptions.goal[1][x.goal])+(x.hobby?'. Для самопроверки придумайте похожую задачу на тему «'+x.hobby+'».':''))}${box('Проверил · '+Object.values(x.marks).filter(x=>x==='done').length+' из 10. Нет такого пункта · '+Object.values(x.marks).filter(x=>x==='missing').length,`<progress max="10" value="${progress}" aria-label="Настройки"></progress>
 ${plan.map(({card,label,tip},k)=>`<details id="tc-ws-item-${k}" tabindex="-1" ${(w.open??plan.findIndex((_,j)=>!x.marks[j]))===k?'open':''}>
 <summary><span class="ws-code">${x.marks[k]==='done'?'✓':x.marks[k]==='missing'?'—':String(k+1).padStart(2,'0')}</span>${e(label)}${x.marks[k]==='missing'?' · недоступно':''}</summary>
 <div class="tc-inner"><b>${e(card.title)}</b><p>${e(tip)}</p><p class="tc-path">${e(card.path)}</p><p>${e(card.action)}</p>
 ${note('Как проверить',card.check)}${outbound(links[card.ref],'Справка '+name)}
 ${group(B('ws-mark','Проверил','Check',k+'|done'),S('ws-mark','Нет такого пункта','',''+k+'|missing'),x.marks[k]?S('ws-mark','Снять отметку','',''+k+'|clear'):'')}</div></details>`).join('')}
 ${nav}`,'SlidersHorizontal')}</div>
 ${sidebar('Откройте '+name,`<p>${x.platform==='phone'?'На телефоне откройте меню профиля в приложении. Если опции нет, проверьте веб-версию.':'Держите сервис в соседней вкладке. Войдите в разрешённую учётную запись.'}</p>
 <p>${x.tool==='team'?'Не обходите ограничения администратора. Уточните допустимые приложения.':'Названия меню зависят от тарифа, региона и версии. Недоступные пункты можно пропустить.'}</p>
 ${outbound(sites[d.vendor],'Открыть '+name)}${note('На что обратить внимание',x.goal==='save'?'Начните с лимитов и модели. Отключите ненужные платные дополнения по согласованию.':x.goal==='speed'?'Проверьте краткий режим и формат по умолчанию.':'Сначала настройте источники, память и проверку фактов.')}
 <small>Отметки мастера независимы от справочника и не подтверждают изменения в аккаунте.</small>`,'ShieldCheck')}</div>`
 if(x.step===2)return v+editor(x,d,role,plan)
 const q=trials[w.trial],t=x.results[w.trial]
 return v+`<div class="tc-grid ws-layout">${box(destinations[x.space][0]+' · '+ok+' из 3',`${selections('ws-trial',Object.fromEntries(trials.map(([n],k)=>[k,n])),String(w.trial),'Контрольный запрос')}
 ${note(x.space==='code'?'Проверьте в Codex':'Отправьте в '+name,q[1])}${group(B('ws-copy','Скопировать пробу','Copy','trial'),x.space==='code'?'':outbound(sites[d.vendor],'Открыть '+name))}
 ${field('ws-test','Вставьте ответ сервиса',w.testAnswer,'Только ответ на учебный запрос',4,1200)}${warn}
 <div id="tc-ws-res" tabindex="-1" role="status">${t?note(t==='ok'?'Признак найден':'Проверьте правило',t==='ok'?q[2]+' Сверьте ответ вручную.':q[2]+' Уточните инструкцию и попробуйте ещё раз.',t==='ok'?'tc-good':'tc-warm'):''}</div>
 ${group(primary('ws-test-reply','Проверить ответ','ScanText'),S('ws-demo','Пример ответа','Lightbulb'))}
 ${w.demo?note('Учебный пример без оценки',q[3]):''}`,'Target')}
 ${sidebar('Что подтверждено',`${applicationPanel(x,d.vendor,role)}<p>Отметок в плане — ${progress} из 10. Успешные пробы — ${ok} из 3.</p><p>При смене инструкции пройдите пробы заново. По тексту нельзя установить состояние переключателей аккаунта. Проверка выполняется по признакам ответа.</p>
 ${trials.map(([v],k)=>`<div class="tc-line"><b>${v}</b>${yesno(x.results[k]==='ok','Есть признак',x.results[k]?'Перепроверить':'Нет пробы')}</div>`).join('')}
 ${nav}`,'ListChecks')}</div>
 <div class="tc-stack">${S('ws-stage','Выбрать другую инструкцию','Layers','2')}
 ${note('Ожидаемый эффект',x.goal==='save'?'Короткий ответ сократит повторы, но может потерять оговорки. Сравните условия и вывод с исходником.':x.goal==='speed'?'Первые действия видны быстрее. Проверьте, остались ли объяснения сложных мест.':'Сверка с источником может увеличить объём ответа, зато спорные места легче проверить.')}
 <small>Сравнение до и после доступно в редакторе инструкции. Для него нужны два ответа на одну задачу.</small></div>`
}
function memory(w,d,p){
 const weak=p.book?difficulties(p.book).slice(0,3):[]
 const stats=p.book?summary(p.book,p.now):null
 return fold('История тренировок',`<p>Задача — ${cases[w.setup.task]?.title||'Другая задача'}. Цель — ${setupOptions.goal[1][w.setup.goal]}. Подача — ${w.useful?modes[w.useful]:'по выбранному режиму'}. Сервис — ${vendors[d.vendor]}.</p>
 ${stats?`<p>В проверке навыков · попыток ${stats.attempts}, пора повторить ${stats.due}. ${weak.map(x=>gaps[x.id][0]+' — '+x.n+' из '+x.total).join('. ')}</p>`:''}
 ${w.notes.length?w.notes.slice().reverse().map(x=>`<div class="tc-line"><b>${cases[x.id].title}</b><small>${date(x.at)} · ${modes[x.mode]} · ${x.real?'есть ответ из чата':'по примеру'} · замечаний ${x.misses} · ${x.saved?'передано без потерь по правилам':'проверьте передачу'}</small></div>`).join(''):'<small>Пока нет завершённых диалогов.</small>'}
 <small>Учебная сводка остаётся в портале. Тексты тренировок и ответов лаборатории исчезнут при перезагрузке. Отдельный журнал проверок не очищается этой кнопкой.</small>
 ${S('ws-forget','Очистить память тренажёра','Trash2')}`)
}
function talk(w,d,p){
 const t=w.talk,c=cases[t.id],k=t.turns.length,done=k===endAt(t),exam=t.mode==='exam',blind=!done&&(exam||t.mode==='check')
 const final=k===endAt(t)-1,prev=t.turns.at(-1),weak=p.book?difficulties(p.book)[0]:null
 const turn=(r,n)=>`<article class="ws-turn"><small>Шаг ${n+1} · ${e(r.from)} · знаков · ${r.text.length}</small><p class="tc-mine">${e(r.text)}</p>${r.from==='Передача'?'':note('Ответ',r.answer)}
 ${blind?'':r.errors.length||r.missed.length?note('Что проверить',[...r.missed,...r.errors].join(' · '),'tc-warm'):note('Критерии совпали','Сверьте смысл и числа с источником.','tc-good')}</article>`
 const controls=group(S('ws-restart','Начать заново','RotateCcw'),S('tab','Сравнить ответы ИИ','ArrowRight','lab'))
 const hints=`${t.mode==='show'?note('Вариант инструкции',example(t.id)):''}${t.mode==='error'?note('Черновик для исправления',c.weak,'tc-warm'):''}
 ${weak&&!exam?note('Из ваших проверок',gaps[weak.id][1]):''}
 ${!exam&&t.mode!=='check'?S('ws-hint','Подсказка','Lightbulb'):''}
 ${t.hint?note('Подсказка',final?'Сформулируйте итог с действующими условиями и открытым вопросом.':k?'Укажите одно изменение. Отдельно попросите сохранить остальные условия.':challenge(t.id,t.text).find(x=>!x[1])?.[2]||'Проверьте каждую цифру в источнике.'):''}`
 const body=done?`<div id="tc-ws-review" tabindex="-1">${note(prev.errors.length?'Данные перенесены не полностью':'Передача проверена',prev.errors.length?'Сверьте с исходником · '+prev.errors.join(', '):'Все проверяемые признаки есть. Попросите коллегу повторить задачу по вашей сводке.',prev.errors.length?'tc-warm':'tc-good')}</div>
 ${t.turns.map(turn).join('')}${group(B('ws-copy','Скопировать передачу','Copy','transfer'),B('ws-useful',w.useful===t.mode?'Режим сохранён':'Этот режим помог','Check'))}${controls}`:
 `<div id="tc-ws-next-turn" tabindex="-1"></div><progress max="${endAt(t)}" value="${k}" aria-label="Шаг диалога"></progress>
 ${!blind&&!k?fold('Показать шаблон запроса',note('Шаблон запроса','Нужно [результат] для [адресат]. Используй только [данные]. Сохрани [важные условия]. Если сведений нет, задай вопрос. Проверь [критерий].')):''}
 ${k>1?fold('Предыдущие шаги',t.turns.slice(0,-1).map(turn).join('')):''}
 ${prev?turn(prev,k-1):''}${hints}
 <p class="tc-lead">${e(promptFor(t))}</p>
 ${field('ws-text',final?'Сводка для передачи':k?'Ваше уточнение':'Ваша инструкция',t.text,final?'Факты, результат, что ещё проверить…':'Напишите своими словами…',4,650)}
 ${!final?`<small>Учебная имитация выбирает заготовку по признакам запроса. Для сверки реального результата возьмите учебные данные в разрешённый чат.</small>
 <details ${t.external?'open':''}><summary>Вставить ответ из своего чата</summary><div class="tc-inner"><p>${k?'Продолжайте тот же разговор.':'Сводка будет добавлена к запросу.'} Скопируйте запрос и вставьте сюда полученный ответ.</p>${group(B('ws-copy','Скопировать запрос','Copy','turn'),outbound(sites[d.vendor],'Открыть '+vendors[d.vendor]))}${field('ws-external','Ответ из чата',t.external,'Оставьте пустым для учебной имитации',4,1200)}</div></details>`:''}
 ${warn}${group(primary('ws-turn',final?'Завершить и сверить':'Отправить в тренажёр'),k?S('ws-restart','Начать заново','RotateCcw'):'')}`
 return `${heading('Уроки по ИИ · '+vendors[d.vendor],'Тренажёр диалога',S('tab','Проверка навыков ИИ','Target','proof'))}
 <p class="hm-step">${done?'Сравните последнюю версию с первой.':k===0?'Сначала поставьте задачу. После ответа найдите пропуск и уточните запрос.':final?'Передайте только проверенные факты и нерешённые вопросы.':'Сверьте ответ с исходными условиями и исправьте одну ошибку.'}</p>
 <div class="tc-grid ws-layout hm-talk"><div class="tc-stack">${sidebar('Исходные данные',`${select('mode','Как заниматься',t.mode,modes)}${select('case','Рабочая задача',t.id,titles)}
 <p>${modeTips[t.mode]}</p>${note('Исходная сводка',source(t.id))}${k>0?note('Изменения',[c.change,...(hardLater(t,k)?[c.test]:[])].join(' ')):''}
 <small>Используйте вымышленные данные. Оценка по правилам может ошибаться. Результат здесь не меняет недельный зачёт.</small>`,'MessagesSquare')}
 ${memory(w,d,p)}
 ${w.versions.length&&!blind?fold('Сравнить первые попытки · '+w.versions.length,w.versions.map((v,k)=>{
  const prior=w.versions.slice(0,k).findLast(a=>a.id===v.id)
  const delta=prior?v.text.length-prior.text.length:0
  return note(cases[v.id].title+' · '+v.text.length+' зн.'+(prior?' ('+(delta>0?'+':'')+delta+') · замечаний '+prior.missed.length+' → '+v.missed.length:' · замечаний '+v.missed.length),v.text+(v.missed.length?'\n'+v.missed.join(' '):''))
 }).reverse().join('')):''}</div>
 ${box(done?'Разбор диалога':(final?'Передайте итог':k?'Обновите условия':'Напишите запрос')+' · '+(k+1)+' из '+endAt(t),body,'Bot')}</div>`
}
function hardLater(t,k){return endAt(t)===4&&k>=2}
const metricNames={seconds:'Секунды',input:'Вход, токены',output:'Выход, токены',cost:'Стоимость, $',changes:'Число правок'}
function resultCards(lab){
 const rows=measure(lab)
 if(rows.filter(Boolean).length<2)return note('Нужны два ответа','Заполните хотя бы два варианта. Можно разобрать два вымышленных ответа без отправки.')
 const measures=compareMeasures(rows,lab.slots)
 const ok=rows.filter(x=>x?.report.ok).length
 const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:8})
 const comparison=measures.map(({key,min,max,winners})=>(metricNames[key]||'Токены')+' · '+(max===min?'одинаково, '+fmt(min):'минимум '+fmt(min)+' у № '+winners.join(', № ')+', разница с максимумом '+fmt(max-min))).join('\n')
 const gaps=rows.flatMap(r=>r&&!r.report.ok?['№ '+(r.k+1)+' · '+r.report.checks.filter(y=>!y.ok).map(y=>y.label).join(', ')]:[])
 const changes=lab.fromPaper?changedChecks(rows):[]
 const delta=lab.fromPaper?note('Что изменилось по пяти признакам',(changes.join('\n')||'По проверяемым признакам различий нет.')+'\nСверьте стиль и правила инструкции вручную. Одна пара ответов не доказывает эффект настройки.'):''
 return `${delta}${gaps.length?note('Что исправить перед повтором',gaps.join('\n'),'tc-warm'):''}<div class="ws-comparison">${rows.map((r,k)=>{
  if(!r)return ''
  const x=lab.slots[k]
  return `<article class="ws-column"><small>${e(x.setting)} · ${r.source}</small><b>${e(labName(x))}</b>
  ${yesno(r.report.ok,'5 из 5 признаков',r.report.count+' из 5 признаков')}
  ${r.report.checks.map(y=>`<div class="ws-match ${y.ok?'':'ws-miss'}">${i(y.ok?'Check':'CircleMinus',16)}${e(y.label)}</div>`).join('')}
  <dl>${[['Запрос, знаки',r.chars],['Токены',r.total],...Object.entries(metricNames).map(([key,title])=>[title,x[key]])].map(([key,v])=>`<div><dt>${key}</dt><dd>${v===''||v==null?'—':e(v)}</dd></div>`).join('')}</dl>
  <p class="hm-pre">${e(x.answer)}</p>${S('ws-slot','Открыть вариант','ArrowRight',String(k))}</article>`
 }).join('')}</div>
 ${comparison?note('Сравнение по показателям',comparison+'\nТолько актуальные ответы без замечаний по правилам. Учебные примеры исключены.','tc-good'):note('Пока нельзя выбрать по расходам','Нужны два актуальных ответа без замечаний и один общий показатель. Примеры не участвуют.')}
 ${note('Как принять решение','Все признаки найдены в '+ok+' ответах. Сначала подтвердите факты и формат вручную. Сравнивайте затраты только для подходящих ответов. Прочерк означает отсутствие данных. Примеры не показывают качество реальных моделей.')}`
}
function labView(w,d,s){
 const lab=w.lab,k=lab.selected,x=lab.slots[k],same=!!lab.fromPaper||!['size','prompt'].includes(lab.type),master=same?lab.slots[0]:x
 const canAPI=!lab.fromPaper&&x.v==='chatgpt'&&['model','size','context','prompt'].includes(lab.type)
 const intro=lab.fromPaper?`<div class="ws-head"><div><b>${e(destinations[lab.fromPaper.key][0])} · до и после</b>
 <p>Откройте два чистых диалога в одной модели. Скопируйте запросы по очереди и вставьте ответы ниже. Данные и задача совпадают, только во втором запросе есть ваш текст.</p></div>${select('scenario','Учебная задача',lab.id,titles)}</div>
 ${fold('Инструкция во втором запросе',`<p class="hm-pre">${e(lab.fromPaper.text)}</p>`)}
 <small>Проверяется текст в запросе. Настройки аккаунта не меняются. Портал ничего не отправляет. Перед копированием уберите личные данные.</small>`:`<div class="ws-head">${select('experiment','Что сравнить',lab.type,Object.fromEntries(Object.entries(experiments).map(([k,[v]])=>[k,v])))}${select('scenario','Учебная задача',lab.id,titles)}</div>
 <p>${experiments[lab.type][1]} Для внешних сервисов скопируйте задание и вставьте ответ вручную. Только учебные данные.</p>`
 const editor=box('Запрос · вариант '+(k+1),`
 ${field('ws-prompt',lab.fromPaper?'Одна задача для двух запросов':same?'Общая инструкция для всех вариантов':'Инструкция варианта',master.prompt,'Ваша инструкция…',4,650)}
 ${note('Прилагаемая сводка',x.info)}<small id="tc-ws-length">Запрос со сводкой · ${promptLab(lab,k).length} знаков. ${same?'Изменение общей инструкции требует новых ответов для всех вариантов.':''}</small>
 ${group(B('ws-copy','Скопировать запрос','Copy','lab'),outbound(sites[x.v],'Открыть '+vendors[x.v]))}
 ${canAPI?(s.status.workshop&&s.status.online&&s.status.teacher?group(B('ws-api',w.pending?'Ожидаем ответ…':'Выполнить в OpenAI API','Sparkles')):'<small>Вызов модели доступен на сервере 0.17 или новее с включёнными ответами OpenAI.</small>'):''}
 ${canAPI?'<small>Встроенный вызов использует серверную модель OpenAI без настроек аккаунта ChatGPT. Это отдельный источник ответа.</small>':''}
 ${x.stale?note('Запрос изменён','Замените ответ на результат нового запроса.','tc-warm'):''}${x.problem?note('Ответ не заменён',x.problem,'tc-warm'):''}`,'SlidersHorizontal')
 const answer=box('Показатели · '+x.setting,`<small>${x.origin==='api'?'OpenAI API · '+e(x.model):x.origin==='demo'?'Учебный пример без вызова модели':'Ручной ввод · '+vendors[x.v]}</small>
 
 ${x.origin==='api'?`<small>Фактические данные вызова · ${x.total??'нет показаний'} токенов. ${x.cached!=null?'Из входа в кэше '+x.cached+'.':''} При изменении текста ответ перейдёт в ручной режим.</small>`:`<label class="tc-field">Название модели или режима<input data-tc="ws-model" maxlength="70" value="${e(x.model)}" placeholder="Если известно"></label>`}
 ${fold('Время, токены, стоимость и правки',`<p>Внесите известные показатели. Оставьте неизвестные поля пустыми. Кэш уже входит во входные токены.</p><div class="ws-values">${Object.entries(metricNames).map(([key,label])=>`<label class="tc-field">${label}<input type="number" step="${key==='cost'||key==='seconds'?'any':'1'}" min="0" max="10000000" data-tc="ws-num-${key}" value="${e(x[key])}" ${x.origin==='api'&&['seconds','input','output'].includes(key)?'readonly':''}></label>`).join('')}</div>`)}
 <small>В сравнении учитываются только введённые значения. В истории текущей вкладки остаются только показатели сверки.</small>`,'FileCheck2')
 const columns=lab.slots.map((slot,j)=>`<section class="lab-col" data-active="${k===j}"><div class="tc-line"><b>${j+1} · ${e(labName(slot))}</b><small id="tc-ws-status-${j}">${slot.stale?'Обновите ответ':slot.origin==='demo'?'Учебный пример':slot.origin==='api'?'API':slot.answer?'Введено вручную':'Нет ответа'}</small></div>
  <small>${slot.setting===labName(slot)?'':e(slot.setting)}</small>
  ${lab.fromPaper?B('ws-pair-copy',j?'Копировать с инструкцией':'Копировать без инструкции','Copy',String(j)):''}
  ${field(j===k?'ws-answer':'ws-variant-'+j,'Ответ '+(j+1),slot.answer,'Вставьте ответ для сравнения',5,1200)}
  <button type="button" class="tc-button" aria-pressed="${j===k}" data-act="tc-ws-slot" data-value="${j}">${i('SlidersHorizontal',16)}Запрос и показатели · ${j+1}</button></section>`).join('')
 return `${heading('Лаборатория · ручной запуск','Сравнение ответов ИИ',lab.fromPaper?B('ws-pair-return','Вернуться к инструкции','ArrowLeft'):S('ws-sample','Загрузить два примера','Lightbulb'))}
 <fieldset class="lab-desk" ${w.pending?'disabled':''} aria-label="Варианты ответа">
 <div class="tc-stack">${intro}</div>
 <div class="lab-answers">${columns}</div>
 <div class="tc-line">${group(primary('ws-compare','Сравнить ответы','ChartNoAxesColumn'),S('ws-wipe',lab.fromPaper?'Выйти из сравнения и очистить':'Очистить эксперимент','Trash2'))}<small>Нужны минимум два ответа. Тексты удаляются при перезагрузке.</small></div>
 ${warn}
 </fieldset>
 <section class="tc-stack" id="tc-ws-results" tabindex="-1" aria-live="polite">${lab.compared?resultCards(lab):''}</section>
 <fieldset class="tc-duo ws-lab" ${w.pending?'disabled':''} aria-label="Настройки варианта">${editor}${answer}</fieldset>
 ${group(S('tab','Рассчитать расходы с учётом повторов','ChartNoAxesColumn','cost'))}
 ${lab.rounds.length?fold('Сравнения в этой вкладке · '+lab.rounds.length,lab.rounds.slice().reverse().map(r=>`<div class="tc-line"><b>${experiments[r.type][0]} · ${cases[r.id].title}</b><small>${date(r.at)} · ${r.scores.map(n=>n==null?'—':n+'/5').join(' · ')}${r.demo?' · есть примеры':''}</small></div>`).join('')):''}`
}
export function workshopView(d,s,p,w){
 return d.tab==='setup'?setup(w,d,s):d.tab==='talk'?talk(w,d,p):labView(w,d,s)
}
