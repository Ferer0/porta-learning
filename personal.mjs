import { e, btn } from './views.mjs'
import { riskReason } from './privacy.mjs'

const modes={auto:'По уровню опыта',step:'Одно действие за раз',example:'Сначала пример',map:'Сначала схема',outline:'Сразу весь план'}
const labels={tools:'Знакомые программы',goals:'Незавершённые цели',skills:'Получилось самостоятельно',trouble:'Что стоит повторить',methods:'Какие приёмы помогают'}
const fields=Object.keys(labels)
const normalize=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е')
const safe=s=>typeof s==='string'&&s.trim().length>0&&s.length<=160&&!riskReason(s)&&!/[<>\p{C}]|https?:|www\./iu.test(s)
const unique=rows=>{
  const seen=new Set()
  return rows.filter(x=>safe(x)&&!seen.has(normalize(x))&&seen.add(normalize(x))).slice(0,20)
}
export const personalKey=t=>'happy-legacy:personal:1:'+JSON.stringify([t.dept,t.role])
export function readPersonal(raw){
  let x
  try{x=JSON.parse(raw)}catch{}
  const format=Object.hasOwn(modes,x?.format)?x.format:'auto'
  const data={enabled:x?.enabled===true,format}
  for(const name of fields)data[name]=Array.isArray(x?.[name])?unique(x[name]):[]
  return data
}
const add=(array,x)=>unique([x,...array])
const drop=(array,x)=>array.filter(v=>normalize(v)!==normalize(x))

