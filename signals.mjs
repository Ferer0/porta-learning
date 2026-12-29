import {callCore} from './portal-api.mjs'
import {departments} from './knowledge.mjs'

const queues={process:'Процессы отдела',portal:'Кнопки и разделы'}
const kinds={question:'Повторный вопрос',obstacle:'Препятствие',gap:'Пробел в ТЗ'}
const stages={draft:'Черновик',review:'На проверке',approved:'Согласовано',done:'Эффект измерен',later:'Отложено',declined:'Отклонено'}
const verbs={review:'На проверку',approved:'Согласовать',later:'Отложить',declined:'Отклонить',done:'Записать замер'}
const e=x=>String(x??'').replace(/[<>"'&]/g,z=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'})[z])
const dept=id=>departments.find(d=>d.id===id)?.name||id
const stamp=n=>new Date(n).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})
const command=(action,title,val='',primary=false)=>`<button type="button" class="${primary?'ps-primary':''}" data-ps="${action}" data-value="${e(val)}">${e(title)}</button>`
const select=(key,title,opts,selected)=>`<label>${title}<select name="${key}">${opts.map(([value,name])=>`<option value="${e(value)}" ${selected===value?'selected':''}>${e(name)}</option>`).join('')}</select></label>`
const count=(num,title)=>`<div><strong>${e(num)}</strong><small>${title}</small></div>`

function recommendation(x,team) {
  const basis=[]
  if(x.repeat)basis.push('У одного участника минимум три сигнала по этой теме.')
  if(x.gaps)basis.push('Пробелов в ТЗ — '+x.gaps+'.')
  if(x.gap)basis.push('Возможна нехватка инструкции. Обратились разные участники за 7 дней.')
  const prior=x.history?.[0]
  const actions=x.actions.filter(k=>k!=='done').map(k=>command('decide',verbs[k],k,k==='approved'||k==='review')).join('')
  return `<article data-topic="${x.code}">
    <div class="ps-line"><h3>${e(x.title)}</h3><span>${x.draft||x.gap?stages[x.stage]:'Наблюдение'}</span></div>
    <p>Вопросы · ${x.questions}　Препятствия · ${x.obstacles}　Пробелы · ${x.gaps}</p>
    ${team?`<small>Разных участников за период · ${x.people}　За последние 7 дней · ${x.weekly}</small>`:''}
    ${x.advice?`<div class="ps-note">${e(x.advice)}</div>`:''}
    ${basis.map(z=>`<p>${e(z)}</p>`).join('')}
    ${!basis.length?'<small>Пока недостаточно оснований для предложения.</small>':''}
    ${prior?.stage==='done'?`<p>Время на операцию изменилось с ${prior.before} до ${prior.after} мин. Разница · ${Number((prior.before-prior.after).toFixed(2))} мин.</p>`:''}
    ${x.actions.includes('done')?`<form data-ps-form="effect">
      <label>До, мин<input name="before" type="number" step="0.01" min="0.01" required></label>
      <label>После, мин<input name="after" type="number" step="0.01" min="0" required></label>
      <button type="submit" class="ps-primary">Записать замер</button></form>`:''}
    ${actions?`<div class="ps-line">${actions}</div>`:''}
    ${x.history?.length?`<details><summary>История решений · ${x.history.length}</summary>${x.history.map(h=>`<small>${stamp(h.at)} · ${stages[h.stage]}${h.stage==='done'?' · '+h.before+' → '+h.after+' мин':''}</small>`).join('')}</details>`:''}
  </article>`
}

function personal(data,ui) {
  if(!data.consent)return `<section><h2>Учёт выключен</h2>
    <p>При добавлении сигнала сохраняются код темы, вид затруднения, отдел, время и случайный идентификатор участника. Он нужен для подсчёта разных людей. Руководителю доступны только сводные числа и предложения.</p>
    <p>Текст чатов, файлы и личная память не читаются. Срок хранения сигналов — до 30 дней. Отзыв согласия удалит твои сигналы.</p>
    <form data-ps-form="agree"><label class="ps-check"><input type="checkbox" required>Разрешаю учитывать выбранные мной темы</label>
    <button class="ps-primary" type="submit">Включить учёт</button></form></section>`
  return `<section><h2>Добавить сигнал</h2><p>Выбери одно затруднение. Каждый сигнал добавляется вручную. Текст чатов и личная память не используются.</p>
    <form data-ps-form="register">
      ${select('queue','Куда направить',Object.entries(queues),ui.queue)}
      ${select('code','Тема',data.catalog.filter(x=>x.queue===ui.queue).map(x=>[x.code,x.title]),ui.topic)}
      ${select('kind','Что произошло',Object.entries(kinds),ui.kind)}
      <button class="ps-primary" type="submit">Добавить</button>
    </form>
    <details><summary>Мои последние сигналы и согласие</summary>
      ${data.recent.map(x=>`<div class="ps-line"><small>${stamp(x.at)} · ${e(data.catalog.find(a=>a.code===x.code)?.title)} · ${kinds[x.kind]}</small>${command('undo','Удалить',x.request)}</div>`).join('')}
      <p>Показаны до 20 последних записей периода. Отзыв согласия удалит все твои сигналы за 30 дней и отключит учёт.</p>
      ${ui.confirm?`<div class="ps-line">${command('disable','Удалить мои сигналы и отключить')+command('cancel','Отмена')}</div>`:command('confirm','Отозвать согласие')}
    </details></section>`
}

