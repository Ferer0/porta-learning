import { e, btn } from './views.mjs'
import { icon as i } from './icons.mjs'
import { tracks } from './ai-cases.mjs'
import { dialogFor, recordReview } from './ai-practice.mjs'
import { initial, empty, getTrack, joinPrompt, caution, sizes, questionIssue, feedbackFor, correctionIssue, tips, restoreAcademy, selfCheck, summary } from './ai-practice.mjs'

const steps=['Разбор','Запрос','Правка','Своя задача','Проверка','Итог']
const button=(act,label,icon,value='',kind='al-btn')=>btn('al-'+act,label,icon,kind,value)
const main=(act,label,icon='ArrowRight',value='')=>button(act,label,icon,value,'al-btn al-main')
const subtle=(act,label,icon,value='')=>button(act,label,icon,value,'al-mini')
const note=(title,body,kind='')=>`<div class="al-note ${kind}"><strong>${e(title)}</strong><p>${e(body)}</p></div>`
const textField=(r,key,label,ph='',rows=4)=>`<label class="al-field"><b>${e(label)}</b><textarea id="al-${key}" rows="${rows}" data-ai="${key}" maxlength="${sizes[key]}" placeholder="${e(ph)}" autocomplete="off" spellcheck="true">${e(r[key])}</textarea></label>`
const errorBox='<p id="al-error" tabindex="-1" role="alert" hidden></p>'
const exampleSource='https://help.openai.com/ru-ru/articles/10032626-prompt-engineering-best-practices-for-chatgpt'
const factSource='https://help.openai.com/ru-ru/articles/8313428-does-chatgpt-tell-the-truth'
const outside=(url,label)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${e(label)} ${i('ExternalLink',14)}</a>`
const copy=(id,label='Скопировать запрос')=>subtle('copy',label,'Copy',id)
const block=(title,content,icon='FileText')=>`<section class="al-box"><h2>${i(icon)}${e(title)}</h2>${content}</section>`
const row=(...items)=>`<div class="al-row">${items.join('')}</div>`
const help=(title,body)=>`<details><summary>${e(title)}</summary>${body}</details>`
const brief=(task)=>`<div class="al-brief"><div class="al-tag">${i('Target',17)}Задание</div><p>${e(task.task)}</p>
  <div class="al-source"><b>${i('BookOpen',16)}Источник · вымышленные данные</b><p>${e(task.source)}</p></div></div>`
function offers(t,r,idx){
  const done=r?.step===5
  return `<article class="al-course al-c${idx}"><div class="al-top"><span class="al-glyph">${i(t.icon,25)}</span>${e(t.group)}<small>0${idx+1}</small></div>
    <h2>${e(t.title)}</h2><p>${e(t.skill)}</p>
    <div class="al-bottom">
    ${r?`<div class="al-track" aria-hidden="true"><div style="width:${r.step*20}%"></div></div>
      <small>${done?'Сверено · '+(r.source==='real'?'с ответом из чата':'на примере'):e(steps[r.step])+' · шаг '+(r.step+1)+' из 6'}</small>`:''}
    ${button('open',done?'Посмотреть итог':r?'Продолжить':'Начать урок',done?'CircleCheck':'ArrowRight',t.id,'al-btn al-wide')}
    ${!r||r.step===0?subtle('skip','Сразу к заданию','Target',t.id):subtle('reset','Начать заново','RotateCcw',t.id)}</div></article>`
}
const turn=(title,text)=>text?'<div class="al-turn"><small>'+e(title)+'</small><p>'+e(text)+'</p></div>':''
function activeTurns(t,r,mine){
  if(!r)return ''
  return mine?turn('Запрос в уроке',r.ask)+turn('Моя правка',r.follow)+turn('Самостоятельная задача',r.solo)+turn('Уточнение в чате',r.retry)+turn('Мой итог',r.final):
    turn('Учебный ответ',r.ask&&r.step>=2?t.guided.parts.join(' '):'')+turn('Исправленный пример',r.follow&&r.step>=3?t.guided.better:'')+
      turn(r.source==='demo'?'Учебный черновик':'Из чата',r.source==='demo'?t.independent[r.version].draft:r.source==='real'?r.reply:'')
}
function streams(data,t,entry=false){
  const d=dialogFor(data,t.id),r=data.rows[t.id]
  const titles={mine:'Мой запрос',answer:'Ответ ИИ'}
  const pane=side=>{
    const mine=side==='mine'
    const tries=d.attempts.map((v,j)=>turn('Уточнение '+(j+1),mine?v:feedbackFor(v,t))).join('')
    const checks=d.reviews.map((v,j)=>turn('Сверка '+(j+1),v[side])).join('')
    const active=activeTurns(t,r,mine)
    return '<section class="al-pane" id="al-'+side+'" tabindex="-1" aria-label="'+titles[side]+'"><h2>'+titles[side]+'</h2>'+
      '<div class="al-log" tabindex="0" aria-label="История · '+titles[side]+'">'+
      turn(mine?'Исходный пример':'Пример с ошибкой',mine?t.example.weak:t.example.bad)+
      '<div id="'+(mine?'hm-mine':'hm-feedback')+'">'+tries+checks+'</div><div id="al-live-'+side+'">'+active+'</div></div>'+
      (!entry?'':mine?'<label>Как бы вы уточнили запрос?<textarea id="hm-reply" data-ai="draft" rows="3" maxlength="500" placeholder="Напишите, что изменить и на что опираться…">'+e(d.draft)+'</textarea></label>'+main('try','Проверить уточнение','ArrowRight'):
        button('open',r?'Продолжить урок':'Разобрать пример','ArrowRight',t.id,'al-btn al-main hm-begin'))+'</section>'
  }
  return '<div class="al-pair" data-side="'+d.pane+'"><div class="al-switch" role="group" aria-label="Ленты практики">'+
    Object.keys(titles).map(side=>btn('al-pane',titles[side],'','al-btn',side,'aria-pressed="'+(d.pane===side)+'" aria-controls="al-'+side+'"')).join('')+
    '</div>'+pane('mine')+pane('answer')+'</div><small>В этом сценарии видны последние 20 уточнений и 12 сверок. Учебные ответы подготовлены заранее.</small>'
}
function catalog(data){
  const complete=tracks.filter(t=>data.rows[t.id]?.step===5).length
  const current=getTrack(data.focus)
  return `<div class="hm hm-practice"><h1>Практика с ИИ</h1>
   <div class="hm-line">${tracks.map(t=>subtle('focus',t.title,'MessagesSquare',t.id).replace('<button ',`<button aria-pressed="${t===current}" `)).join('')}</div>
   <small>Данные для сверки</small><p id="hm-fact">${e(current.example.source)}</p>
   ${streams(data,current,true)}</div>
   <details class="hm-more"><summary>Уроки и прогресс · пройдено ${complete} из ${tracks.length}</summary><div class="al-hero hm-compact">
    <div><div class="al-tag">${i('Sparkles',17)}Практика с ИИ</div>
    <h1>От запроса до<br>проверенного ответа</h1>
    <p>Потренируйтесь на знакомой задаче. Вы сами напишете запрос, разберёте ответ и проверите результат на другом примере.</p></div>
    <div class="al-progress"><svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="48" stroke="#304367" fill="none" stroke-width="7"/><circle cx="56" cy="56" r="48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" transform="rotate(-90 56 56)" stroke-dasharray="${complete*100.53} 302"/></svg>
    <strong>${complete}<span> / 3</span></strong><small>самопроверка</small></div></div>
    <div class="al-line"><h2>Выберите задачу</h2>${subtle('guide','Я впервые здесь','CircleHelp')}</div>
    <div class="al-courses">${tracks.map((t,idx)=>offers(t,data.rows[t.id],idx)).join('')}</div></details>
    <div class="al-explain">${i('ShieldCheck',21)}<p>Здесь только учебные данные. Можно пройти все шаги без подключения к ИИ. Для реальной практики перенесите запрос в разрешённый чат и вставьте ответ вручную. Тренажёр ничего не отправляет.</p></div>
    ${help('Продолжить обучение с наставником',`<p>Выберите тему. В разделе «Урок по своей задаче» проверьте тему и нажмите «Начать урок». Действия в другом сервисе выполняете вы.</p>${row(button('learn','Обезличивание примера','ShieldCheck','0'),button('learn','Помощник в проекте ChatGPT','BrainCircuit','1'),button('learn','Фоновые задачи','Clock3','2'))}`)}
    ${help('На чём основан разбор',`<p>Задания придуманы для практики. Принципы работы с запросами и проверки фактов можно сверить с открытыми материалами.</p>${row(outside(exampleSource,'Как формулировать запрос'),outside(factSource,'Почему ИИ ошибается'))}`)}`
}
const stepsList=(idx)=>`<ol class="al-steps" aria-label="Этапы урока">${steps.map((x,n)=>`<li class="${idx===n?'is-now':idx>n?'is-past':''}" ${idx===n?'aria-current="step"':''}><span>${idx>n?i('Check',14):n+1}</span>${e(x)}</li>`).join('')}</ol>`
function intro(t){
  const ex=t.example
  return `<p class="al-lead">${e(t.goal)}</p>
    <div class="al-brief"><div class="al-tag">${i('BookOpen',17)}Учебный пример</div><p>${e(ex.source)}</p></div>
    <div class="al-split">
    ${block('Где риск',`<p>«${e(ex.weak)}»</p>${note('Возможный ответ',ex.bad,'al-warn')}<p>${e(ex.why)}</p>`,'CircleAlert')}
    ${block('Как уточнить запрос',`<p>«${e(ex.ask)}»</p>${note('Пример результата',ex.good,'al-good')}${copy('example','Скопировать с данными')}`,'WandSparkles')}
    </div>
    <ol class="al-method">${t.method.map((x,j)=>`<li><b>0${j+1}</b>${e(x)}</li>`).join('')}</ol>
    ${row(main('start','Составить свой запрос'),subtle('skip','Сразу к самостоятельной задаче','Target',t.id))}`
}
function starter(choice=-1){
  const messages=[
    'Удаления имени мало. В письме могут остаться контакты, адрес или номер заказа. Возьмите вымышленную ситуацию.',
    'Верно. ИИ можно поручить черновик. Человек выбирает безопасные данные, проверяет факты и решает, можно ли использовать текст.',
    'Обещание и отправка требуют решения человека. Сначала сверьте ответ с источником и уточните недостающие данные.'
  ]
  return `<div class="al-lab al-pop"><p>ИИ-чат создаёт текст по инструкции. Такую инструкцию часто называют запросом или промптом. Даже уверенный ответ может содержать ошибку.</p>
    <h3>Как потренироваться на обращении покупателя?</h3>
    ${choices(['Переслать письмо клиента, убрав только имя','Придумать похожее обращение, попросить черновик и проверить его','Поручить ИИ самому пообещать срок и отправить ответ'],choice,'safety')}
    <div id="al-first" tabindex="-1" aria-live="polite">${choice>=0?note(choice===1?'Можно начинать':'Попробуйте ещё раз',messages[choice],choice===1?'al-good':'al-warn'):''}</div>
    ${choice===1?`<p>Начните с карточки товара. По желанию скопируйте запрос и выполните его в отдельном разрешённом чате. Можно пройти весь урок на готовых ответах.</p>${main('first','Открыть первый урок')}`:''}
    ${help('Как работать с настоящим ИИ',instruction)}${btn('close','К выбору задачи','','al-mini')}</div>`
}
const instruction=`<p>Откройте новый диалог в разрешённом сервисе. Вставьте скопированный запрос вместе с учебными данными, отправьте и прочтите ответ. Даже уверенные фразы проверяйте по источнику. Если факта нет, попросите убрать допущение или задать вопрос.</p><p>Не вставляйте настоящие сведения о людях, пароли, рабочие файлы и ссылки. В отдельном сервисе действуют его правила и тарифы.</p>`
function ask(t,r,solo){
  const g=solo?t.independent[r.version]:t.guided,field=solo?'solo':'ask'
  return `${brief(g)}
    ${block(solo?'Новая задача без шаблона':'Сформулируйте запрос',
      `${textField(r,field,'Что вы напишете ИИ?',solo?'Напишите запрос самостоятельно…':'Для кого нужен ответ? Что сделать? Какие ограничения учесть?')}
      <small>Текст источника добавится при копировании. Данные не нужно набирать повторно.</small>
      ${solo?'':row(subtle('template','Вставить шаблон','PenLine'),subtle('hint','Подсказка','Lightbulb'))}
      <div id="al-signal" hidden></div>
      ${solo?'':help('Как собрать запрос из трёх частей',`<ol>${t.method.map(x=>`<li>${e(x)}</li>`).join('')}</ol>`)}${errorBox}`,'PencilLine')}
      ${solo?help('Как работать с настоящим ИИ',instruction):''}
      ${row(main('advance',solo?'Перейти к ответу':'Разобрать учебный ответ'),copy(field),solo?'':button('inspect','Проверить структуру','ListChecks'))}
      <small>${solo?'Дальше можно вставить свой ответ из чата или выбрать заранее подготовленный текст.':'На следующем шаге будет готовый учебный пример с ошибкой. Он не зависит от вашего текста.'}</small>`
}
function choices(items,selected,action){
  return `<div class="al-options" id="al-${action}">${items.map((s,n)=>`<button type="button" class="al-option" data-act="al-${action}" data-value="${n}" aria-pressed="${n===selected}"><span>${n+1}</span>${e(s)}</button>`).join('')}</div>`
}
function review(t,r){
  const g=t.guided, ok=r.picked===g.wrong
  const hints=tips(r.ask,t)
  return `${brief(g)}
    ${help('Мой запрос и разбор структуры',`<p class="al-pre">${e(joinPrompt(r.ask,g))}</p>${note('Ориентиры по словам в запросе',hints.join(' ')||'Есть признаки задачи для читателя, формата и проверки. Ещё раз сверьте смысл сами.')}${copy('ask')}`)}
    ${block('Какая фраза требует правки?',`<p>Учебный ответ составлен заранее. Выберите спорную фразу и сверьте с источником.</p>
      ${choices(g.parts,r.picked,'picked')}
      <div id="al-feedback" aria-live="polite" tabindex="-1">${r.picked<0?'':ok?note('Верно',g.explain,'al-good'):note('Проверьте ещё раз',g.hint,'al-warn')}</div>
      ${ok?textField(r,'follow','Как вы попросите ИИ исправить ответ?','Какую фразу убрать или как изменить расчёт?',3):''}${errorBox}`,'ScanText')}
    ${ok?row(main('correct','Сравнить правки'),copy('follow','Скопировать уточнение')):row(subtle('hint','Получить подсказку','Lightbulb'))}`
}
function soloCheck(t,r){
  const g=t.independent[r.version],use=r.source
  return `${brief(g)}
    ${help('Ваш запрос с исходными данными',`<p class="al-pre">${e(joinPrompt(r.solo,g))}</p>${copy('solo')}`)}
    ${block('Что ответил ИИ?',`<div id="al-source" class="al-row">${['real','demo'].map((m,n)=>`<button type="button" class="al-btn" aria-pressed="${use===m}" data-act="al-source" data-value="${m}">${i(n?'BookOpenText':'MessageSquareText',18)}${n?'Взять учебный ответ':'Вставить из чата'}</button>`).join('')}</div>
    ${use==='demo'?note('Заранее подготовленный ответ',g.draft):use==='real'?`${copy('solo','Скопировать запрос с данными')}${help('Как получить ответ в чате',instruction)}${textField(r,'reply','Ответ из чата на учебный запрос','Вставьте только текст по вымышленной задаче…',4)}<small>Этот текст увидите вы. Для проверки используйте источник выше.</small>`:'<p>Выберите способ работы. Учебный ответ подготовлен заранее.</p>'}`,'MessagesSquare')}
    ${use?block('Сверьте с источником',`<p>Выберите основание для решения. Если черновик верен, его можно оставить.</p>${choices(g.choices,r.proof,'proof')}
    ${use==='real'?`<details ${r.retry?'open':''}><summary>Уточнить ответ в своём чате</summary><p>Если в ответе есть ошибка, назовите её, укажите нужный факт и попросите исправить текст. Скопируйте уточнение в тот же диалог и проверьте вторую версию. Впишите проверенный вариант в поле итога.</p>${textField(r,'retry','Что изменить и на каком основании?','Найдите конкретное расхождение…',3)}${copy('retry','Скопировать уточнение')}</details>`:''}
    ${textField(r,'final','Ваш итоговый текст','Напишите готовый результат для адресата…',3)}
    <small>Сверка ищет ключевые слова, значения и единицы в вашем итоге. Точность всего текста и смысл ответа из чата проверяете вы.</small>
    ${errorBox}`,'ClipboardCheck')+row(main('grade','Сверить результат','CheckCheck'),copy('solo')):errorBox}`
}
function result(t,r){
  const g=t.independent[r.version]
  return `<div class="al-done">${i('CircleCheck',30)}<div><h2>Самопроверка пройдена</h2><p>${r.source==='demo'?'С учебным ответом':'С ответом из вашего чата'} · попыток сверки ${r.attempts} · вариант ${r.version+1}</p></div></div>
    <div class="al-split">${block('Ваш результат',`<p class="al-pre">${e(r.final)}</p><small>${e(g.choices[r.proof])}</small>`,'PencilLine')}
    ${block('Пример для сравнения',`<p>${e(g.sample)}</p><small>${e(g.why)}</small>`,'BookOpenCheck')}</div>
    ${help('Запрос, черновик и итог для разбора с коллегой',`<p class="al-pre">${e(summary(t,r))}</p>${copy('report','Скопировать работу для коллеги')}`)}
    ${note('Как подтвердить навык','Покажите коллеге, откуда взялся каждый факт. Затем решите другой вариант без подсказок в разрешённом чате с ИИ. Оценку готового текста и самостоятельности даёт человек.')}
    ${row(main('repeat','Другой вариант','RotateCcw'),button('catalog','Все уроки','LayoutGrid'),subtle('edit','Доработать итог','PencilLine'))}
    <small>Автоматическая сверка ограничена отдельными признаками текста. Она не подтверждает квалификацию.</small>`
}

const topics=['Как обезличить пример для ИИ?','Как создать проект ChatGPT и задать инструкции помощнику?','Как настроить задачи по расписанию в ChatGPT?']
const prefix='happy-ai-practice-v1:'
const el=id=>document.getElementById('al-'+id)
export function installAcademy({s,storage,render,modal,copy:toClipboard,openLesson,notice}){
  let key='',data=initial(),saved=true
  const vault=()=>storage||window.sessionStorage
  function load(){
    const scope=prefix+JSON.stringify([s.account?.id||'local',s.thread.dept,s.thread.role])
    if(scope===key)return
    key=scope
    data=initial()
    saved=true
    if(s.prefs.history)try{data=restoreAcademy(vault().getItem(key))}catch{saved=false}
  }
  function status(){
    return !s.prefs.history?'История отключена. Черновики доступны до смены профиля или перезагрузки.':saved?'Прогресс и учебные тексты хранятся в этой вкладке для текущей роли.':'Не удалось сохранить черновик. До перезагрузки текст останется на экране.'
  }
  function save(){
    if(s.prefs.history){
      try{
        const safe=JSON.stringify(data,(k,v)=>typeof v==='string'&&caution(v)?'':v)
        vault().setItem(key,safe)
        saved=true
      }catch{saved=false}
    }
    const bar=el('save')
    if(bar&&bar.textContent!==status())bar.textContent=status()
  }
  function clear(){
    key=''
    data=initial()
    try{
      const store=window.sessionStorage
      for(let n=store.length-1;n>=0;n--){
        const id=store.key(n)
        if(id?.startsWith(storage?'happy-pilot:private:'+prefix:prefix))store.removeItem(id)
      }
    }catch{saved=false}
  }
  function page(){
    load()
    const t=getTrack(data.current),r=data.rows[data.current]
    const draw=()=>[()=>intro(t),()=>ask(t,r,false),()=>review(t,r),()=>ask(t,r,true),()=>soloCheck(t,r),()=>result(t,r)][r.step]()
    return `<div class="al-lab${t?' al-study':''}">
      ${t?`<div class="al-line">${subtle('catalog','Все уроки','ArrowLeft')}<small>${r.step+1} / 6 · ${steps[r.step]}</small></div>
        <h1>${e(t.title)}</h1>${stepsList(r.step)}
        ${streams(data,t)}
        ${r.step===3&&!r.quick?help('Разбор предыдущего задания',compare(t,r)):''}
        ${r.step===0||r.step===5?draw():`<div class="hm-grid hm-practice"><section class="hm-card"><small>Учебный ИИ · условия</small>${brief(r.step<3?t.guided:t.independent[r.version])}${r.step===2?`<p>${e(t.guided.parts.join(' '))}</p>`:''}</section><section class="hm-card"><small>Вы · ${e(steps[r.step])}</small>${draw().replace(brief(r.step<3?t.guided:t.independent[r.version]),'')}</section></div>`}
        ${r.step>0&&r.step<5?row(subtle('back',r.quick&&r.step===3?'К разбору с подсказками':'Назад','ChevronLeft')):''}`:catalog(data)}
      <div class="al-line al-foot"><small id="al-save">${e(status())}</small>${subtle('erase','Очистить практику','Trash2')}</div>
    </div>`
  }
  function compare(t,r){
    return `<div class="al-compare">${note('Ваше уточнение',r.follow)}${note('Один из вариантов',t.guided.fix)}
    ${note('Исправленный учебный ответ',t.guided.better,'al-good')}</div>`
  }
  function issue(id,text){
    const box=el('error')
    if(!box)return notice(text)
    box.textContent=text
    box.hidden=false
    const focus=el(id)
    if(focus?.matches('textarea'))focus.setAttribute('aria-describedby','al-error')
    box.focus({preventScroll:true})
    box.scrollIntoView({block:'nearest'})
  }
  function input(field){
    if(s.page!=='ai')return
    if(field.id==='hm-reply'){
      dialogFor(data,data.focus).draft=field.value.slice(0,500)
      field.setCustomValidity('')
      return save()
    }
    if(!data.current)return
    const name=field.dataset.ai
    if(!Object.hasOwn(sizes,name))return
    const value=field.value.slice(0,sizes[name])
    data.rows[data.current][name]=value
    const side=name==='reply'?'answer':'mine'
    const live=el('live-'+side)
    if(live){
      live.innerHTML=activeTurns(getTrack(data.current),data.rows[data.current],side==='mine')
      live.parentElement.scrollTop=live.parentElement.scrollHeight
    }
    if(el('signal'))el('signal').hidden=true
    const unsafe=caution(value),err=el('error')
    if(err){
      err.hidden=!unsafe
      err.textContent=unsafe?unsafe+' Такие данные не сохраняются.':''
    }
    save()
  }
  function draw(focus='',preserve=false){
    const y=document.getElementById('content').scrollTop
    save()
    render()
    const area=document.getElementById('content')
    area.scrollTop=preserve?y:0
    const target=focus?el(focus):area
    const item=target?.querySelector('[aria-pressed=true]')||target
    item?.focus({preventScroll:true})
    if(focus)item?.scrollIntoView({block:'nearest'})
  }
  function action(act,value){
    if(s.page!=='ai')return
    load()
    const showPane=side=>{
      const id=data.current||data.focus
      dialogFor(data,id).pane=side
      draw(side,true)
      for(const node of document.querySelectorAll('.al-log'))node.scrollTop=node.scrollHeight
    }
    if(act==='al-pane'&&['mine','answer'].includes(value))return showPane(value)
    if(act==='al-try'){
      const input=document.querySelector('#hm-reply')
      if(!input)return
      const t=getTrack(document.querySelector('.hm-begin').dataset.value),text=input.value.trim()
      const issue=questionIssue(text,true)
      input.setCustomValidity(issue)
      if(issue){input.reportValidity();input.oninput=()=>input.setCustomValidity('');return}
      const d=dialogFor(data,t.id)
      d.attempts=[...d.attempts.slice(-19),text]
      d.draft=text
      return showPane('answer')
    }
    if(act==='al-focus'){
      const t=getTrack(value)
      if(!t)return
      data.focus=value
      return draw('',true)
    }
    const t=getTrack(data.current),r=data.rows[data.current]
    const dialog=document.querySelector('#dialog')
    const kind=act.slice(3)
    const goto=step=>{r.step=step;draw()}
    if(kind==='guide')return modal('Первый запрос к ИИ',starter())
    if(kind==='safety'&&/^[012]$/u.test(value)){
      modal('Первый запрос к ИИ',starter(Number(value)))
      el('first').focus()
      return
    }
    if(kind==='first'){dialog.close();return action('al-open','card')}
    if(kind==='learn'&&topics[value])return openLesson(topics[value])
    if(kind==='catalog'){data.current='';return draw()}
    if(kind==='erase'){
      if(!window.confirm('Очистить все уроки раздела «Практика с ИИ» для текущей роли в этой вкладке?'))return
      data=initial()
      return draw()
    }
    if(['open','skip','reset'].includes(kind)){
      if(!getTrack(value))return
      if(kind==='reset'){
        if(!window.confirm('Убрать предыдущую попытку и начать этот урок сначала?'))return
        delete data.rows[value]
        delete data.dialogs[value]
      }
      data.current=value
      data.focus=value
      const selected=data.rows[value]??=empty()
      if(kind==='skip'&&selected.step===0){selected.quick=true;selected.step=3}
      return draw()
    }
    if(!r||!t)return
    const g=t.guided,task=t.independent[r.version]
    if(kind==='start'&&r.step===0){r.quick=false;return goto(1)}
    if(kind==='back'&&r.step>0&&r.step<5){
      if(r.step===3&&r.quick){r.quick=false;return goto(0)}
      return goto(r.step-1)
    }
    if(kind==='edit'&&r.step===5)return goto(4)
    if(kind==='repeat'&&r.step===5){
      if(!window.confirm('Открыть другой вариант? Текущая попытка будет заменена. При необходимости скопируйте разбор.'))return
      data.rows[t.id]={...empty(),version:1-r.version,quick:true,step:3}
      return draw()
    }
    if(kind==='copy'){
      if(value==='example')return toClipboard(joinPrompt(t.example.ask,t.example))
      if(value==='report'&&r.step===5&&!selfCheck(t,r))return toClipboard(summary(t,r))
      if(!['ask','follow','solo','retry'].includes(value))return
      const correction=['follow','retry'].includes(value)
      const problem=questionIssue(r[value],correction)
      if(problem)return issue(value,problem)
      return toClipboard(correction?r[value].trim():joinPrompt(r[value],value==='ask'?g:task))
    }
    if(kind==='template'&&r.step===1){
      if(r.ask.trim()&&!window.confirm('Заменить написанный запрос шаблоном?'))return
      r.ask=g.template
      r.helped=true
      return draw('ask',true)
    }
    if(kind==='hint'){
      r.helped=true
      save()
      return modal('Небольшая подсказка',`<div class="al-lab al-pop"><p>${e(g.hint)}</p>${btn('close','Попробовать ещё раз','PencilLine','al-btn')}</div>`)
    }
    if(kind==='inspect'&&r.step===1){
      const error=questionIssue(r.ask)
      if(error)return issue('ask',error)
      const hints=tips(r.ask,t),signal=el('signal')
      signal.innerHTML=note('Проверка по словам',hints.join(' ')||'Замечены признаки адресата, формата и проверки. Сверьте смысл запроса с задачей самостоятельно.','al-good')
      signal.hidden=false
      return signal.scrollIntoView({block:'nearest'})
    }
    if(kind==='advance'&&[1,3].includes(r.step)){
      const name=r.step===1?'ask':'solo',problem=questionIssue(r[name])
      if(problem)return issue(name,problem)
      if(r.step===3&&r.source&&r.bound!==undefined&&r.solo!==r.bound){
        if(!window.confirm('Запрос изменён. Очистить связанный черновик и итог, чтобы проверить новый ответ?'))return
        Object.assign(r,{source:'',reply:'',retry:'',proof:-1,final:''})
      }
      if(r.step===3)r.bound=r.solo
      return goto(r.step+1)
    }
    if(kind==='picked'&&r.step===2&&/^[012]$/u.test(value)){
      r.picked=Number(value)
      return draw('feedback',true)
    }
    if(kind==='correct'&&r.step===2&&r.picked===g.wrong){
      const problem=correctionIssue(r.follow,t)
      if(problem)return issue('follow',problem)
      return modal('Сравните правки',`<div class="al-lab al-pop">${compare(t,r)}
        <p>Проверьте, устранена ли причина ошибки. Следующее задание вы выполните с новыми данными.</p>
        ${row(main('solo','К новой задаче'),btn('close','Изменить уточнение','','al-mini'))}</div>`)
    }
    if(kind==='solo'&&r.step===2&&r.picked===g.wrong&&!correctionIssue(r.follow,t)){
      dialog.close()
      return goto(3)
    }
    if(kind==='source'&&r.step===4&&['real','demo'].includes(value)&&r.source!==value){
      if(r.source&&(r.final||r.proof!==-1||r.retry)&&!window.confirm('Источник ответа изменится. Очистить итог и выбранное основание?'))return
      r.source=value
      r.retry=''
      r.final=''
      r.proof=-1
      return draw(value==='real'?'reply':'source',true)
    }
    if(kind==='proof'&&r.step===4&&/^[012]$/u.test(value)){
      r.proof=Number(value)
      return draw('proof',true)
    }
    if(kind==='grade'&&r.step===4){
      const problem=selfCheck(t,r)
      if(r.final.trim()&&(!problem||['proof','final'].includes(problem[0])))recordReview(data,t,r,problem)
      if(r.proof>=0&&r.final.trim()&&(!problem||['proof','final'].includes(problem[0])))r.attempts=Math.min(999,r.attempts+1)
      if(problem){
        if(r.final.trim()&&['proof','final'].includes(problem[0]))draw('',true)
        if(problem[0]==='retry'&&el('retry'))el('retry').closest('details').open=true
        save()
        return issue(...problem)
      }
      return goto(5)
    }
  }
  function overview(){
    load()
    return tracks.flatMap(t=>{
      const row=data.rows[t.id]
      return row?.step>0?[{id:'practice-'+t.id,title:t.title,goal:t.goal,completed:row.step===5}]:[]
    })
  }
  return {page,input,action,clear,overview}
}
