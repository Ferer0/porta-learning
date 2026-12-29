import { e, btn } from './views.mjs'
import { icon as i } from './icons.mjs'
import { departments } from './knowledge.mjs'
import { careerRoles, careerSkills, careerStart, goalSuggestions, routeTo, careerPlan, careerDrill } from './career-path.mjs'

export const careerKey='happy-legacy:career:1:'
const roles=careerRoles()
const roleById=id=>roles.find(p=>p.id===id)
const departmentName=id=>departments.find(d=>d.id===id)?.name
const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=1_000_000?x:0
const empty=()=>({target:'',results:{}})

export function recoverCareer(raw){
  const data=empty()
  let saved
  try{saved=JSON.parse(raw)}catch{return data}
  if(roleById(saved?.target))data.target=saved.target
  for(const {id} of careerSkills()){
    const result=saved?.results?.[id]
    if(!result||typeof result!=='object')continue
    const solved=count(result.solved)
    data.results[id]={solved,solo:Math.min(count(result.solo),solved),helped:result.helped===true,wrong:result.wrong===true}
  }
  return data
}

function options(dept,start,selected){
  const list=roles.filter(p=>p.dept===dept)
  const option=p=>`<option value="${p.id}" ${p.id===selected?'selected':''}>${e(p.role)}${p.id===start?' · сейчас':''}</option>`
  const extras=list.filter(p=>p.extra)
  return list.filter(p=>!p.extra).map(option).join('')+(extras.length?
    '<optgroup label="Учебные должности">'+extras.map(option).join('')+'</optgroup>':'')
}
const preview=(from,target)=>routeTo(from,target).map(id=>roleById(id).role).join(' → ')
function goalForm(start,target){
  const goal=roleById(target)||goalSuggestions(start)[0]
  return `<form id="car-goal" autocomplete="off" data-owner="${start.id}">
    <p>Сейчас вы — ${e(start.role)}. Можно выбрать цель в любом отделе. Профиль и права доступа сохранятся.</p>
    <label>Отдел<select name="department" id="car-dept">${departments.map(d=>
      `<option value="${d.id}" ${d.id===goal.dept?'selected':''}>${e(d.name)}</option>`).join('')}</select></label>
    <label>Желаемая должность<select name="target" id="car-target">${options(goal.dept,start.id,goal.id)}</select></label>
    <div class="car-preview"><small>Предварительный маршрут</small>
      <p id="car-preview" aria-live="polite">${e(preview(start.id,goal.id))}</p></div>
    <small>Этапы служат примером. При смене цели результаты по общим навыкам сохранятся.</small>
    <div class="row"><button type="submit" class="primary">${i('Route',18)}Построить маршрут</button>${btn('close','Отмена')}</div>
  </form>`
}

function pathView(plan,selected){
  return `<ol class="car-path" aria-label="Этапы маршрута">${plan.stages.map(stage=>{
    const start=!stage.index&&stage!==plan.goal,end=stage===plan.goal
    const complete=stage.done===stage.skills.length
    const flag=start?'Сейчас':end?'Цель':'Этап '+stage.index
    return `<li><button type="button" class="car-node ${complete?'is-done':''}" data-act="car-stage" data-value="${stage.id}"
      aria-pressed="${selected===stage}" aria-controls="car-stage" ${stage===plan.next?'aria-current="step"':''}>
      <span class="car-dot" aria-hidden="true">${start?i('UserRound',16):complete?i('Check',17):end?i('Target',18):stage.index}</span>
      <span class="car-caption">${flag} · ${stage.done}/${stage.skills.length}</span>
      <b>${e(stage.role)}</b></button></li>`
  }).join('')}</ol>`
}
function stageView(plan,stage){
  const before=plan.stages[stage.index-1]
  const title=stage===plan.goal?'Цель':before?'Этап '+stage.index:'Основа'
  const next=stage.skills.find(skill=>!skill.solo)
  return `<div id="car-stage" tabindex="-1">
    <div class="car-transition">
      <div><small>${title} · ${e(departmentName(stage.dept))}${stage.extra?' · Учебная должность':''}</small>
        <h3>${before?`<span>${e(before.role)}</span>${i('ArrowRight',17)}`:''}${e(stage.role)}</h3></div>
      ${!next&&plan.next?btn('car-stage','Следующий навык','ArrowRight','plain',plan.next.id):''}
    </div>
    ${!before&&plan.stages.length>1?'<p>Это навыки вашей должности. В общий результат входят только те, которые нужны для переходов.</p>':''}
    ${stage.skills.map(skill=>`<article class="car-skill">
      <div><small class="${skill.solo?'car-done':''}">${i(skill.solo?'CircleCheck':'BookOpen',15)}${e(skill.status)}</small>
        <h4>${e(skill.title)}</h4><p>${e(skill.task)}</p></div>
      <div class="car-actions">
        ${btn('car-study',skill.solo?'Разбор':'Освоить','BookOpenText','plain',skill.id,`aria-label="${skill.solo?'Разбор':'Освоить'} · ${e(skill.title)}"`)}
        ${btn('car-practice',skill.solo?'Повторить':'Задание','ArrowRight',next===skill?'primary':'button',skill.id,`aria-label="${skill.solo?'Повторить':'Задание'} · ${e(skill.title)}"`)}
      </div></article>`).join('')}
  </div>`
}

