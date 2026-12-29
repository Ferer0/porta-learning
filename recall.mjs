import { e, btn, tool } from './views.mjs'
import { icon as i } from './icons.mjs'
import { available, findDept, freshContext, getTopic } from './mentor.mjs'
import { lookupKnowledge } from './knowledge.mjs'
import { profileKey } from './growth.mjs'
import { explainLocal, guideText } from './explain.mjs'
import { key, newThread } from './pocket.mjs'
import { casebookHtml } from './casebook.mjs'
import { reviewer } from './pilot.mjs'
import { transport } from './routes.mjs'
import { riskReason } from './privacy.mjs'

const steps=[0,1,2]
const contextHint=(id,units)=>id==='receiving'&&units==='pairs'?{units:'pairs'}:{}
const storageKey=t=>key+':recall:1:'+profileKey(t)
const label=k=>k.external&&k.authority==='policy'?'Регламент компании':({team:'Опыт коллег',demo:'Учебный пример',public:'Документация'})[k.kind]||'Материал'
const stamp=ms=>new Date(ms).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})
const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,60}$/i.test(id)

// Сохраняются указатели, без копий источников. Публикацию проверяем снова при открытии.
export function readRecall(raw){
  let data
  try{data=JSON.parse(raw)}catch{}
  const pins=[],seen=new Set()
  for(const row of Array.isArray(data?.pins)?data.pins.slice(0,20):[]){
    if(!validId(row?.id)||seen.has(row.id)||!steps.includes(row.step)||!Number.isSafeInteger(row.at)||row.at<0||row.at>8640000000000000)continue
    seen.add(row.id)
    pins.push({id:row.id,step:row.step,at:row.at,...contextHint(row.id,row.units)})
  }
  return {auto:data?.auto===true,pins}
}
export function pinTopic(data,id,step,at=Date.now(),units){
  if(!validId(id)||!steps.includes(step))return data
  return {...data,pins:[{id,step,at,...contextHint(id,units)},...data.pins.filter(row=>row.id!==id)].slice(0,20)}
}
export function resumeTopic(t,extra,id,step,units){
  const k=getTopic(id,t.dept,extra)
  if(!k||!steps.includes(step))return null
  const hint=contextHint(k.id,units)
  const guide=explainLocal(k,{dept:t.dept,role:t.role,...hint},step,false)
  const context={...freshContext(),topic:k.id,step,...hint}
  const source={id:k.id,title:k.title,source:k.source,kind:k.kind,url:k.url,...(k.casebook?{version:k.version,casebook:true}:{})}
  return {role:'assistant',guide,text:guideText(guide),context,source,provider:'local',outline:false}
}

