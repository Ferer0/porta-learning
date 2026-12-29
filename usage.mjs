import { progressPanel } from './pilot.mjs'
import { icon as i } from './icons.mjs'
import { findDept } from './mentor.mjs'
import { e, btn } from './views.mjs'

const operations={
  chat:'Вопрос наставнику',attachment:'Разбор вложения',brief:'Разбор ТЗ','brief-step':'Помощь с шагом',
  'work-review':'Проверка работы по ТЗ',transcribe:'Распознавание голоса',speak:'Озвучка MP3'
}
const statusNames={ok:'Принято',failed:'Ошибка',rejected:'Ответ отклонён',pending:'Без итога'}
const views={departments:'По отделам',profiles:'По профилям',recent:'Последние вызовы'}
const periods={1:'Сегодня',7:'7 дней',30:'30 дней'}
const scopes=['total','department','profile']
const department=id=>findDept(id)?.name||'Отдел'
const label=code=>code?'№ '+code:'Без кода браузера'
const profileKey=({dept,role,mode})=>JSON.stringify([dept,role,mode])
const numbers=new Intl.NumberFormat('ru-RU')
const rubles=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'})
const date=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
const time=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'})
const num=n=>numbers.format(n)
const rateLabel=rate=>rate.toLocaleString('ru-RU',{maximumFractionDigits:6})+' ₽ за 1 000'
const tokens=row=>row.measured?num(row.tokens):'—'
function estimate(row,rate){
  if(!rate||!row.measured)return '—'
  const cost=row.tokens*rate/1000
  return cost>0&&cost<.01?'меньше 0,01 ₽':rubles.format(cost)
}

function choices(action,options,selected,title){
  return `<div class="us-choices" role="group" aria-label="${e(title)}">${Object.entries(options).map(([key,text])=>
    btn('usage-'+action,text,'','us-option',key,`aria-pressed="${key===String(selected)}"`)).join('')}</div>`
}

function summary(report,shared){
  const {totals:row,limits:{rate},days}=report
  const accepted=row.calls-row.failed-row.rejected-row.pending
  const meter=(name,value,hint)=>`<div><span>${name}</span><b>${e(value)}</b><small>${e(hint)}</small></div>`
  return `<div class="us-line us-period"><b>${shared?'Весь портал':'Ваш профиль'}</b>
    ${choices('days',periods,days,'Период отчёта, включая сегодня')}</div>
    <section class="us-summary" aria-label="Обращения к OpenAI">
      <div class="us-metrics">
        ${meter('Вызовы API',num(row.calls),'Модель '+num(row.calls-row.audio)+' · Аудио '+num(row.audio))}
        ${meter('Известные токены',tokens(row),row.calls?'Вызовов с данными · '+num(row.measured)+' из '+num(row.calls):'Пока нет вызовов')}
        ${meter('Оценка расходов',estimate(row,rate),rate?rateLabel(rate)+' токенов':'Ставка не задана')}
      </div>
      <div class="us-outcomes"><span>Принято <b>${num(accepted)}</b></span><span>Отклонено <b>${num(row.rejected)}</b></span>
        <span>Ошибок <b>${num(row.failed)}</b></span><span>Без итога <b>${num(row.pending)}</b></span></div>
    </section>
    <p class="us-note">Оценка учитывает только известные токены и введённую вами ставку. Портал не получает баланс и фактические списания OpenAI.</p>`
}

function scopeTitles(thread){
  return {total:'Весь портал',department:'Отдел · '+department(thread.dept),profile:'Профиль · '+thread.role}
}
function dailyLimits({limits,spent,today},thread,account){
  const titles=scopeTitles(thread)
  const visible=account&&account.rights!=='admin'?['profile']:scopes
  const remaining=Math.min(...visible.map(k=>limits[k]===null?Infinity:Math.max(0,limits[k]-spent[k])))
  return `<section class="us-limits" aria-labelledby="usage-limit-title">
    <div class="us-line"><h2 id="usage-limit-title">Дневные лимиты</h2>
      ${thread.mode==='pro'?btn('usage-edit','Настроить','Settings2','button'):''}</div>
    <p class="us-note">${date.format(new Date(today))} · Новый день начинается в 00:00 UTC.</p>
    <div class="us-scopes">${visible.map(key=>{
      const max=limits[key],n=spent[key],full=max!==null&&n>=max
      return `<div class="us-scope${full?' us-full':''}"><span>${e(titles[key])}</span>
        <strong>${num(n)} ${max===null?'· без лимита':'из '+num(max)}</strong>
        ${max>0?`<progress value="${Math.min(n,max)}" max="${Number(max)}" aria-label="${e(titles[key])}"></progress>`:''}</div>`
    }).join('')}</div>
    ${remaining===0?'<p class="learn-warn" role="status">Дневной лимит достигнут. Новые обращения к OpenAI остановлены. Локальные подсказки доступны.</p>':
      Number.isFinite(remaining)?`<p class="us-remaining">Вызовов осталось на сегодня · <b>${num(remaining)}</b></p>`:''}
    ${!account&&thread.mode==='new'?`<p class="us-note">Чтобы настроить лимиты, указать ставку и сравнить отделы, выберите «Я уже работаю» в рабочем профиле.</p>
      ${btn('profile','Рабочий профиль','UserRound','plain')}`:''}
  </section>`
}