function overview(start,plan,selected,storageNote,folded){
  const subtitle=plan?'Цель · '+plan.goal.role:'Выберите должность, чтобы увидеть этапы, навыки и задания.'
  return `<section class="car" id="car-panel" aria-label="Карта карьерного развития">
    <div class="car-head"><div class="car-heading"><span class="car-icon">${i('Signpost',23)}</span>
      <div><h2>Карьерный маршрут</h2><p>${e(subtitle)}</p></div></div>
      ${btn('car-choose',plan?'Изменить цель':'Выбрать должность',plan?'PencilLine':'Target','button')}</div>
    ${plan?`<div class="car-progress"><span>${plan.next?'Освоено навыков':'Маршрут пройден'} · <b>${plan.done} из ${plan.total}</b></span>
      <progress max="${plan.total}" value="${plan.done}" aria-label="Самостоятельно освоено навыков"></progress>
      ${btn('car-fold',folded?'Показать этапы':'Свернуть этапы',folded?'ChevronDown':'ChevronUp','plain','',`aria-controls="car-details" aria-expanded="${!folded}"`)}</div>
      <div id="car-details" ${folded?'hidden':''}>${pathView(plan,selected)}${stageView(plan,selected)}</div>`:
      `<div class="car-quick"><small>Примеры целей</small>${goalSuggestions(start).map(p=>btn('car-quick',p.role,'ArrowUpRight','car-choice',p.id)).join('')}</div>`}
    <div class="car-foot"><small>Учебная оценка. Не подтверждает квалификацию и не решает вопрос о переводе.</small>
      ${btn('car-info','Как считается прогресс','CircleHelp','plain')}</div>
    ${storageNote?`<small class="car-note">${e(storageNote)}</small>`:''}
  </section>`
}
function introduction(stage,skill,mentor){
  return `<div class="sk-drill car-study">
    <div class="learn-label">${i('BookOpenText',17)} Вымышленный пример · ${e(stage.role)}</div>
    <p class="sk-case">${e(skill.example)}</p>
    <h3>Как действовать</h3><p>${e(skill.focus)}</p>
    <h3>Как себя проверить</h3><p>${e(skill.check)}</p>
    <div class="row">${btn('car-practice','Решить задание','ArrowRight','primary',skill.id)}
      ${mentor?btn('car-lesson','К наставнику','GraduationCap','button',skill.id):''}</div>
    <small>В задании будут другие данные. Разбор примера не влияет на результат.</small>
  </div>`
}
function practiceView(a,result){
  const d=a.drill
  const assisted=result.helped||result.wrong
  const input=d.options?`<div class="sk-options">${d.options.map((option,n)=>
    `<button type="button" class="sk-answer ${a.miss===n?'wrong':''}" data-act="car-pick" data-value="${n}"><span>${'АБВГ'[n]}</span>${e(option)}</button>`).join('')}</div>`:
    `<form id="car-answer" autocomplete="off" class="car-answer">
      <label>Ответ целым числом<input name="answer" inputmode="numeric" pattern="[0-9]{1,5}" maxlength="5" required aria-describedby="car-question"></label>
      <button type="submit" class="primary">${i('Check',18)}Проверить</button></form>`
  return `<div class="sk-drill">
    <div class="learn-label">${i('GraduationCap',17)} Учебное задание · ${e(a.stage.role)}</div>
    <p class="sk-case">${e(d.scenario)}</p>
    <h3 id="car-question">${e(d.prompt)}</h3>
    ${assisted?`<div role="status" class="sk-guide" tabindex="-1">${i('Lightbulb',17)}<span>${result.wrong?'Попробуйте ещё раз. ':''}${e(d.hint)}</span></div>`:''}
    ${input}
    ${assisted?'<small>Это практика с поддержкой. После решения попробуйте новый пример самостоятельно.</small>':
      `<div class="car-help"><small>Для зачёта решите с первой попытки без подсказки.</small>${btn('car-hint','Подсказка','Lightbulb','plain')}</div>`}
  </div>`
}