function pinRow(s,row){
  const k=getTopic(row.id,s.thread.dept,s.extra)
  return `<li><div><b>${k?e(k.title):'Материал недоступен'}</b><small>Шаг ${row.step+1} из 3 · ${e(stamp(row.at))}</small></div>
    ${k?btn('recall-go','Продолжить','ArrowRight','button',row.id):''}${tool('recall-drop','Забыть тему','Trash2',row.id)}</li>`
}
export function memoryPage(s){
  const {dept,role}=s.thread
  const rows=s.recall.data(),query=s.recall.query()
  const entries=available(dept,s.extra)
  const {matches,retrieval}=query?lookupKnowledge(query,dept,s.extra):{matches:entries}
  return `<div class="sub learn memory-page">
    <div class="learn-label">${i('BrainCircuit',18)} ${e(findDept(dept).name)} · ${e(role)}</div>
    <div class="between learn-title"><h1>Память</h1></div>
    <p class="learn-lead">Возвращайтесь к нужному шагу в новом чате и ищите подсказки в материалах отдела.</p>
    ${s.personal?.panel?.()||''}
    <section class="recall-box"><div class="between"><h2>Мои темы</h2>${rows.pins.length?btn('recall-clear','Очистить','Trash2','plain'):''}</div>
    <p>Кнопка «Запомнить» сохраняет тему и шаг в этом браузере для выбранной должности. Вопросы, файлы и ответы в память не копируются. Сохранённые шаги обновляются по мере работы.</p>
    <label class="inline"><input type="checkbox" id="recall-auto" ${rows.auto?'checked':''} ${s.prefs.history?'':'disabled'}>Запоминать и новые темы автоматически</label>
    ${!s.prefs.history?'<p>Автозапись приостановлена, пока история диалогов выключена.</p>':''}
    ${rows.pins.length?`<ul>${rows.pins.map(r=>pinRow(s,r)).join('')}</ul>`:'<p class="recall-empty">Пока нет сохранённых тем. Найдите материал ниже или нажмите «Запомнить» под ответом.</p>'}
    ${transport(s)}</section>
    ${s.externalError?'<p class="caution" role="status">Дополнительная память недоступна. Показываем только проверенные локальные материалы.</p>':''}
    <section class="recall-search"><div class="between"><h2>Материалы отдела</h2><small>${entries.length} доступно</small></div>
    <p>Поиск по словам и смыслу работает на устройстве. После проверки экспертом здесь появляются памятки коллег.</p>
    <form id="recall-search"><input type="search" maxlength="500" aria-label="Поиск по памяти" value="${e(query)}" placeholder="Например, как найти накладную">
    <button class="primary" type="submit">${i('Search',18)}Найти</button>${query?btn('recall-reset','Сбросить','','plain'):''}</form>
    <div role="status">${query?matches.length?`Найдено ${matches.length} · ${retrieval?'по смыслу':'по словам и ситуации'}`:'По этому запросу нет подходящего материала. Попробуйте назвать программу и действие.':''}</div>
    <div class="recall-grid">${matches.map(k=>`<article><small>${i(k.kind==='team'?'Users':'BookOpenText',16)}${label(k)}</small>
      <h3>${e(k.title)}</h3><div class="row">${btn('recall-open','Разобрать','MessageCircle','button',k.id)}${btn('source','Источник','ExternalLink','plain',k.id)}</div></article>`).join('')}</div></section>
    ${dept==='warehouse'&&role==='Кладовщик'?casebookHtml(s.decisions||[],reviewer(s),!!s.status.local):''}
  </div>`
}
export function installRecall({s,notice,modal,render,openThread,remember,storage}){
  let rawKey,cache,query=''
  function data(){
    const next=storageKey(s.thread)
    if(next!==rawKey){
      rawKey=next
      query=''
      let raw
      try{raw=(storage||localStorage).getItem(next)}catch{}
      cache=readRecall(raw)
    }
    return cache
  }
  function save(next){
    cache=next
    try{
      if(!next.auto&&!next.pins.length)(storage||localStorage).removeItem(rawKey)
      else (storage||localStorage).setItem(rawKey,JSON.stringify(next))
      return true
    }catch{notice('Память доступна только до закрытия страницы. Проверьте место в браузере.');return false}
  }
  function observe(m,manual=false){
    const t=s.thread,ctx=m?.context
    if(t.branch||m?.brief||m?.media||!ctx||ctx.topic!==m.source?.id||!steps.includes(ctx.step)||!getTopic(ctx.topic,t.dept,s.extra))return false
    const saved=data()
    if(!manual&&(!s.prefs.history||(!saved.auto&&!saved.pins.some(p=>p.id===ctx.topic))))return false
    return save(pinTopic(saved,ctx.topic,ctx.step,Date.now(),ctx.units))
  }
  function resume(id,step,units){
    const answer=resumeTopic(s.thread,s.extra,id,step,units)
    if(!answer)return notice('Этот материал больше недоступен. Выберите другой.')
    const t=newThread(s.thread)
    if(s.thread.study)t.study=true
    t.context=answer.context
    t.messages=[{role:'user',text:answer.source.title},answer]
    observe(answer)
    openThread(t)
    remember()
    render()
  }
  function action(act,id){
    const saved=data()
    if(act==='recall-pin'){
      if(observe(s.thread.messages[Number(id)],true))notice('Шаг сохранён. Продолжить можно в разделе «Память».')
      return
    }
    if(act==='recall-go'){
      const pin=saved.pins.find(p=>p.id===id)
      if(pin)resume(pin.id,pin.step,pin.units)
      return
    }
    if(act==='recall-open')return resume(id,0)
    if(act==='recall-clear')return modal('Очистить память?',`<p>Все сохранённые темы для должности «${e(s.thread.role)}» будут удалены из этого браузера. Автозапись выключится. Диалоги, навыки и закладки сохранятся.</p><div class="row">${btn('recall-confirm','Очистить темы','Trash2','primary')}${btn('close','Отмена')}</div>`)
    if(act==='recall-confirm'){save({auto:false,pins:[]});document.querySelector('#dialog').close()}
    if(act==='recall-drop')save({...saved,pins:saved.pins.filter(row=>row.id!==id)})
    if(act==='recall-reset')query=''
    render()
  }
  function route(text){
    if(/^(?:что ты (?:обо мне )?помнишь|что в памяти|мои темы|открой память)[.!? ]*$/iu.test(text)){
      location.hash='memory'
      return true
    }
    if(/^(?:запомни (?:тему|этот шаг|шаг|где остановились)|сохрани (?:шаг|тему) в память)[.!? ]*$/iu.test(text)){
      const answer=s.thread.messages.findLast(m=>m.role==='assistant')
      if(!answer?.context?.topic||answer.brief||answer.media)notice('Сначала откройте подсказку по теме.')
      else action('recall-pin',String(s.thread.messages.indexOf(answer)))
      return true
    }
    if(/^(?:продолжим с прошлого раза|на ч[её]м (?:мы )?остановились|продолжить из памяти)[.!? ]*$/iu.test(text)){
      const latest=latestPin()
      if(latest)resume(latest.id,latest.step,latest.units)
      else notice('В памяти пока нет доступных тем.')
      return true
    }
    return false
  }
  function latestPin(){return data().pins.find(row=>getTopic(row.id,s.thread.dept,s.extra))}
  function search(text){
    const issue=riskReason(text)
    if(issue)return notice(issue)
    data()
    query=text.trim().slice(0,500)
    render()
    document.querySelector('#recall-search input')?.focus()
  }
  function change(auto){save({...data(),auto:auto===true&&s.prefs.history})}
  function invalidate(){rawKey=undefined}
  function merge(rows){
    const current=data()
    const next=rows.filter(q=>steps.includes(q.step)&&getTopic(q.id,s.thread.dept,s.extra)&&!current.pins.some(v=>v.id===q.id)).slice(0,20-current.pins.length)
    if(!next.length)return 0
    const pins=next.map(({id,step,units})=>({id,step,at:Date.now(),...contextHint(id,units)}))
    return save({...current,pins:[...current.pins,...pins]})?pins.length:0
  }
  return s.recall={merge,data,action,query:()=>query,latestPin,observe,route,search,change,invalidate}
}
