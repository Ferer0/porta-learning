// Каждый поиск читает только доступные сейчас публикации. Поисковый запрос не отправляется.
import {navigation,screenTitles,e,btn,sourceView} from './views.mjs'
import {available} from './mentor.mjs'
import {caseKnowledge} from './casebook.mjs'
import {drillsFor} from './skill-drills.mjs'
import {button as b} from './panels.mjs'
import {lessons} from './core.mjs'
import {subjects} from './practice-plan.mjs'
import {destinations} from './instructions.mjs'
import {parseProfile} from './pocket.mjs'
const labels={lesson:'Уроки',project:'Проекты',memo:'Памятки',guide:'Инструкции',skill:'Навыки',page:'Разделы'}
const normalize=v=>String(v||'').toLowerCase().replaceAll('ё','е').trim()
export function findMaterials(items,input,group=''){
 const terms=normalize(input).split(/\s+/).filter(Boolean)
 return items.flatMap(item=>{
  if(group&&group!==item.type)return []
  const title=normalize(item.title),body=normalize(item.body)
  if(terms.some(q=>!title.includes(q)&&!body.includes(q)))return []
  const weight=terms.reduce((x,t)=>x+(title===t?10:title.startsWith(t)?4:title.includes(t)?2:0),0)
  return [{item,weight}]
 }).sort((a,b)=>b.weight-a.weight).map(x=>x.item)
}
export function sources(dept,records,rows){
 return [
  ...records.filter(x=>x.dept===dept&&x.status==='published').map(x=>({type:'memo',title:x.title,body:[x.check,...(x.steps||[])].join(' '),id:x.id})),
  ...rows.filter(p=>['project','lesson'].includes(p.kind)&&!p.pending&&p.assigned).map(p=>({type:p.kind,title:p.title,body:p.body,id:p.id}))]
}
const targets=[
 ...lessons.map(l=>({type:'lesson',title:l.title,body:l.goal,route:'school/lesson/'+l.id})),
 ...Object.entries(subjects).map(([id,[title,...steps]])=>({type:'skill',title,body:steps.join(' '),id})),
 ...navigation.map(([route,,title])=>({type:'page',title,route})),
 ...Object.entries(screenTitles).filter(([r])=>!navigation.some(([k,,t])=>k===r&&t===screenTitles[r])).map(([route,title])=>({type:'page',route,title})),
 ...Object.entries(destinations).map(([id,[title,body]])=>({type:'page',route:'setup/'+id,title,body}))
]
export function guideSources(dept,cards=[]){
 return available(dept,cards).map(k=>({type:'guide',title:k.title,body:[k.source,...k.steps,k.check].join(' '),id:k.id}))
}
export function finder({s,modal,post,serverMode,notice,board,action,clips}){
 let active=0,group='',shared=[],message=''
 const $=n=>document.getElementById(n)
 function update(){
  const field=$('hm-find')
  if(!field)return
  const personal=$('hm-include').checked
  const own=personal?s.memoShelf.rows.filter(m=>m.dept===s.thread.dept).map(m=>({type:'memo',title:m.title,body:m.steps.join(' '),id:m.id,own:true})):[]
  if(personal)for(const x of clips())own.push({type:'memo',title:x.text.slice(0,72),body:x.text,id:x.id,own:true,action:'hub-find-clip'})
  const drills=drillsFor(s.thread).map(d=>({type:'skill',title:d.title,body:d.description,id:d.id,action:'hub-find-drill'}))
  const items=findMaterials([...shared,...own,...drills,...targets],field.value,group)
  $('hm-found').textContent=(items.length?'Найдено · '+items.length:'Нет совпадений. Попробуйте другое слово.')+' '+message
  $('hm-groups').innerHTML=Object.entries({'':'Всё',...labels}).map(([id,text])=>`<button type="button" aria-pressed="${id===group}" data-act="hub-find-group" data-value="${id}">${text}</button>`).join('')
  $('hm-matches').innerHTML=items.map(x=>{
    const content=`<span><small>${labels[x.type]}${x.own?' · только здесь':''}</small><b>${e(x.title)}</b></span><span aria-hidden="true">→</span>`
    if(x.route)return `<a href="#${e(x.route)}">${content}</a>`
    const act=x.action||(x.type==='guide'?'hub-find-guide':x.type==='skill'?'hub-drill':x.own?'memo-open':x.type==='memo'?'hub-find-memo':'hub-find-item')
    return `<button type="button" data-act="${act}" data-value="${e(x.id)}">${content}</button>`
  }).join('')
 }
 async function records(){
  const {dept,role}=s.thread
  const info=serverMode?await post('session',parseProfile(s.thread)):{records:s.state.records}
  const extras=[...caseKnowledge(info.decisions||[],dept,role),...(info.external?.cards||[]).filter(k=>k.dept===dept&&k.expires>Date.now())]
  return {rows:(info.records||[]).filter(r=>r.dept===dept&&r.status==='published'),extras,unavailable:info.external?.unavailable}
 }
 async function open(query=''){
  const token=++active,thread=s.thread
  shared=guideSources(thread.dept);group='';message=serverMode?'Проверяем доступ…':'Автономный режим.'
  modal('Поиск по порталу',`<div class="hm"><label>Запрос<input id="hm-find" data-initial-focus type="search" value="${e(query)}" maxlength="100" placeholder="Например, акция или проверка данных"></label>
   <div id="hm-groups" class="subnav" role="group" aria-label="Тип материала"></div>
   <label class="hm-tick"><input type="checkbox" id="hm-include"> Искать также в моих памятках этого отдела</label>
   <small>Чаты и ответы на задания в поиск не входят. Для личных заметок откройте «Закладки».</small>
   <p role="status" id="hm-found"></p><div id="hm-matches"></div></div>`)
  $('hm-find').addEventListener('input',update)
  $('hm-include').addEventListener('change',update)
  $('hm-matches').addEventListener('click',ev=>{
   const a=ev.target.closest('a')
   if(a){$('dialog').close();$('shell').classList.remove('drawer')}
  })
  update()
  const [rec,list]=await Promise.allSettled([records(),serverMode?board.publications():[]])
  if(token!==active||thread!==s.thread||!$('hm-find')||!$('dialog').open)return
  message=rec.status==='rejected'||list.status==='rejected'?'Часть общих материалов недоступна.':serverMode?'':'Серверные публикации недоступны.'
  if(rec.value?.unavailable)message='Внешние инструкции временно недоступны.'
  shared=[...sources(thread.dept,rec.value?.rows||[],list.value||[]),...guideSources(thread.dept,rec.value?.extras)]
  update()
 }
 async function act(a,v){
  if(a==='find')return open($('nav-search')?.value||'')
  if(a==='find-group'){
   group=v;update()
   $('hm-groups')?.querySelector('[aria-pressed=true]')?.focus()
   return
  }
  const who=s.thread,token=active
  try{
   if(a==='find-clip'&&$('hm-include')?.checked){
    const row=clips().find(x=>x.id===v)
    if(!row)throw Error()
    return modal('Личная памятка',`<p class="hm-pre">${e(row.text)}</p>${b('clip','Перейти в чат',v)}${b('to-memo','Оформить памятку',v)}`)
   }
   if(a==='find-drill'){
    const d=drillsFor(s.thread).find(x=>x.id===v)
    if(!d)throw Error()
    return modal(d.title,`<p>${e(d.description)}</p>${b('skill','Разобрать в чате',v)}<a class="button" href="#skills">Карта навыков</a>`)
   }
   if(a==='find-guide'){
    const local=available(who.dept).find(k=>k.id===v)
    const result=local||available(who.dept,(await records()).extras).find(k=>k.id===v)
    if(s.thread!==who||token!==active||!$('hm-find')||!$('dialog').open)return
    if(!result)throw Error()
    return modal('Инструкция',sourceView(result))
   }
   if(a==='find-item')return await board.openPublication(v)
   if(a==='find-memo'){
    const {rows}=await records()
    if(s.thread!==who||token!==active||!$('hm-find')||!$('dialog').open)return
    if(!rows.some(x=>x.id===v))throw Error()
    s.records=[...s.records.filter(x=>x.status!=='published'),...rows]
    return action('memo-read',v)
   }
  }catch{notice('Материал изменился или недоступен. Повторите поиск.')}
 }
 return {open,act}
}
