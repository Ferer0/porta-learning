import { e } from './views.mjs'
import { causes } from './obstacles.mjs'
import { levels,fixes,day,totals } from './field-log.mjs'
import { b,row,ok,check,select,block,info,date,title } from './field-ui.mjs'
import { available } from './mentor.mjs'

// Храним отпечатки отдельных пунктов, без копии текста отозванной версии.
function stamp(value){
  let x=2166136261
  for(const c of String(value))x=Math.imul(x^c.codePointAt(0),16777619)
  return (x>>>0).toString(36)
}
const parts=k=>[...k.steps,k.check].map(v=>String(v||''))
export function versionState(k,old){
  const hashes=parts(k).map(stamp)
  return {version:k.version,hashes,changed:old?hashes.flatMap((v,i)=>old.hashes?.[i]===v?[]:[i]):hashes.map((_,i)=>i)}
}
export function installReport({s,post,modal,notice,render,close,state,save,team,refresh}){
  let report=null,stale=false,review=null
  const allowed=()=>s.account?['manager','admin'].includes(s.account.rights):s.thread.mode==='pro'
  const call=(op,input={})=>post('field',{op,dept:s.thread.dept,...input})
  const log=(level,subject)=>{
    const event={id:crypto.randomUUID(),level,subject}
    const db=state()
    db.events.unshift({...event,time:Date.now()})
    db.events=db.events.filter(r=>r.time>Date.now()-30*day).slice(0,600)
    save()
    if(s.account&&db.share)call('record',{event}).catch(()=>{notice('Результат сохранён только в этой вкладке. Сервер не принял событие.')})
  }
  async function load(){
    if(!s.account||!allowed())return
    try{report=await call('report');stale=false}catch{report=null;stale=true}
  }
  const sources=()=>available(s.thread.dept,s.extra).filter(k=>Number.isSafeInteger(k.version)&&Array.isArray(k.steps)&&(k.casebook||k.external||k.kind==='team'))
  function changes(){
    const items=sources().map(k=>({k,old:state().versions[k.id]})).filter(({k,old})=>!old||old.version!==k.version||versionState(k,old).changed.length)
    return block('Что изменилось',items.map(({k,old})=>`<article class="fd-line"><div><small>${old?'Версия '+e(old.version)+' → '+e(k.version):'Новый материал · версия '+e(k.version)}</small><b>${e(k.title)}</b></div>${b('diff',old?'Покажи отличие':'Открыть',k.id)}</article>`).join('')+
      (!items.length?'<p>Новых версий среди доступных материалов пока нет.</p>':'')+row(b('lab','Потренироваться на смене правила','rules','plain','BookOpenCheck')),'BookOpen')
  }
  async function diff(id){
    if(s.account||!s.status.local)await refresh()
    const k=sources().find(r=>r.id===id)
    if(!k||s.fieldUnavailable)return notice('Не удалось подтвердить актуальность. Проверьте подключение и доступ к материалу.')
    const old=state().versions[id],next=versionState(k,old)
    review={id,next}
    const pieces=parts(k),label=i=>i===pieces.length-1?'Проверка':'Шаг '+(i+1)
    const index=next.changed[0]??0
    const order=[...new Set([index,(index+1)%pieces.length,(index+2)%pieces.length])].sort((a,b)=>a-b)
    const options=order.map(i=>[i,pieces[i]])
    modal('Версия '+k.version+' · '+k.title,`<form id="field-diff" class="fd">
      ${info(old?'Сравнение с просмотренной версией '+old.version+'. Показаны актуальные пункты, которые изменились.':'Первая сверка. Сохранится только номер версии и отпечатки пунктов.')}
      ${next.changed.map(i=>block(label(i),'<p>'+e(pieces[i])+'</p>')).join('')||info('Текст шагов и проверки совпадает. Сверьте область применения новой версии.')}
      ${select('proof','Что сейчас предписывает пункт «'+label(index)+'»?',[['','Выберите вариант'],...options])}
      ${ok('Сверить и отметить просмотренным')}</form>`)
  }
  function metrics(data){
    const c=data.counts
    return '<div class="fd-stats">'+Object.entries(levels).filter(([id])=>id!=='stopped').map(([id,name])=>
      '<div><b>'+Number(c[id]||0)+'</b><small>'+e(name)+'</small></div>').join('')+'</div>'+
      '<p>Из верных решений в тренажёре обоснованных остановок · '+Number(c.stopped||0)+'. Повторные ответы учитываются отдельно. Числа отражают действия, а не количество людей.</p>'
  }
  function signals(data,canEdit=false){
    return data.signals.map(({subject,count,critical,recurring,fix,before,after,size})=>{
      const due=fix?.time+fix?.days*day
      const label=fix?.state==='closed'?'Закрыто':fix?.state==='testing'?'Проверяем эффект':'В работе'
      return block(causes[subject][0]+' · '+count,
        '<small>'+[critical?'Высокий риск':'',recurring?'Повторяется':'',causes[subject][2]].filter(Boolean).map(e).join(' · ')+'</small>'+
        (fix?'<p>'+e(fix.action)+' · '+label+'</p><p>Проверка '+date(due)+(due<=Date.now()&&fix.state!=='closed'?' · пора проверить':'')+'</p>'+
          info('За равные периоды по '+Math.floor(size/3600000)+' ч. до изменения и после него отмечено '+before+' → '+after+'. Учитывайте изменение нагрузки и числа участников.'):'<p>'+e(causes[subject][1])+'</p>')+
        (canEdit?b('fix',fix?'Обновить решение':'Поправить процесс',subject):''))
    }).join('')||'<p>Пока нет препятствий для разбора.</p>'
  }
  function personal(){
    const local=totals(state().events,state().fixes)
    return title('Мои результаты','За последние 7 дней. Личные попытки и наблюдения помогают выбрать следующую тренировку. Они не дают допуска к работе.')+
      block('По каким признакам проверяли',metrics(local)+info('Новый пример без помощи засчитывается только при верном первом ответе без подсказки в тренажёре смены. Сверка собственных отметок остаётся самопроверкой.'))+
      block('Наблюдения эксперта',team.assessed().map(r=>'<p>'+e(r.payload.skill)+' · '+r.assessment.marks.filter(Boolean).length+' из 4 · '+e(r.to)+'</p>'+b('item','Посмотреть оценку',r.id)).join('')+
        row(b('observe',s.account?'Попросить наблюдение':'Критерии наблюдения','','button','Users')))+
      (s.account?block('Сводка отдела','<form id="field-sharing">'+info('При включении сервер получает только код нового действия, категорию и случайный номер события. Учитывается учётная запись для исключения дублей. В отчёте нет имён, чатов, ответов или ТЗ. Период до 30 дней. Выбор действует до конца сеанса в этом профиле.')+
        check('share','Учитывать новые действия и отмеченные препятствия',false,state().share)+ok('Сохранить выбор')+'</form>'):'')+
      title('Что мешает работе','Причины, которые вы отметили лично.')+signals(local)+row(b('causes','Отметить препятствие'),b('tab','Выбрать тренировку','practice','primary'))
  }
  const data=()=>s.account?report:totals(state().events,state().fixes)
  function manager(){
    if(!allowed())return ''
    const result=data()
    return title('Кабинет руководителя',s.account?'Действия участников вашего отдела, включивших передачу. Период 7 дней. Нет рейтинга сотрудников.':'Демонстрация на ваших локальных действиях. Общая сводка доступна с правами руководителя в командном запуске.')+
      row(b('report','Обновить','','button','RefreshCw'))+
      (result?block('Результаты обучения',metrics(result),'ChartNoAxesColumn')+title('Проблемы процесса',s.account?'Для разбора показываем одинаковую причину у двух разных участников, единичный высокий риск или ранее открытое решение.':'Отметьте препятствие в диалоге, чтобы проверить разбор и контроль изменений.')+
        signals(result,true):info(stale?'Не удалось получить сводку.':'Загружаем сводку…'))
  }
  function edit(subject){
    if(!allowed())return
    const r=data()?.signals.find(r=>r.subject===subject)
    if(!r)return
    modal(causes[subject][0],`<form id="field-fix" class="fd" data-key="${subject}" data-version="${r.fix?.version||0}">
      ${info('Ответственный по типу проблемы · '+causes[subject][2]+'. Назначение согласуйте в отделе.')}
      ${select('action','Что изменить',fixes.map(x=>[x,x]),r.fix?.action)}
      ${select('days','Когда проверить',[[1,'Завтра'],[3,'Через 3 дня'],[7,'Через неделю'],[14,'Через две недели']],r.fix?.days||7)}
      ${select('state','Состояние',[['open','В работе'],['testing','Проверяем эффект'],['closed','Закрыто']],r.fix?.state)}
      <small>При начале проверки отсчёт пойдёт с текущего времени.</small>${ok('Сохранить решение')}</form>`)
  }
  async function submit(form,d){
    if(form.id==='field-sharing'){
      state().share=!!d.share;save()
      notice(d.share?'Передача новых действий включена.':'Передача новых действий остановлена.');return
    }
    if(form.id==='field-diff'&&review){
      const {id,next}=review
      if(!s.status.local)await refresh()
      const current=sources().find(k=>k.id===id)
      if(!current||s.fieldUnavailable||current.version!==next.version||versionState(current,next).changed.length){
        close();return notice('Источник изменился или недоступен. Откройте актуальный материал.')
      }
      const text=parts(current)
      if(text[Number(d.proof)]!==text[next.changed[0]??0])return notice('Проверьте нужный пункт ещё раз.')
      state().versions[id]={version:next.version,hashes:next.hashes}
      log('checked','rules');close();render();notice('Пункт сверен с действующей версией.');return
    }
    if(!allowed())return
    const fix={subject:form.dataset.key,action:d.action,state:d.state,days:Number(d.days),version:Number(form.dataset.version)}
    if(s.account)report=await call('fix',{fix})
    else{
      const db=state(),old=db.fixes.find(v=>v.subject===fix.subject)
      db.fixes=[{...fix,version:fix.version+1,time:old?.state==='testing'&&fix.state==='closed'?old.time:Date.now()},...db.fixes.filter(x=>x.subject!==fix.subject)]
      save()
    }
    close();render()
  }
  return {allowed,load,changes,diff,personal,manager,submit,edit,log,reset(){review=null;report=null}}
}
