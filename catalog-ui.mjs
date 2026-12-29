import {e} from './views.mjs'
import {button as b,line,grid,card,input,select,form,date} from './panels.mjs'
import {offerFor,matching,changeReview,reasons,canMark} from './catalog-rules.mjs'
import {skillsList} from './team-rules.mjs'
const modes=['Не показывать','С подсказкой','Самостоятельно','Могу обучить']
const availability=data=>data.localCards?'Тестовый обмен между учебными ролями в этом браузере. На сервер не передаётся.':data.demo?'Учебные роли на тестовом сервере.':'Доступно участникам вашего офиса.'
const enabled=data=>Array.isArray(data.volunteers)
const cacheKey='hm:catalog:demo:v1'
const today=date
export function demoCards(data){
 if(!data.demo||enabled(data))return data
 try{
  const c=JSON.parse(localStorage.getItem(cacheKey)||'{}')
  const volunteers=Object.values(c.profiles||{}).filter(x=>['student','lead','admin','colleague'].includes(x?.id)&&Number.isFinite(x.at)&&x.levels)
  return {...data,localCards:true,volunteers,rows:data.rows.map(x=>({...x,review:c.reviews?.[x.id]}))}
 }catch{return data}
}
export function saveDemo(data,action,args){
 if(!data.demo||!data.localCards||!args.confirmed)throw Error('Доступ к учебному обмену закрыт.')
 const c=JSON.parse(localStorage.getItem(cacheKey)||'{"profiles":{},"reviews":{}}')
 if(action==='volunteer')c.profiles[data.id]=offerFor(data.id,args.values,Date.now())
 else if(action==='unlist')delete c.profiles[data.id]
 else{
  const p=demoCards({...data,volunteers:undefined}).rows.find(x=>x.id===args.id)
  c.reviews[args.id]=changeReview(p,{...args,action},data.id,Date.now())
 }
 localStorage.setItem(cacheKey,JSON.stringify(c))
 return demoCards({...data,volunteers:undefined})
}
const confirm=label=>`<label class="hm-tick"><input type="checkbox" name="confirmed" required>${e(label)}</label>`
export function visibleVolunteers(data,tag='',min=1){
 const list=matching(data.volunteers,tag,min)
 return list.length?grid(...list.map(x=>card(x.id===data.id?'Моя карточка · '+x.id:x.id,
    '<p>'+skillsList.filter(t=>modes[x.levels[t]]&&x.levels[t]).map(t=>e(t)+' · '+e(modes[x.levels[t]])).join('<br>')+'</p>'+
    `<b>${e(x.when)}</b><small>Самооценка · ${e(today(x.at))}</small>`+
    (data.lead&&x.id!==data.id?b('invite-skill','Составить заявку',tag||skillsList.find(t=>x.levels[t]>=min)):'')
  ))):'<p>Подходящих карточек пока нет. Измените условия или добавьте свои навыки.</p>'
}
export function directory(data){
 if(!enabled(data))return '<p>Поиск коллег станет доступен после обновления сервера каталога.</p>'
 const mine=data.volunteers.find(x=>x.id===data.id)
 return `<section class="hm-directory"><h2>Кто может помочь</h2><p>${availability(data)} Только добровольно указанные навыки. Результаты обучения здесь не публикуются.</p>
 ${line(b('offer',mine?'Изменить мои навыки':'Предложить помощь коллегам','',true),mine?b('unlist','Скрыть мою карточку'):'')}
 ${grid(select('find-tag','Навык',Object.fromEntries(['',...skillsList].map(t=>[t,t||'Любой навык']))),select('find-level','Опыт от',{1:modes[1],2:modes[2],3:modes[3]},1))}
 <div id="hm-volunteers" aria-live="polite">${visibleVolunteers(data)}</div></section>`
}
export function offerForm(data){
 const mine=data.volunteers.find(x=>x.id===data.id)
 return form('volunteer','<p>'+availability(data)+' Публикуются имя учётной записи, выбранные навыки, уровень и доступное время. Карточку можно скрыть.</p>'+
 grid(...skillsList.map((t,i)=>select('s'+i,t,modes,mine?.levels[t]||0)))+
 input('when','Когда могу помочь · без личных контактов',80,mine?.when||'')+
 confirm('Согласен показать выбранные сведения. Без личных и закрытых данных.'),'Показать карточку коллегам',data.id)
}
export function freshness(p,data){
 if(!canMark(p))return ''
 const r=p.review
 const flags=(r?.flags||[]).filter(q=>Object.hasOwn(reasons,q)).map(k=>reasons[k])
 return `<div class="hm-review-meta"><small>Автор · ${e(p.author)} · ${r?.verified?'Версия '+e(r.version)+' · проверено автором '+e(date(r.verified)):'Проверка автором пока не отмечена'}</small>
 ${flags.length?`<p>Требует сверки · ${e(flags.join(' · '))}</p>`:''}
 ${enabled(data)?line(b('flag','Сообщить об устаревшем шаге',p.id),p.author===data.id?b('verify','Подтвердить актуальность',p.id):''):''}</div>`
}
export function reviewForm(p,data,action){
 const verify=action==='verify'
 return form(action,`<p>${e(p.title)}</p><small>${availability(data)}</small>`+
  (verify?input('version','Проверенная версия инструмента или материала',40,p.review?.version||'')+confirm('Сверил шаги с текущей версией. Прежние замечания можно закрыть.'):
   select('reason','Что требует проверки',reasons)+confirm('Добавить к карточке общую отметку без моего имени и текста задания.')),
   verify?'Записать проверку':'Отметить проблему',p.id)
}