function settingsForm(report,thread){
  const titles=scopeTitles(thread)
  const {limits,spent}=report
  return `<form id="usage-limits" class="us-form" autocomplete="off">
    <h2>Настроить дневные лимиты</h2>
    <p>Укажите число вызовов в день от 0 до 99 999. Ноль остановит новые вызовы сразу. Пустое поле снимает ограничение.</p>
    <div class="us-inputs">${scopes.map(key=>`<label><span>${e(titles[key])}</span>
      <input name="${key}" inputmode="numeric" pattern="[0-9]{1,5}" maxlength="5" placeholder="Без лимита" value="${e(limits[key])}">
      <small>Сегодня использовано · ${num(spent[key])}</small></label>`).join('')}</div>
    <label class="us-rate">Ваша оценка в ₽ за 1 000 токенов
      <input name="rate" inputmode="decimal" pattern="[0-9]{1,7}([.,][0-9]{1,6})?" maxlength="14" placeholder="Без оценки"
        value="${e(String(limits.rate??'').replace('.',','))}">
      <small>Одна условная ставка для всех моделей и аудио. От неё зависит только расчёт в отчёте за выбранный период. Оставьте поле пустым, чтобы скрыть оценку.</small>
    </label>
    <p class="us-caution">${i('Users',18)} Общий лимит и ставка изменятся для всех профилей на этом сервере. Уже начатые вызовы продолжатся.</p>
    <div class="row"><button class="primary" type="submit">${i('Check',18)} Сохранить настройки</button>
      ${btn('usage-cancel','Отмена','','button')}</div>
  </form>`
}

function breakdown(report,view,shared){
  const rows=report[view],log=view==='recent'
  const cell=(title,value)=>`<div><dt>${title}</dt><dd>${e(value)}</dd></div>`
  const line=row=>{
    const identity=department(row.dept)+' · '+row.role+' · '+label(row.profile)
    if(log)return `<li class="us-entry"><div><b>${e((row.section?({learn:'Личный урок',teacher:'Преподаватель',lab:'Лаборатория',revision:'Редактор ТЗ'}[row.section]||row.section)+' · ':'')+(operations[row.operation]||row.operation))}</b>
      <small>${time.format(row.started)} UTC${shared?' · '+e(identity):''}</small>
      <small>${row.id!=null?'№ '+e(row.id)+' · ':''}${row.model?'Модель · '+e(row.model):'Модель не записана'}</small></div>
      <span class="us-status" data-status="${e(row.status)}">${e(statusNames[row.status])}</span>
      <span>${row.tokens===null?'Нет данных о токенах':'Токены · '+num(row.tokens)}</span></li>`
    return `<li class="us-group"><div><b>${e(department(row.dept))}</b>
      ${view==='profiles'?'<small>'+e(row.role)+' · '+e(label(row.profile))+(row.profile&&row.profile===report.profile?' · ваш профиль':'')+'</small>':''}</div>
      <dl>${cell('Вызовы',num(row.calls))}${cell('Отклонено',num(row.rejected))}${cell('Ошибки',num(row.failed))}
      ${cell('Известные токены',tokens(row))}${cell('Оценка',estimate(row,report.limits.rate))}</dl></li>`
  }
  return `<section class="us-details" aria-labelledby="usage-detail-title">
    <div class="us-line"><h2 id="usage-detail-title">${shared?'Сводка за период':'Последние вызовы'}</h2>
      ${shared?choices('view',views,view,'Показать данные за период'):''}</div>
    ${rows.length?`<ul class="us-log" aria-label="${e(views[view])}">${rows.map(line).join('')}</ul>`:
      '<p class="us-empty">За этот период обращений к OpenAI нет.</p>'}
    ${log&&report.totals.calls>rows.length?'<p class="us-note">Показаны 25 последних вызовов за период.</p>':''}
    ${view==='profiles'&&report.more?'<p class="us-note">Показаны 100 самых активных профилей за период.</p>':''}
  </section>`
}

