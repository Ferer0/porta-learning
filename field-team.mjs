import { e } from './views.mjs'
import { newThread } from './pocket.mjs'
import { learnFocus } from './learn-data.mjs'
import { pairs } from './field-cases.mjs'
import { checkTask,snapshot,receiveTask,filePacket,readPacket,invitation,transition,rubrics } from './exchange.mjs'
import { b,row,ok,check,radio,select,area,block,info,date,title } from './field-ui.mjs'

const kinds={task:'ТЗ',pair:'Парная тренировка',observe:'Наблюдение'}
const phases={offered:'Ждёт принятия',active:'В работе',discuss:'Обсуждение',finished:'Завершено',declined:'Отклонено',revoked:'Отозвано'}
const caution='Используйте только вымышленные данные. Уберите контакты, ключи, внутренние ссылки и реальные документы. Автопроверка может пропустить личные сведения.'
const disclosure='Вы видите ровно те данные, которые получит коллега. История чата, вложения и личные оценки останутся у вас.'
const named=(caption,value)=>value?`<div><strong>${e(caption)}</strong><p class="fd-text">${e(value)}</p></div>`:''
const progress=t=>`<div class="fd-bar"><progress value="${t.done.length}" max="${t.steps.length}"></progress><b>${t.done.length} из ${t.steps.length}</b></div>`
export function taskView(t){
  return progress(t)+named('Рабочая редакция',t.body)+
    '<ol>'+t.steps.map((v,i)=>'<li>'+(t.done.includes(i)?'✓ Готово · ':i===t.step?'→ Продолжить · ':'')+e(v)+'</li>').join('')+'</ol>'+
    named('Проверка',t.check)+named('Что сделано и с чем сверено',t.outcome)+named('Что мешает',t.blocker)+named('Следующее действие',t.next)+named('Срок',t.deadline)+
    (t.questions.length?'<strong>Открытые вопросы</strong><ul>'+t.questions.map(q=>'<li>'+(q.blocking?'До начала · ':'')+e(q.ask)+'</li>').join('')+'</ul>':'')
}
function lessonPair(t){
  return {title:t.skill,facts:t.exercise,
    a:['Исполнитель','Как вы выполните задание?',['Готов выполнить','Нужна сверка','Не хватает данных']],
    b:['Проверяющий','Достаточно ли условий для приёмки?',['Да, условия ясны','Нужно проверить ограничение','Нужно запросить сведения']],
    key:'Сверьте оба ответа с критерием. '+t.criterion+' Автоматической оценки здесь нет.'}
}
function pairReview(p,r){
  return ['a','b'].map(seat=>{
    const [role,,options,answer]=p[seat],pick=r[seat]
    return block(role,named(answer===undefined?'Выбор':pick.choice===answer?'Верно':'Сверьте с условием',options[pick.choice])+named('Обоснование',pick.reason)+
      (answer!==undefined&&pick.choice!==answer?named('Подходящий вариант',options[answer]):'')+named('Вывод',r[seat==='a'?'noteA':'noteB']))
  }).join('')+info(p.key)
}
export function installTeam({s,modal,notice,openThread,remember,render,post,close,action}){
  let rows=[],users=[],packet=null,prepared=null,local=null,other=false,scenario='parcel',loaded=false,offline=false,serial=0
  const me=s.account?.id
  const directory=()=>users.filter(x=>x.id!==me)
  const canObserve=()=>directory().filter(p=>p.observer)
  let denied=false, accessEpoch=0
  const accessNotice='Нет доступа к передаче. Проверьте профиль и срок доступа.'
  function discardCard(){
    const dialog=document.getElementById('dialog')
    if(!dialog?.querySelector('[data-exchange-id],#field-confirm,#field-transfer,#field-invite,#field-observe'))return
    close()
    dialog.replaceChildren()
  }
  function clearAccess(){
    accessEpoch++;serial++
    rows=[];users=[];prepared=null
    denied=true;loaded=false;offline=false
    discardCard()
    if(s.page==='shift')render()
    notice(accessNotice)
  }
  async function call(op,data={}){
    const epoch=accessEpoch
    try{
      const answer=await post('field',{dept:s.thread.dept,op,...data})
      if(epoch!==accessEpoch)throw Object.assign(Error(accessNotice),{status:403})
      return answer
    }catch(error){
      if(epoch===accessEpoch&&error.status===403)clearAccess()
      throw error
    }
  }
  const get=id=>local?.id===id?local:rows.find(r=>r.id===id)
  const seatId=r=>r===local?(other?'guest':'host'):me
  const picker=(list,value)=>select('to','Кому передать',[['','Выберите сотрудника'],...list.map(u=>[u.id,u.id+(u.observer?' · эксперт':'')])],value)
  const current=ref=>[s.thread,...s.state.threads].find(t=>t.dept===s.thread.dept&&t.role===s.thread.role&&t.messages.some(m=>m.handoff?.ref===ref&&m.revision))
  function openCopy(t,ref,version=0,fresh=false,finished=false){
    const found=!fresh&&current(ref)
    if(found){
      const m=found.messages.find(m=>m.handoff?.ref===ref)
      const stale=version&&m.handoff.version!==version
      openThread(found)
      if(stale)notice('Открыта ваша отдельная копия. Сверьте её с последней версией во входящих.')
      return
    }
    const thread=newThread(s.thread),m=receiveTask(t,ref)
    m.handoff.version=version
    m.handoff.finished=finished
    thread.messages.push({role:'user',text:'Продолжить принятое ТЗ',brief:true,privateSource:true},m)
    thread.coach=m.revision.uid
    openThread(thread)
    remember()
    render()
    if(!s.prefs.history)notice('История выключена. Сохраните прогресс перед выходом из диалога.')
  }
  async function load(){
    if(!me)return
    const id=++serial
    try{
      const data=await call('list')
      if(id!==serial)return false
      rows=data.rows;users=data.users;loaded=true;offline=false;denied=false
      const shown=document.querySelector('[data-exchange-id]')?.dataset.exchangeId
      if(shown&&!rows.some(r=>r.id===shown&&r.payload)){
        discardCard()
        if(s.page==='shift')render()
        notice('Карточка больше недоступна. Список обновлён.')
        return false
      }
      return true
    }catch(error){
      if(id===serial){
        offline=true;denied=false;loaded=false;users=[];rows=[]
        discardCard()
        if(s.page==='shift')render()
        notice('Сервер недоступен. Повторите обновление списка.')
      }
      return false
    }
  }
  function put(r){
    serial++
    rows=[r,...rows.filter(x=>x.id!==r.id)]
  }
  const offered=r=>r.stage==='offered'&&r.to===me
  function item(r){
    const incoming=r.to===me
    const subject=r.kind==='pair'?pairs[r.payload?.scenario]?.title||r.payload?.skill:r.payload?.skill||r.payload?.body?.slice(0,65)
    const ready=r.stage==='active'&&r.kind==='pair'&&r[incoming?'b':'a']
    return `<article class="fd-line"><div><small>${e(kinds[r.kind])} · ${incoming?'От':'Кому'} ${e(incoming?r.from:r.to)} · ${date(r.time)}</small>
      <b>${e(subject||phases[r.stage])}</b><span>${!subject?'':ready?'Ждём ответ коллеги':phases[r.stage]}${r.kind==='task'&&r.payload?' · '+r.payload.done.length+' из '+r.payload.steps.length:''}</span></div>
      ${b('item','Открыть',r.id,offered(r)?'primary':'button')}</article>`
  }
  function panel(){
    const active=rows.filter(r=>['offered','active','discuss'].includes(r.stage))
    const ended=rows.filter(r=>!active.includes(r))
    const pairsView=Object.entries(pairs).map(([id,p])=>block(p.title,'<p>'+e(p.link)+'</p>'+b('pair','Выбрать роли',id,'button','Users'))).join('')
    return title('Передача ТЗ и работа в паре',me?'Вы вошли как '+me+'. Доступны сотрудники вашего отдела. Обновите список после ответа коллеги.':'Здесь можно пройти одну задачу вдвоём на общем экране или передать учебное ТЗ файлом.')+
      block('Продолжить в одном документе','<p>Для общей работы с передачей роли, историей и уроками на всю группу откройте пространство.</p><button class="primary" type="button" data-act="rm-home">Рабочие пространства</button>','Layers')+
      (me?block('Мои обмены · '+active.length,row(b('refresh','Обновить','','button','RefreshCw'),b('observe','Попросить наблюдение'))+
        (denied?info(accessNotice):offline?info('Сервер недоступен. Проверьте соединение и обновите список.'):!loaded?info('Получаем список…'):'')+
        (!loaded?'':active.map(item).join('')||'<p>Новых приглашений и незаконченных передач пока нет.</p>')+
        (ended.length?'<details><summary>История · '+ended.length+'</summary>'+ended.map(item).join('')+'</details>':'')+
        '<small>Список за 30 дней с последнего действия. Открыть передачу могут её участники.</small>','Users'):'')+
      block('Передать работу по шагам','<p>Откройте ТЗ, отметьте готовые шаги и нажмите «Передать ТЗ». Коллега увидит прогресс, вопросы и следующий шаг. Ваша копия сохранится отдельно.</p>'+
        row(b('brief','Открыть ТЗ','','primary','FileText'),b('sample','Попробовать на примере'),b('import','Принять файл','','button','Share2')),'ClipboardCheck')+
      title('Тренировка вдвоём','Сначала каждый выбирает решение и объясняет его. Затем сравните ответы и договоритесь о передаче между ролями. Все ситуации вымышлены.')+
      (local?row(b('item','Продолжить на одном экране',local.id,'primary'),b('endlocal','Закончить без сохранения','','plain')):'')+
      row(b('study','Своя учебная задача','','button','BookOpen'))+'<div class="fd-grid">'+pairsView+'</div>'+(!me?info('В командном запуске можно пригласить напарника по коду сотрудника и попросить эксперта оценить работу. Файлы не проверяют личность отправителя.'):'')
  }
  function choose(id,swap=false){
    if(!Object.hasOwn(pairs,id))return
    scenario=id
    const p=pairs[id]
    modal(p.title,'<div class="fd">'+info(p.facts)+
      named('Первый участник',p[swap?'b':'a'][0])+named('Второй участник',p[swap?'a':'b'][0])+
      row(b('local','На одном экране',swap?'b':'a','primary','Users'),b('swap','Поменять роли',swap?'':'b'))+
      '<p>На одном экране передавайте устройство по очереди. Закройте личные вкладки. Ответы пары временно хранятся в этой вкладке.</p>'+
      (me?(directory().length?`<form id="field-invite">${picker(directory())}${info('Отправляется только приглашение на этот сценарий. Вы будете играть роль «'+p[swap?'b':'a'][0]+'». Обоснования и выводы увидит ваш партнёр.')}${check('agree','Согласен пригласить коллегу',true)}
      <input type="hidden" name="swap" value="${swap?'yes':'no'}">${ok('Отправить приглашение','Users')}</form>`:info('Другие участники пока недоступны.')):'')+'</div>')
  }
  function showItem(r){
    if(!r)return notice('Обновите список передач.')
    const {id,kind,stage,payload:t}=r,from=seatId(r)===r.from,shared=r===local
    const move=(act,label,style='button')=>b('move',label,id+'|'+act,style)
    let html=info((shared?'Общий экран':from?'Получатель · '+r.to:'Отправитель · '+r.from)+' · '+phases[stage])
    if(t&&kind==='task'){
      html+=taskView(t)
      if(!from&&['active','finished'].includes(stage)){
        html+=row(b('take',current(id)?'Открыть мою копию':'Продолжить ТЗ',id,'primary'))
        const saved=current(id)?.messages.find(m=>m.handoff?.ref===id)
        if(saved&&saved.handoff.version!==r.version)html+=row(b('latest','Забрать свежую версию отдельно',id))
        if(stage==='active')html+=info('Сохраняйте прогресс из карточки ТЗ, чтобы его увидел отправитель. Прежде чем выйти из сеанса, проверьте отправленные отметки.')
      }
    }
    if(t&&kind==='observe'){
      html+=named('Навык',t.skill)+named('Что показать эксперту',t.example)
      if(stage==='active'&&!from)html+=`<form id="field-assess" data-id="${id}"><p>Наблюдайте за самостоятельной попыткой. Отметьте только то, что увидели.</p>
        ${rubrics.map((v,i)=>check('observed'+i,v)).join('')}${area('note','Что получилось и что проверить ещё',460,'',true,3,5)}
        ${check('agree','Наблюдал лично. Согласен показать автору отметки и комментарий.',true)}${ok('Передать оценку')}</form>`
      if(r.assessment)html+=block(r.assessment.marks.every(Boolean)?'Эксперт подтвердил все действия':'Есть что доработать',
        rubrics.map((v,i)=>'<p>'+(r.assessment.marks[i]?'✓ ':'Не подтверждено · ')+e(v)+'</p>').join('')+named('Комментарий эксперта',r.assessment.note))
    }
    if(t&&kind==='pair'){
      const p=t.scenario==='lesson'?lessonPair(t):pairs[t.scenario],seat=from?'a':'b',role=p[t.swap?(from?'b':'a'):seat]
      html+=named(p.title,p.facts)+info((shared?'Сейчас отвечает · ':'Ваша роль · ')+role[0])
      if(t.scenario==='lesson')html+=named('Как проверить',t.criterion)
      if(stage==='active'){
        if(!r[seat])html+=`<form id="field-pick" data-id="${id}"><b>${e(role[1])}</b>${radio('choice',role[2].map((v,i)=>[i,v]))}
          ${area('reason',t.scenario==='lesson'?'Предложите решение и назовите конкретную проверку.':'Почему? Назовите факт из условия.',460,'',true,2,5)}<small>Только учебные детали. После второго ответа объяснение увидит напарник.</small>${ok('Зафиксировать выбор')}</form>`
        else html+=info('Ваш ответ записан. Когда напарник ответит, обновите карточку.')
      }
      if(stage==='discuss'||stage==='finished'){
        html+=pairReview(t.swap?{...p,a:p.b,b:p.a}:p,r)
        if(stage==='discuss')html+=r[from?'noteA':'noteB']?info('Ждём вывод коллеги.'):`<form id="field-conclude" data-id="${id}">${area('note','Объясните напарнику, какой факт передадите и что он проверит дальше',460,'',true,3,5)}${ok('Поделиться выводом')}</form>`
        else html+=row(b('again','Сыграть в другой роли',id))
      }
    }
    if(stage==='offered')html+=from?row(move('revoke','Отозвать приглашение')):row(move('accept',kind==='task'?'Принять и продолжить':'Принять','primary'),move('decline','Отклонить'))
    if(!shared&&['offered','active','discuss'].includes(stage))html+=row(b('reload','Обновить карточку',id,'plain','RefreshCw'))
    if(shared&&stage!=='finished')html+=row(b('switch','Передать экран',id,'plain'))
    modal(kinds[kind],`<div class="fd"${shared?'':` data-exchange-id="${e(id)}"`}>`+html+'</div>')
  }
  function editTask(n,sendBack=false,old){
    const message=s.thread.messages[n]
    if(!message?.revision)return
    const t=old?.payload||snapshot(message)
    const source=sendBack&&get(message.handoff?.ref)
    if(sendBack&&(!source||source.stage!=='active'||source.to!==me||source.version!==message.handoff.version))
      return notice('Нет актуальной активной передачи. Сверьте версии в разделе «Передача ТЗ и работа в паре».')
    prepared={n,sendBack,original:message,source}
    const targets=sendBack?[['return','Показать прогресс · '+source.from],['finish','Сообщить о завершении · '+source.from]]:
      [['#file','Скачать файл для коллеги'],...directory().map(u=>[u.id,'Отправить · '+u.id])]
    modal(sendBack?'Результат для отправителя':'Передать ТЗ',`<form id="field-transfer" class="fd">
      ${info(caution)}${select('to','Способ передачи',targets,old?.to)}
      ${area('body','Текст ТЗ с принятыми дополнениями',10000,t.body,true,5,3)}
      ${area('outcome','Что сделано и с чем сверено',1500,t.outcome,false)}
      ${area('blocker','Что осталось уточнить',500,t.blocker,false)}
      ${select('step','С какого шага продолжить',t.steps.map((v,i)=>[i,(i+1)+'. '+v.slice(0,70)]),t.step)}
      ${area('next','Следующее действие',700,t.next)}${area('deadline','Срок или время возврата',100,t.deadline,false,1)}
      <details><summary>Проверить шаги, отметки и вопросы</summary>
      ${t.steps.map((v,i)=>area('step'+i,'Шаг '+(i+1),700,v)+check('done'+i,'Уже сделано',false,t.done.includes(i))).join('')}
      ${area('criterion','Критерий проверки',750,t.check)}
      ${t.questions.map((q,i)=>area('q'+i,q.blocking?'Уточнить до начала':'Открытый вопрос',260,q.ask)).join('')}</details>
      <small>Редактируется отдельная копия. Проверьте все поля на следующем экране.</small>${ok('Посмотреть перед передачей','ArrowRight')}</form>`)
  }
  function preview(d){
    if(!prepared||s.thread.messages[prepared.n]!==prepared.original)return
    const base=snapshot(prepared.original)
    const payload=checkTask({body:d.body,outcome:d.outcome,blocker:d.blocker,next:d.next,deadline:d.deadline,step:Number(d.step),check:d.criterion,
      steps:base.steps.map((_,i)=>d['step'+i]),done:base.steps.flatMap((_,i)=>d['done'+i]?[i]:[]),
      questions:base.questions.map((q,i)=>({...q,ask:d['q'+i]}))})
    if(prepared.sendBack&&d.to==='finish'&&(payload.done.length!==payload.steps.length||payload.questions.some(q=>q.blocking)))
      return notice('До завершения закройте обязательные вопросы в ТЗ и отметьте готовые шаги. Можно передать промежуточный прогресс.')
    prepared={...prepared,to:d.to,payload,kind:'task'}
    const file=d.to==='#file',to=prepared.source?.from||d.to
    modal('Проверьте передачу',`<form id="field-confirm" class="fd">${info(file?'Файл без шифрования. Его прочитает любой, у кого есть копия. Отозвать файл нельзя.':'Получатель · '+to+'. Доступ к передаче в сервисе в течение 30 дней с последнего действия.')}
      ${taskView(payload)}<small>${disclosure}</small>${check('agree','Проверил текст, шаги и получателя. Разрешаю передать эту копию.',true)}
      ${row(b('edit','Исправить'),ok(file?'Скачать ТЗ':prepared.sendBack&&d.to==='finish'?'Завершить и отправить':'Передать коллеге','Share2'))}</form>`)
  }
  function observe(skill=''){
    if(!me)return modal('Наблюдение эксперта','<div class="fd">'+info('Попросите наставника проследить за новой попыткой. Для оценки в сервисе нужен командный вход с ролью эксперта.')+rubrics.map(v=>'<p>• '+e(v)+'</p>').join('')+'</div>')
    if(!canObserve().length)return notice('В этом отделе нет доступного эксперта. Обновите список.')
    modal('Попросить наблюдение',`<form id="field-observe" class="fd">${info(caution)}${picker(canObserve())}
      ${area('skill','Какой навык показать',140,skill,true,1,3)}${area('example','Какую учебную задачу вы решите при эксперте',500,'',true,3,3)}
      <p>Договоритесь о показе лично. Трансляция экрана не включается.</p>${ok('Проверить запрос')}</form>`)
  }
  function study(values){
    const cur=s.learn.current()?.active
    const usable=s.page==='learn'&&cur?.origin==='local'&&!cur.lesson.private
    const focus=usable?learnFocus(cur.lesson,cur.step):{}
    const v=values||{skill:focus.title,exercise:focus.action,criterion:focus.check}
    modal('Разобрать шаг вдвоём',`<form id="field-study" class="fd">${info(caution)}
      ${usable||values||!cur||s.page!=='learn'?'':info('Для закрытого или личного материала придумайте самостоятельный учебный пример.')}
      ${area('skill','Навык',160,v.skill,true,1,3)}${area('exercise','Общее учебное задание',800,v.exercise,true,4,3)}
      ${area('criterion','Как проверить результат',710,v.criterion,true,3,3)}
      ${select('seat','Ваша роль',[['a','Исполнитель'],['b','Проверяющий']],v.swap?'b':'a')}
      ${select('to','Участники',[['#screen','Вдвоём на одном экране'],...directory().map(u=>[u.id,u.id])])}
      ${ok('Посмотреть перед началом')}</form>`)
  }
  function beginLocal(payload){
    if(local?.stage&&local.stage!=='finished'&&!window.confirm('Заменить текущую парную тренировку?'))return
    local={id:crypto.randomUUID(),stage:'active',from:'host',to:'guest',kind:'pair',version:1,payload}
    other=false;render();return showItem(local)
  }
  function passScreen(){
    other=!other
    modal('Передайте устройство','<div class="fd">'+info('Передайте экран '+(other?'второму':'первому')+' участнику. Не подсказывайте решение.')+b('item','Я готов',local.id,'primary')+'</div>')
  }
  async function move(r,act,input=null){
    if(!r)return notice('Сначала обновите список.')
    if(r===local){
      local=transition(r,seatId(r),act,input)
      if(local.stage==='finished'){render();return showItem(local)}
      return passScreen()
    }
    const update=version=>call('move',{id:r.id,version,action:act,input})
    let next
    try{next=await update(r.version)}
    catch(error){
      // Напарник мог зафиксировать свой ответ, пока мы печатали свой.
      if(error.status!==409||r.kind!=='pair'||!['choose','conclude'].includes(act))throw error
      if(!await load())return
      const current=get(r.id),self=r.from===me
      const slot=act==='choose'?(self?'a':'b'):(self?'noteA':'noteB')
      if(!current||current.stage!==r.stage||current.version!==r.version+1||current[slot])throw error
      next=await update(current.version)
    }
    put(next)
    if(s.page==='shift')render()
    if(next.kind==='task'&&act==='accept')return openCopy(next.payload,next.id,next.version)
    showItem(next)
    return next
  }
  async function create(kind,to,payload){
    const r=await call('create',{kind,to,payload:invitation(kind,payload)})
    put(r)
    if(s.page==='shift')render()
    showItem(r)
  }
  function download(data){
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
    if(blob.size>65536)throw Error('Копия больше 64 КБ. Сократите текст и повторите выгрузку.')
    const url=URL.createObjectURL(blob),link=document.createElement('a')
    link.href=url;link.download='Happy-Task-'+data.ref.slice(0,8)+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),20000)
  }
  async function act(key,id){
    switch(key){
      case 'refresh':await load();render();return
      case 'item':return showItem(get(id))
      case 'brief':return action('brief','')
      case 'sample':{
        const t={body:'Учебная поставка. Сверьте по размерам 12 пар M и 7 пар L. Передайте результат старшему смены.',
          steps:['Сверить накладную и единицы измерения','Пересчитать размеры отдельно','Записать расхождение и передать на сверку'],
          step:1,done:[0],check:'В записи есть план, факт и разница для каждого размера.',outcome:'Накладная проверена, единица измерения — пара.',
          blocker:'Пересчитать две позиции',next:'Сравнить факт 11 пар M и 8 пар L с накладной.',deadline:'До конца учебной смены',questions:[]}
        return openCopy(t,crypto.randomUUID())
      }
      case 'pass':case 'back':{
        const t=s.thread
        if(me&&!await load())return
        if(s.thread===t)return editTask(id,key==='back')
        return
      }
      case 'study':if(me&&!await load())return;return study()
      case 'edit':if(prepared?.kind==='pair')return study(prepared.payload);if(prepared?.kind==='task')return editTask(prepared.n,prepared.sendBack,prepared);return observe(prepared?.payload?.skill)
      case 'import':return modal('Принять ТЗ из файла','<form id="field-read" class="fd">'+info('Только учебный JSON из Happy Mentor до 64 КБ. Сверьте отдел и автора по другому каналу. Файл откроется для просмотра до принятия.')+
        '<label>Файл задания<input type="file" accept=".json,application/json" name="packet" required></label>'+ok('Проверить файл')+'</form>')
      case 'accept-file':if(packet){const t=packet;packet=null;return openCopy(t.task,t.ref)}return
      case 'observe':if(me&&!await load())return;return observe(id||'')
      case 'pair':if(me&&!await load())return;return choose(id)
      case 'swap':return choose(scenario,!!id)
      case 'again':{
        const r=get(id)
        if(!r)return
        const swap=r.from===seatId(r)?!r.payload.swap:r.payload.swap
        if(r===local)local=null
        render()
        return r.payload.scenario==='lesson'?study({...r.payload,swap}):choose(r.payload.scenario,swap)
      }
      case 'local':return beginLocal({scenario,swap:id==='b'})
      case 'endlocal':local=null;return render()
      case 'switch':return passScreen()
      case 'reload':{
        if(!await load())return
        if(s.page==='shift')render()
        if(document.querySelector('[data-exchange-id]')?.dataset.exchangeId===id)return showItem(get(id))
        return
      }
      case 'move':{
        const [ref,verb]=id.split('|')
        return move(get(ref),verb)
      }
      case 'latest':case 'take':{
        const r=get(id)
        if(r?.to===me&&r.payload)return openCopy(r.payload,id,r.version,key==='latest',r.stage==='finished')
      }
    }
  }
  async function submit(form,d){
    const r=get(form.dataset.id)
    switch(form.id){
      case 'field-study':{
        const payload=invitation('pair',{scenario:'lesson',swap:d.seat==='b',skill:d.skill,exercise:d.exercise,criterion:d.criterion})
        prepared={kind:'pair',payload,to:d.to}
        const shared=d.to==='#screen'
        return modal(shared?'Тренировка на одном экране':'Приглашение для '+d.to,'<form id="field-confirm" class="fd">'+
          named('Навык',payload.skill)+named('Задание',payload.exercise)+named('Критерий',payload.criterion)+
          info('Вы '+(payload.swap?'проверяющий':'исполнитель')+'. Каждый сначала предложит собственное решение. После второго ответа вы увидите оба обоснования и сможете обменяться выводами.')+
          check('agree','Согласен показать коллеге только эти поля и мои ответы в тренировке',true)+row(b('edit','Исправить'),ok(shared?'Начать':'Пригласить'))+'</form>')
      }
      case 'field-invite':return create('pair',d.to,{scenario,swap:d.swap==='yes'})
      case 'field-pick':return move(r,'choose',{choice:Number(d.choice),reason:d.reason})
      case 'field-conclude':return move(r,'conclude',d.note)
      case 'field-assess':return move(r,'assess',{marks:rubrics.map((_,i)=>!!d['observed'+i]),note:d.note})
      case 'field-observe':{
        const payload=invitation('observe',{skill:d.skill,example:d.example})
        prepared={kind:'observe',payload,to:d.to}
        return modal('Наблюдение · '+d.to,'<form id="field-confirm" class="fd">'+named('Навык',payload.skill)+named('Упражнение',payload.example)+
          check('agree','Согласен передать оба поля эксперту',true)+row(b('edit','Исправить'),ok('Пригласить эксперта'))+'</form>')
      }
      case 'field-transfer':return preview(d)
      case 'field-confirm':{
        if(!d.agree||!prepared)return
        const {to,kind,payload,original,source}=prepared
        if(kind==='pair'&&to==='#screen')return beginLocal(payload)
        if(source){
          const updated=await move(source,to==='finish'?'complete':'progress',payload)
          if(updated){
            const {step,next,deadline,outcome,blocker,steps,done}=payload
            Object.assign(original.handoff,{step,next,deadline,outcome,blocker,allDone:done.length===steps.length,
              version:updated.version,finished:updated.stage==='finished'})
            remember();render()
          }
        }else if(to==='#file'&&kind==='task'){
          download(filePacket(payload,s.thread.dept))
          close();notice('Копия подготовлена. Передайте её коллеге через согласованный канал.')
        }else await create(kind,to,payload)
        prepared=null;return
      }
      case 'field-read':{
        const f=form.elements.packet.files[0]
        if(!f||f.size>65536)return notice('Выберите файл ТЗ до 64 КБ.')
        packet=readPacket(await f.text(),s.thread.dept)
        return modal('Проверьте ТЗ перед приёмом','<div class="fd">'+info('Источник файла не подтверждён. Сверьте содержание с коллегой.')+taskView(packet.task)+
          row(b('accept-file',current(packet.ref)?'Открыть имеющуюся копию':'Принять и продолжить','','primary'),b('cancel','Отмена'))+'</div>')
      }
    }
  }
  return {act,submit,panel,load,async explain(values){if(me&&!await load())return;return study(values)},reset(){accessEpoch++;serial++;denied=offline=false;local=prepared=packet=null;users=[];rows=[];loaded=false},
    received:()=>rows.filter(offered).length,
    assessed:()=>rows.filter(r=>r.kind==='observe'&&r.from===me&&r.assessment)}
}
