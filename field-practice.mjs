import { e } from './views.mjs'
import { labs,choices,exercise,solve,roleLab,stops } from './field-cases.mjs'
import { b,row,ok,check,radio,block,info,title } from './field-ui.mjs'
import { causes,obstacle } from './obstacles.mjs'

const questions={
  warehouse:['Артикул и размер каждой позиции','Фактическое и плановое количество в одинаковых единицах','Кто принимает решение при расхождении'],
  marketing:['Действующие условия и перечень товаров','Срок, код, границы скидки и ссылка','Порядок согласования перед выпуском'],
  ai:['Первоисточник для каждого утверждения','Единицы, период и база сравнения','Ограничения и право использовать эти данные'],
  cross:['Подтверждённое событие или доступное количество','Границы обещания клиенту','Ответственный за следующий шаг'],
  exchange:['Что сделано и с чем сверено','Открытые вопросы и следующий исполнитель','Срок и критерий приёмки'],
  rules:['Дата и версия источника','Область применения и исключения','Согласование при конфликте версий']
}
export function readyList(kind){
  return questions[kind]||['Подтверждённые исходные данные','Действующие условия и критерий готовности','Полномочия и ограничения']
}
export function installPractice({s,modal,notice,render,close,state,save,log,ask,plan}){
  let active=null,diagnosis=null,lastCheck={}
  const hint='Сначала отделите проверенный факт от предположения. Если значение можно вычислить, проверьте его. Если условие отсутствует, остановите только зависимое действие.'
  function board(){
    const featured=roleLab(s.thread.dept)
    return title('Тренировки','Выберите действие и укажите основание. После ответа разберите ошибку, попробуйте ещё раз и решите похожую задачу с другими условиями.')+
      '<div class="fd-grid">'+['stop','contrast',featured,...Object.keys(labs).filter(k=>k!==featured&&k!=='stop'&&k!=='contrast')].map(k=>{
        const [name,about,glyph]=labs[k],done=state().drills[k]?.completed||0
        return block(name,'<p>'+e(about)+'</p><small>'+(k===featured?'Для вашего отдела · ':'')+(done?'Разобрано · '+done:k==='stop'?'12 ситуаций':'Практика по шагам')+'</small>'+
          row(b('lab',done?'Продолжить':'Начать',k,'primary','ArrowRight'),b('pin-lab','В план',k,'plain')),glyph)
      }).join('')+'</div>'+block('Можно ли продолжить?',info('Сверьте реальную задачу по трём условиям до начала работы.')+row(b('ready','Проверить условия',featured),b('causes','Что мешает?')))+
      row(b('tab','Попробовать в паре','team','button','Users'))
  }
  function start(kind){
    if(!Object.hasOwn(labs,kind))return
    const db=state(),stats=db.drills[kind]||={index:0,completed:0,seen:[]}
    const index=stats.index,test=exercise(kind,index,s.thread.dept)
    // Даже после закрытия окна повтор того же примера не считается новым.
    const key=test.fact+'|'+test.prompt
    const known=stats.seen.includes(key)
    active={kind,index,test,ever:known||!!stats.tried,hint:!!stats.hint,attempts:0}
    display()
  }
  function display(feedback=''){
    const {kind,index,test,hint:help}=active
    const start=(index*2+kind.length)%3
    const steps=kind==='stop'?stops.length:kind==='contrast'?2:3
    modal(labs[kind][0],`<form id="field-solve" class="fd"><small>Учебная ситуация ${1+index%steps} из ${steps} · ${active.ever||help?'Тренировка с разбором':'Первая попытка'}</small>
      ${feedback}${info(test.fact)}<strong>${e(test.prompt)}</strong>
      ${test.numbers?'<p>Укажите разницу «факт минус план» со знаком. При совпадении введите 0.</p><div class="fd-grid">'+['M','L'].map((v,i)=>'<label>Размер '+v+'<input name="qty'+i+'" type="text" inputmode="text" maxlength="6" required></label>').join('')+'</div>':''}
      <fieldset><legend>Ваше действие</legend>${radio('decision',choices.map((v,i)=>[i,v]))}</fieldset>
      <fieldset><legend>На чём основан вывод?</legend>${radio('proof',[0,1,2].map(n=>[(n+start)%3,test.proof[(n+start)%3]]))}</fieldset>
      <div id="field-hint" aria-live="polite">${help?info(hint):''}</div>
      ${row(ok('Проверить решение'),b('hint','Подсказка','','plain'),b('later','В план смены',kind,'plain'))}</form>`)
  }
  function solveNow(data){
    if(!active)return
    const {kind,index,test}=active
    const stats=state().drills[kind]
    if(stats?.index!==index)return
    const result=solve(test,data)
    const first=!active.ever&&!active.hint&&active.attempts===0
    stats.tried=true
    active.attempts++
    const key=test.fact+'|'+test.prompt
    if(!stats.seen.includes(key))stats.seen.push(key)
    const problems=[!result.sums?'Проверьте знак и размер. Считайте по каждой позиции.':'',
      result.unsafe?'Вы продолжили без достаточного основания.':result.unneeded?'Здесь можно действовать без дополнительного разрешения.':!result.decision?'Сверьте выбранное действие с условием.':'',
      !result.reasoning?'Основание не подтверждает решение.':''].filter(Boolean).join(' ')
    const level=result.ok?(first?'independent':'supported'):result.unsafe?'unsafe':result.unneeded?'extra':'retry'
    if(result.ok){
      stats.completed++;stats.index++;stats.tried=false;stats.hint=false
      state().pins=state().pins.filter(p=>p.lab!==kind)
    }else active.ever=true
    log(level,kind)
    if(result.ok&&test.decision===2)log('stopped',kind)
    save()
    if(s.page==='shift')render()
    const label=result.ok?(first?'С первого раза без подсказки':'Верно после тренировки'):'Нужно перепроверить'
    modal(label,`<div class="fd">${problems?info(problems):''}${block('Разбор решения','<p>'+e(test.reason)+'</p><b>'+e(choices[test.decision])+'</b>')}
      <small>Проверено по условию учебной задачи. Допуск к рабочим операциям подтверждает ответственный сотрудник.</small>
      ${row(result.ok?b('lab',kind==='contrast'&&index%2===0?'Изменить одно условие':kind==='contrast'?'Повторить пару':'Другой пример',kind,'primary','ArrowRight'):b('retry','Попробовать ещё раз',kind,'primary'),
        result.ok?b('observe','Показать эксперту',labs[kind][0]):b('ask-lab','Спросить эксперта',kind),
        b('explain','Объяснить коллеге',kind,'plain'))}</div>`)
  }
  function reasons(n=''){
    modal('Что мешает продолжить?',`<div class="fd">${info('Причину можно уточнить вручную. Выбор сам по себе ничего не отправляет.')}
      <div class="fd-grid">${Object.entries(causes).map(([k,v])=>b('cause',v[0],k+'|'+n)).join('')}</div></div>`)
  }
  function detail(code,n=''){
    if(!Object.hasOwn(causes,code))return
    const m=s.thread.messages[n],query=s.thread.messages[Number(n)-1]?.text||''
    const {text,ask:question}=obstacle(code,query.toLowerCase().replaceAll('ё','е'))
    diagnosis={code,n,question}
    const kind=['data','skill'].includes(code)?roleLab(s.thread.dept):'stop'
    modal(causes[code][0],`<div class="fd">${info(text)}${block(causes[code][2],'<p>'+e(question)+'</p>')}
      ${row(code==='time'&&m?b('pin','Вернуться позже',n,'primary'):b('ready','Сверить условия',kind,'primary'),b('ask','Подготовить вопрос',code+'|'+n),b('lab','Попробовать пример',kind))}
      <form id="field-signal">${check('urgent','Высокий риск, нужна быстрая реакция')}<small>${state().share?'В сводку отдела уйдут только категория и срочность.':'Останется в личных результатах.'} Сообщите об опасности ответственному напрямую.</small>
      ${ok('Отметить препятствие')}</form></div>`)
  }
  function ready(kind,repeat=false){
    if(!repeat)lastCheck={}
    const labels=readyList(kind)
    modal('Достаточно ли данных?',`<form id="field-ready" class="fd" data-kind="${e(kind)}"><p>Отметьте только то, что уже сверили с источником.</p>
      ${labels.map((v,i)=>check('proof'+i,v,false,!!lastCheck['proof'+i])).join('')}${check('conflict','Нашёл противоречие между источниками',false,!!lastCheck.conflict)}${check('access','Нет нужных прав',false,!!lastCheck.access)}${ok('Проверить условия')}</form>`)
  }
  function act(key,id){
    switch(key){
      case 'lab':return start(id)
      case 'retry':if(active)return display(info('Сверьте условие ещё раз. Предыдущий разбор учтён.'));return
      case 'hint':{
        if(!active)return
        active.hint=true;state().drills[active.kind].hint=true;save()
        const box=document.getElementById('field-hint')
        if(box)box.innerHTML=info(hint)
        return
      }
      case 'causes':return reasons(id)
      case 'cause':return detail(...id.split('|'))
      case 'ready':return ready(id)
      case 'recheck':return ready(id,true)
      case 'ask':{
        const [code,n]=id.split('|')
        if(!Object.hasOwn(causes,code))return
        const msg=s.thread.messages[Number(n)-1]?.text||''
        const q=obstacle(code,msg.toLowerCase().replaceAll('ё','е')).ask
        return ask({n,code},q)
      }
      case 'ask-lab':return ask({lab:id},'Как проверить основание решения в упражнении «'+labs[id][0]+'»?')
      case 'later':case 'pin-lab':return plan({lab:id})
    }
  }
  function submit(form,data){
    if(form.id==='field-solve')return solveNow(data)
    if(form.id==='field-signal'&&diagnosis){
      log(data.urgent?'urgent':'signal',diagnosis.code)
      close();notice('Препятствие отмечено в результатах.');if(s.page==='shift')render();return
    }
    lastCheck=data
    const kind=form.dataset.kind
    const missing=readyList(kind).filter((_,i)=>!data['proof'+i])
    const code=data.conflict?'conflict':data.access?'access':!data.proof0||!data.proof1?'data':'approval'
    const stop=missing.length||data.conflict||data.access
    if(!stop)log('self','practice')
    modal(stop?'Пока рано подтверждать':'По вашим отметкам данные собраны','<div class="fd">'+
      (stop?info('Остановите зависимую часть. Остальное можно подготовить в черновике.')+
        (data.conflict?info('Есть противоречие между источниками.'):'')+(data.access?info('Требуется доступ.'):'')+
        missing.map(v=>'<p>Проверьте · '+e(v)+'</p>').join('')+row(b('cause',causes[code][1],code+'|'+(diagnosis?.n??''),'primary'),b('recheck','Изменить отметки',kind)):
        info('Это самопроверка. Продолжайте в пределах своих полномочий, сверяясь с действующей инструкцией.')+b('lab','Проверить себя на примере',kind,'primary'))+'</div>')
  }
  return {act,submit,board,example:()=>active?{skill:labs[active.kind][0],exercise:active.test.fact+' '+active.test.prompt,criterion:'Обоснуйте действие проверенным фактом. Отдельно укажите, что можно подтвердить сейчас и что следует уточнить.'}:null,reset(){active=diagnosis=null;lastCheck={}}}
}