export function installPersonal({s,storage,modal,render,notice}){
  let key='',profile,volatile=false,editing=''
  const fallback=new Map()
  try{storage??=globalThis.localStorage}catch{volatile=true}
  function data(){
    const next=personalKey(s.thread)
    if(key!==next){
      key=next
      try{profile=readPersonal(fallback.get(key)??storage?.getItem(key))}catch{volatile=true;profile=readPersonal(null)}
    }
    return profile
  }
  function save(d,erase=false){
    profile=d
    try{
      if(!storage)throw Error()
      if(erase)storage.removeItem(key)
      else storage.setItem(key,JSON.stringify(profile))
      fallback.delete(key)
      volatile=false
    }catch{
      volatile=true
      fallback.set(key,JSON.stringify(profile))
      notice(erase?'Хранилище недоступно. Удаление подтверждено только для этой вкладки.':'Память изменена только в этой вкладке.')
    }
  }
  const enabled=()=>!!s.prefs.history&&data().enabled
  const format=()=>enabled()?data().format:'auto'
  function pace(base){
    if(base!=='auto')return base
    return ({step:'step',outline:'outline',example:'outline'})[format()]||base
  }
  function update(fn){
    if(!enabled())return
    const d=data()
    fn(d)
    save(d)
  }
  function trouble(title){
    if(safe(title))update(d=>{d.trouble=add(d.trouble,title)})
  }
  function started(row){
    if(row.lesson.private||row.origin==='import')return
    update(d=>{
      d.goals=add(d.goals,row.topic)
      d.tools=add(d.tools,row.tool)
    })
  }
  function progress(event){
    if(!event||event.lesson?.private||event.private||event.origin==='import')return
    update(d=>{
      if(event.topic)d.goals=drop(d.goals,event.topic)
      if(!safe(event.title))return
      if(event.solo&&event.verified){
        d.skills=add(d.skills,event.title)
        d.trouble=drop(d.trouble,event.title)
      }else if(event.status==='expert'||event.helped)d.trouble=add(d.trouble,event.title)
    })
  }
  function method(title){
    if(safe(title))update(d=>{d.methods=add(d.methods,title)})
  }
  const retention=()=>volatile?'Только в этой вкладке.':s.account?'До выхода из рабочего сеанса.':'В этом профиле браузера, отдельно для каждой должности.'
  const policy=()=>`<p>${retention()} Личная память не передаётся модели и коллегам. Поля урока отправляются только по отдельному подтверждению.</p>`
  function panel(){
    const d=data(),on=enabled()
    const rows=fields.filter(k=>d[k].length)
    return `<section class="pm-wrap"><div class="between"><div><h2>Профессиональная память</h2><span class="pm-state">${on?'Включена · '+e(modes[d.format]):d.enabled?'Приостановлена · отключена история':'Выключена'}</span></div>
      ${btn('pm-edit',d.enabled||rows.length?'Настроить':'Выбрать, что запоминать','Settings2','button')}</div>
      <p>${e(s.thread.role)} · ${on?'В разборе учитываем удобный формат. Для повторения можно выбрать цель или затруднение.':'Здесь можно сохранить программы, цели, сильные стороны и то, что вызывает вопросы.'}</p>
      ${on&&rows.length?rows.map(k=>`<div class="pm-group"><strong>${labels[k]}</strong><div class="row">${d[k].map((x,n)=>['goals','trouble','skills'].includes(k)?btn('pm-study',x,'ArrowUpRight','button',k+'-'+n):`<span>${e(x)}</span>`).join('')}</div></div>`).join(''):''}
      ${policy()}</section>`
  }
  function edit(){
    const d=data()
    editing=key
    modal('Моя профессиональная память',`<form id="pm-editor" class="pm-editor" autocomplete="off">
      <b>${e(s.thread.role)}</b>${policy()}
      <label class="inline"><input name="enabled" type="checkbox" ${d.enabled?'checked':''}>Учитывать и дополнять эту память</label>
      <p>С вашего согласия наставник сохраняет короткие названия целей, программ, трудностей и освоенных навыков. Без текстов диалогов, ответов на упражнения и файлов. Записи можно изменить или удалить.</p>
      ${!s.prefs.history?'<p class="caution">Автозапись приостановлена до включения истории. Сохранённые поля можно исправить вручную.</p>':''}
      <label>Как удобнее объяснять<select name="format">${Object.entries(modes).map(([v,text])=>`<option value="${v}" ${d.format===v?'selected':''}>${text}</option>`).join('')}</select></label>
      <p>Записывайте каждый пункт с новой строки. До 20 строк по 160 знаков. Удалите строку и сохраните, чтобы забыть запись.</p>
      ${fields.map(k=>`<label>${labels[k]}<textarea name="${k}" rows="2" maxlength="3220">${e(d[k].join('\n'))}</textarea></label>`).join('')}
      <div class="row"><button class="primary" type="submit">Сохранить</button>${btn('pm-wipe','Очистить память','Trash2','plain')}</div></form>`)
  }
  function action(act,value){
    if(act==='pm-edit')return edit()
    if(act==='pm-study'&&enabled()){
      const [k,n]=value.split('-')
      if(!fields.includes(k))return
      const topic=data()[k][Number(n)]
      if(topic)s.learn.begin(topic)
    }
    if(act==='pm-wipe'&&editing===personalKey(s.thread))
      modal('Очистить память профиля?',`<p>Все пять списков для должности «${e(s.thread.role)}» будут удалены, запоминание выключится. История уроков и карта навыков сохранятся.</p><div class="row">${btn('pm-erase','Очистить','Trash2','danger')}${btn('close','Отмена')}</div>`)
    if(act==='pm-erase'&&editing===personalKey(s.thread)){
      data()
      save(readPersonal(null),true)
      editing=''
      document.querySelector('#dialog').close()
      render()
    }
  }
  function submit(form,values){
    if(form.id!=='pm-editor'||editing!==personalKey(s.thread))return
    const next=readPersonal(null)
    for(const k of fields){
      const lines=(values[k]||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
      if(lines.length>20||!lines.every(safe)||riskReason(lines.join(' ')))return notice('Проверьте поле «'+labels[k]+'». Уберите контакты, ссылки, секреты и слишком длинные строки.')
      next[k]=unique(lines)
    }
    next.enabled=values.enabled==='on'
    next.format=Object.hasOwn(modes,values.format)?values.format:'auto'
    save(next)
    editing=''
    document.querySelector('#dialog').close()
    render()
    if(!volatile)notice('Настройки памяти сохранены.')
  }
  s.personal={data,format,pace,started,progress,trouble,method,panel,submit,action,enabled}
  return s.personal
}