function content(data,ui) {
  const rows=data.rows.filter(x=>x.queue===ui.queue)
  const countQueue=k=>data.rows.filter(x=>x.queue===k && (x.draft||x.gap)).length
  return `<header><div class="ps-kicker">Улучшения · ${e(dept(data.dept))}</div><div class="ps-line"><h1>Сигналы и предложения</h1>${command('reload','Обновить')}</div></header>
    <p class="ps-notice" role="status">${e(ui.message)}</p>
    ${data.manager?`<div class="ps-line">${command('scope','Мои сигналы','personal',!data.team)+command('scope','Сводка отдела','team',data.team)}
      ${data.team&&data.departments.length>1?select('department','Отдел',data.departments.map(d=>[d,dept(d)]),data.dept):''}</div>`:''}
    ${data.team?'<p>Сводка по добровольным сигналам отдела. Имена, тексты и личная история участников не показываются.</p>':personal(data,ui)}
    <div class="ps-line ps-period"><h2>За период</h2>${[7,30,90].map(days=>command('period',days+' дней',days,data.days===days)).join('')}</div>
    <div class="ps-metrics">${count(data.total,'Сигналы')+count(data.observedDays,'Дни с сигналами')+count(data.depth+' из '+data.days,'Глубина в днях')+count(data.rows.filter(x=>x.draft).length,'Темы с советами')}</div>
    <small>${data.partial?'Неполный период. ':''}От самой ранней записи в выборке до текущего дня. ${data.days>30?'Доступны только последние 30 дней. Квартальный вывод не строится.':''}</small>
    <div class="ps-line">${Object.entries(queues).map(([k,label])=>command('queue',label+' · '+countQueue(k),k,k===ui.queue)).join('')}</div>
    <p>Черновик возникает при трёх сигналах одного человека по теме или одном пробеле в ТЗ. Нехватка инструкции отмечается отдельно по двум разным участникам за последние семь дней.</p>
    <div class="ps-grid">${rows.map(x=>recommendation(x,data.team)).join('')||'<section><h3>По этим темам сигналов пока нет</h3><p>Выбери другую очередь или период.</p></section>'}</div>
    <small>Сводка пересчитывается при открытии и обновлении. Решение руководителя фиксируется в журнале. Изменения в программы автоматически не вносятся.</small>`
}

export function signalPage(s) {
  return '<div class="pn-signals"><p role="status">Готовим сводку…</p></div>'
}
export function syncSignals(s) {
  const root=document.querySelector('.pn-signals')
  if(!root || root.dataset.mounted)return
  root.dataset.mounted='true'
  const ui={queue:'process',message:'',topic:'',kind:'question'}
  let data,busy=false,request
  const draw=()=>{root.innerHTML=content(data,ui)}
  async function send(action,body={},message='') {
    if(busy)return
    busy=true;root.setAttribute('aria-busy','true')
    try {
      const result=await callCore('signals',{action,days:data?.days||7,personal:data?!data.team:undefined,dept:data?.dept,...body})
      if(!root.isConnected)return
      data=result
      ui.message=message;ui.confirm=false;request=null;draw()
    } catch(err) {
      const note=root.querySelector('.ps-notice')
      if(note){note.textContent=err.message;note.scrollIntoView({block:'nearest'})}
      else root.innerHTML=`<p role="alert">${e(err.message)}</p>${command('reload','Попробовать снова')}`
    } finally {busy=false;root.setAttribute('aria-busy','false')}
  }
  const decision=(node,stage,extra={})=>{
    const code=node.closest('[data-topic]').dataset.topic
    const item=data.rows.find(x=>x.code===code)
    return send('decide',{code,revision:item.revision,stage,...extra},'Решение сохранено.')
  }
  root.addEventListener('change',ev=>{
    ev.stopPropagation()
    if(busy)return
    const {name,value}=ev.target
    if(name==='department')return send('list',{dept:value})
    if(name==='queue'){ui.queue=value;ui.topic='';draw()}
    if(name==='code')ui.topic=value
    if(name==='kind')ui.kind=value
    request=null
  })
  root.addEventListener('click',ev=>{
    ev.stopPropagation()
    const node=ev.target.closest('[data-ps]')
    if(!node||busy)return
    const {ps,value}=node.dataset
    if(ps==='reload')return send('list')
    if(ps==='scope')return send('list',{personal:value==='personal',dept:s.portal.actor.dept})
    if(ps==='period')return send('list',{days:Number(value)})
    if(ps==='queue'){ui.queue=value;ui.topic='';request=null}
    if(ps==='confirm'||ps==='cancel')ui.confirm=ps==='confirm'
    if(ps==='disable')return send('consent',{enabled:false},'Сигналы удалены, учёт выключен.')
    if(ps==='undo')return send('undo',{request:value},'Сигнал удалён.')
    if(ps==='decide')return decision(node,value)
    ui.message='';draw()
  })
  root.addEventListener('submit',ev=>{
    ev.preventDefault();ev.stopPropagation()
    if(busy)return
    const form=ev.target,fields=Object.fromEntries(new FormData(form))
    if(form.dataset.psForm==='agree')return send('consent',{enabled:true},'Учёт включён. Сигналы добавляешь только ты.')
    if(form.dataset.psForm==='effect')return decision(form,'done',fields)
    if(form.dataset.psForm==='register') {
      request??=crypto.randomUUID()
      return send('register',{request,code:fields.code,kind:fields.kind},'Сигнал добавлен.')
    }
  })
  send('list')
}