export function installCareer({s,storage,render,modal,notice,openLesson,onSkill}){
  const cache=new Map()
  const account=s.account
  const scope=account?(/^[a-f0-9]{32}$/u.test(account.progressId)?account.progressId:'session')+':':''
  let active,selection
  let temporary=false,folded=false
  // В командном режиме маршрут живёт только в переданном хранилище сеанса.
  if(!storage&&!s.account)try{storage=globalThis.localStorage}catch{}
  if(!storage)temporary=true
  const node=selector=>globalThis.document?.querySelector(selector)
  const close=()=>node('#dialog')?.close()
  function current(){
    const start=careerStart(s.thread)
    if(!start||s.account!==account||account&&account.dept!==start.dept)return
    const key=careerKey+scope+start.id
    let data=cache.get(key)||empty()
    if(!temporary)try{
      data=recoverCareer(storage.getItem(key))
      cache.set(key,data)
    }catch{temporary=true}
    const plan=careerPlan(s,data.target,data.results)
    const stage=plan&&(selection?.key===key&&selection.target===data.target&&plan.stages.find(p=>p.id===selection.id)||plan.next||plan.goal)
    return {start,key,data,plan,stage}
  }
  function save({key,data},remove=false){
    if(remove)cache.delete(key)
    else cache.set(key,data)
    // После ошибки записи (например, из-за переполнения) удаление старой
    // записи всё ещё может быть доступно. Повторяем его при явном сбросе.
    if(!temporary||remove&&storage)try{
      if(remove)storage.removeItem(key)
      else storage.setItem(key,JSON.stringify(data))
    }catch{
      temporary=true
      notice?.(remove?'Браузер не смог удалить сохранённый маршрут.':'Маршрут сохранён только до закрытия вкладки.')
    }
  }
  function panel(){
    const ctx=current()
    if(!ctx)return ''
    return overview(ctx.start,ctx.plan,ctx.stage,temporary?'Сохранение недоступно. Маршрут останется только в этой вкладке.':
      s.account?'Цель и результаты маршрута хранятся до выхода из командного сеанса.':'',folded)
  }
  function redraw(focus){
    if(s.page&&s.page!=='skills')return
    const top=node('#content')?.scrollTop
    render()
    const content=node('#content')
    if(content&&top!=null)content.scrollTop=top
    if(focus){
      const el=node(focus)
      el?.focus({preventScroll:true})
      el?.scrollIntoView({block:'nearest'})
    }
  }
  function select(ctx,id){
    if(!ctx.plan?.stages.some(p=>p.id===id))return
    selection={key:ctx.key,target:ctx.data.target,id}
  }
  function goal(ctx,id){
    if(!roleById(id))return
    active=selection=null
    folded=false
    ctx.data.target=id
    save(ctx)
    close()
    redraw('[data-act="car-stage"][aria-pressed="true"]')
  }
  function change(field){
    if(field.form?.id!=='car-goal'||!['car-dept','car-target'].includes(field.id))return
    const start=careerStart(s.thread)
    if(!start||field.form.dataset.owner!==start.id)return
    const target=field.form.elements.target
    if(field.id==='car-dept')target.innerHTML=options(field.value,start.id)
    field.form.querySelector('#car-preview').textContent=preview(start.id,target.value)
  }
  function show(a,result){
    modal(a.skill.title,practiceView(a,result))
    if(a.drill.options)node('#dialog .sk-guide')?.focus()
  }
  function finish(a,event){
    active=null
    const {solo}=event
    onSkill?.({id:a.skill.id,title:a.skill.title,verified:true,...event})
    redraw()
    const plan=current()?.plan
    const next=plan?.next,upcoming=next?.skills.find(skill=>!skill.solo)
    modal(a.skill.title,`<div class="sk-drill">
      <div class="sk-response ok" role="status" tabindex="-1">
        <b>${solo?'Верно с первой попытки':'Верно с поддержкой'}</b>
        <p>${e(a.drill.explain)}</p></div>
      <p>${solo?'Самостоятельное решение учтено в карте.':'Для самостоятельного зачёта попробуйте другой пример. Прошлые достижения сохранены.'}</p>
      <div class="row">
        ${!solo?btn('car-practice','Другой пример','RefreshCw','primary',a.skill.id):
          next?.id===a.stage.id?btn('car-study','Следующий навык','ArrowRight','primary',upcoming.id):
          next?btn('car-stage','Дальше по маршруту','ArrowRight','primary',next.id):''}
        ${btn('car-stage','К маршруту','Route','button',a.stage.id)}
      </div></div>`)
    node('#dialog .sk-response')?.focus()
  }
  function answer(ctx,value,hint=false){
    const a=active
    if(!a||s.busy)return
    const previous=ctx.data.results[a.skill.id]
    if(a.thread!==s.thread||ctx.key!==a.key||ctx.data.target!==a.target||
      a.stage.id!==ctx.stage?.id||(previous?.solved||0)!==a.index){
      active=null
      close()
      redraw()
      return notice?.('Маршрут или задание изменилось. Откройте его заново.')
    }
    const d=a.drill
    if(!hint&&!(d.options?/^[0-3]$/:/^\d{1,5}$/).test(value))return
    const state=ctx.data.results[a.skill.id]??={solved:0,solo:0,wrong:false,helped:false}
    if(hint)state.helped=true
    else if(+value!==(d.options?d.correct:d.answer)){
      state.wrong=true
      if(d.options)a.miss=+value
    }else{
      const event={solo:!state.wrong&&!state.helped,helped:state.helped,missed:state.wrong}
      state.solved++
      if(event.solo)state.solo++
      state.wrong=state.helped=false
      save(ctx)
      return finish(a,event)
    }
    save(ctx)
    redraw()
    show(a,state)
  }
  function submit(form,data){
    const ctx=current()
    if(!ctx||s.busy)return
    if(form.id==='car-goal'&&form.dataset.owner===ctx.start.id&&roleById(data.target)?.dept===data.department){
      return goal(ctx,data.target)
    }
    if(form.id==='car-answer'&&active&&!active.drill.options)return answer(ctx,data.answer)
  }
  function action(act,value){
    const ctx=current()
    if(!ctx||s.busy)return
    if(act==='car-choose')return modal('Кем хотите стать?',goalForm(ctx.start,ctx.data.target))
    if(act==='car-quick')return goal(ctx,value)
    if(act==='car-info')return modal('Как считается прогресс',`<p>Выберите на линии должность, чтобы посмотреть нужные навыки. Пройдите разбор по кнопке «Освоить» или сразу откройте «Задание».</p>
      <p>В итог входят уникальные навыки для всех переходов. Навыки стартовой должности показаны отдельно. Если цель совпадает с текущей ролью, учитываем её навыки.</p>
      <p>Для зачёта решите учебную задачу с первой попытки без помощи. Засчитываются также самостоятельные решения из карты этой роли, самостоятельные повторы и проверенные самостоятельные задания по тому же навыку. Самопроверка и подсказки видны отдельно.</p>
      <p>Один верный ответ на маршруте не заменяет отдельный самостоятельный повтор через сутки.</p>
      <p>Маршрут учебный. Обязательные требования и реальные возможности роста уточняйте у руководителя. Выбор цели не меняет ваш профиль или доступ к материалам.</p>
      ${btn('close','Понятно','Check','primary')}`)
    if(act==='car-hint')return answer(ctx,null,true)
    if(act==='car-pick'&&active?.drill.options)return answer(ctx,value)
    if(!ctx.plan)return
    if(act==='car-fold'){
      folded=!folded
      return redraw('[data-act="car-fold"]')
    }
    if(act==='car-stage'){
      select(ctx,value)
      active=null
      close()
      return redraw('[data-act="car-stage"][aria-pressed="true"]')
    }
    const skill=ctx.stage.skills.find(item=>item.id===value)
    if(!skill)return
    select(ctx,ctx.stage.id)
    if(act==='car-study'){
      modal(skill.title,introduction(ctx.stage,skill,openLesson))
      node('#dialog .car-study [data-act="car-practice"]')?.focus()
      return
    }
    if(act==='car-lesson'){
      close()
      return openLesson?.(skill.title,'Учебная должность «'+ctx.stage.role+'». '+skill.task,skill.tool)
    }
    if(act==='car-practice'){
      const result=ctx.data.results[skill.id]||{}
      const index=result.solved||0
      if(index>=1_000_000)return notice?.('Все варианты задания пройдены.')
      const drill=careerDrill(s.thread,skill.id,index)
      if(!drill)return
      active={thread:s.thread,key:ctx.key,target:ctx.data.target,stage:ctx.stage,skill,drill,index}
      return show(active,result)
    }
  }
  function clear(remove=false){
    active=selection=null
    folded=false
    if(remove){
      const ctx=current()
      if(ctx)save(ctx,true)
    }
  }
  s.career={action,change,submit,clear,panel}
  return s.career
}