function explanation(report){
  return `<details class="learn-fold us-info"><summary>${i('CircleHelp',17)} Что входит в отчёт${i('ChevronDown',17)}</summary>
    <p>В отчёт попадают обращения этого сервера к OpenAI. Голосовой вопрос обычно требует двух вызовов — распознать речь и подготовить ответ. Создание MP3 добавляет ещё один. Устройство может прочитать ответ своим голосом без вызова API портала.</p>
    <p>Токены — части текста и аудио, которые считает модель. Прочерк означает, что данных нет. При ошибке связи или отклонении ответа порталом расход возможен. «Без итога» означает, что запрос ещё выполняется или сервер остановился до фиксации результата.</p>
    <p>Вызовы, остановленные лимитом до отправки, в расход не попадают. Сохраняются также ограничения на процесс сервера — до 12 вызовов в минуту и до 3 одновременно.</p>
    <p>${report.profile?'Демопрофиль привязан к браузеру, адресу портала, отделу и должности. При очистке данных браузера код изменится.':'Без кода браузера все запросы одной должности в отделе объединяются.'}
    Режим опыта не подтверждает личность. Журнал расходов не содержит переписки, файлов и ключей.</p>
  </details>`
}

import {savings,compareContext} from './savings.mjs'
import {sandboxFor,simulation,runExample,reconcile,options} from './usage-simulation.mjs'
export function usagePage(s){
  const {thread,usage:u}=s
  const local=u?.local??s.status?.local
  const report=u?.key===profileKey(thread)?u.report:null
  const shared=s.account?s.account.rights==='admin':thread.mode==='pro'
  const edit=shared&&report&&u.editing
  const title=`<div class="learn-label">${i('UserRound',16)} <span>${e(department(thread.dept))} · ${e(thread.role)}${report?' · '+e(label(report.profile)):''}</span></div>
    <div class="learn-title"><h1>Расходы API и экономия</h1>${!local&&!edit?btn('usage-refresh','Обновить','RefreshCw','plain'):''}</div>`
  let body
  if(local)body=`<div class="us-empty us-offline">${i('Lock',23)}<h2>Автономный файл работает без API</h2>
    <p>Для журнала и дневных лимитов нужен сервер портала. Учебная проверка переключения и сравнение контекста доступны автономно.</p>
    <a class="button" href="#chat">К наставнику ${i('ArrowRight',17)}</a></div>`
  else if(!report)body=u?.error?'<p class="learn-warn" role="alert">Не удалось загрузить отчёт. Проверьте соединение с локальным сервером и нажмите «Обновить».</p>':
    '<p class="us-empty" role="status">Загружаем данные локального сервера…</p>'
  else if(edit)body=settingsForm(report,thread)
  else body=`<p class="learn-lead">${report.enabled?'Здесь видны вызовы OpenAI с этого сервера. Локальные подсказки не расходуют лимит.':
    'OpenAI не подключён. Портал работает локально. Историю и лимиты можно проверить без ключа.'}</p>
    ${summary(report,shared)}${dailyLimits(report,{...thread,mode:shared?'pro':'new'},s.account)}${breakdown(report,shared?u.view:'recent',shared)}${explanation(report)}`
  return `<div class="sub learn us-page">${title}${edit?'':savings(s,report)}${body}${!edit&&(local||report)?progressPanel(s,report):''}</div>`
}

// Идентификатор не попадает в тело задания или в историю диалога.
function browserCode(storage){
  const key='happy-legacy:usage-device'
  try{
    const vault=storage||localStorage
    const stored=vault.getItem(key)
    if(/^[a-f0-9]{12}$/.test(stored))return stored
    const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(16).padStart(2,'0')).join('')
    vault.setItem(key,code)
    return code
  }catch{return ''}
}

export function installUsage({s,post,notice,render,serverMode,storage}){
  const u=s.usage={local:!serverMode,key:'',report:null,view:'departments'}
  let code,request=0
  function headers(path){
    const contribution=path==='experience'&&['0.10','0.11','0.12','0.13','0.14','0.17','0.18','0.19'].includes(s.status?.release)
    if(!serverMode||(!Object.hasOwn(operations,path)&&!['usage','usage-limits','expert','practice-event','learn','teacher','lab'].includes(path)&&!contribution))return {}
    code??=browserCode(storage)
    return code?{'X-Demo-Profile':code}:{}
  }
  function redraw(target){
    const document=globalThis.document
    const top=document?.getElementById('content')?.scrollTop
    render()
    const main=document?.getElementById('content')
    if(main&&top)main.scrollTop=top
    if(target)document?.querySelector(target)?.focus()
  }
  async function refresh(days=u.report?.days??1,limits=null,target=''){
    if(!serverMode||s.page!=='usage'||u.saving)return
    const {dept,role,mode}=s.thread
    const token=++request
    u.key=profileKey(s.thread)
    u.saving=!!limits
    try{
      const report=await post(limits?'usage-limits':'usage',{dept,role,mode,days,...(limits?{limits,confirmed:true}:{})})
      if(token!==request||u.key!==profileKey(s.thread)||s.page!=='usage')return
      u.report=report
      u.editing=u.error=false
      if(limits)notice('Настройки расходов сохранены на сервере.')
    }catch{
      if(token!==request||u.key!==profileKey(s.thread)||s.page!=='usage')return
      if(limits)return notice('Не удалось подтвердить сохранение. Закройте форму и обновите отчёт перед повторной попыткой.')
      u.report=null
      u.error=true
    }finally{
      if(token===request)u.saving=false
    }
    redraw(target)
  }
  function sync(){
    const key=s.page==='usage'?profileKey(s.thread):''
    if(!serverMode||key===u.key)return
    request++
    Object.assign(u,{key,report:null,view:'departments',saving:false,editing:false,error:false})
    if(key){
      const edit=s.portal?.adminFocus==='usage'&&s.account?.rights==='admin'
      if(s.portal?.adminFocus==='usage')delete s.portal.adminFocus
      return refresh().then(()=>{if(edit&&u.key===key&&s.page==='usage'&&u.report&&!u.editing)action('usage-edit')})
    }
  }
  function action(act,value){
    if(s.page==='usage'&&act==='usage-reconcile'){
      const [id,status]=value.split(':')
      reconcile(sandboxFor(s),id,status)
      return redraw('#hm-result')
    }
    if(s.page==='usage'&&act==='usage-demo-reset'){
      if(sandboxFor(s).log.some(x=>x.status==='pending'))return notice('Сначала сверьте статус операции.')
      if(!window.confirm('Очистить только учебный журнал и вернуть начальные лимиты примера?'))return
      u.demo=simulation()
      u.demo.message='Учебные лимиты восстановлены.'
      return redraw('#hm-result')
    }
    if(!serverMode||s.page!=='usage'||u.saving)return
    const form=globalThis.document?.getElementById('usage-simulate')
    if(form&&!form.querySelector('fieldset')?.disabled){
      const p=options(Object.fromEntries(new FormData(form)))
      if(p)sandboxFor(s).preferences=p
    }
    if(act==='usage-refresh'&&!u.editing)return refresh(undefined,null,'[data-act="usage-refresh"]')
    if(!u.report||u.key!==profileKey(s.thread))return
    if(act==='usage-cancel'){
      u.editing=false
      return redraw('[data-act="usage-edit"]')
    }
    if(u.editing)return
    if(act==='usage-days'&&Object.hasOwn(periods,value))
      return refresh(Number(value),null,`[data-act="usage-days"][data-value="${value}"]`)
    if(s.account?s.account.rights!=='admin':s.thread.mode!=='pro')return
    if(act==='usage-view'&&Object.hasOwn(views,value)){
      u.view=value
      return redraw(`[data-act="usage-view"][data-value="${value}"]`)
    }
    if(act==='usage-edit'){
      request++
      u.editing=true
      return redraw('#usage-limits input')
    }
  }
  async function submit(form,data){
    if(s.page==='usage'&&form.id==='usage-context'){
      form.querySelector('[role=status]').textContent=compareContext(data)
      return
    }
    if(s.page==='usage'&&form.id==='usage-simulate'){
      runExample(sandboxFor(s),data)
      return redraw('#hm-result')
    }
    if(form.id!=='usage-limits'||!u.editing||u.saving||u.key!==profileKey(s.thread)||(s.account?s.account.rights!=='admin':s.thread.mode!=='pro'))return
    if(scopes.some(k=>typeof data[k]!=='string'||!/^\d{0,5}$/.test(data[k])))return notice('Допустимы целые числа от 0 до 99 999 или пустое поле.')
    const rate=data.rate===''?null:Number(data.rate?.replace(',','.'))
    if(rate!==null&&(!/^\d{1,7}([.,]\d{1,6})?$/.test(data.rate)||!(rate>0&&rate<=1_000_000)))
      return notice('Введите положительную ставку до 1 000 000 ₽ с точностью до шести знаков после запятой.')
    const limits={revision:u.report.limits.revision,rate}
    for(const key of scopes)limits[key]=data[key]===''?null:Number(data[key])
    const button=form.querySelector('button[type="submit"]')
    if(button)button.disabled=true
    try{await refresh(undefined,limits,'[data-act="usage-edit"]')}
    finally{if(button)button.disabled=false}
  }
  return {sync,refresh,action,submit,headers}
}
