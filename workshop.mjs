import {questions,composeAnswers,selectPaper,appendRule,textFor,updatePaper,destinations,placement,sizeLimit,surveyIssue,draftFor} from './instructions.mjs'
import { e,btn,describeIssue } from './views.mjs'
import {applicationPanel} from './instruction-view.mjs'
import { primary,group,note } from './teacher-tools.mjs'
import { vendors } from './teacher-guide.mjs'
import { guard } from './teacher-logic.mjs'
import { riskReason } from './privacy.mjs'
import { cases,modes,checklist,setupOptions,trials,testReply,experiments } from './workshop-core.mjs'
import { trainingSnapshot,restoreTraining,startTalk,startLab,makeTurn,endAt,finish,nextTraining,withPaper,transferPrompt,promptLab,measure } from './training.mjs'

const el=id=>document.getElementById('tc-ws-'+id)
const freshMetrics=()=>({input:'',output:'',seconds:'',cost:'',changes:'',total:null,cached:null,model:'',problem:''})
const samePrompt=lab=>!!lab.fromPaper||!['size','prompt'].includes(lab.type)
const hasWork=t=>t.text||t.external||t.turns.length&&t.turns.length<endAt(t)
const hasData=l=>l.dirty||l.slots.some(x=>x.answer||x.model||x.cost||x.seconds||x.output||x.input||x.changes)
export function installWorkshop({s,post,modal,copy,notice,trackProvider,draw,error,current,save,scope,vault}){
 let profiles={},ticket=null
 const key=v=>scope()+':work:'+v
 function state(){
  const {vendor,mode}=current()
  if(!profiles[vendor]){
   let raw
   if(s.prefs.history)try{raw=vault().getItem(key(vendor))}catch{}
   profiles[vendor]=restoreTraining(raw,s.thread.dept,mode,vendor)
   // Восстанавливаем только локальные даты для известных назначений этого профиля.
   const setup=profiles[vendor].setup
   setup.appliedAt={}
   if(raw)try{
    const dates=JSON.parse(raw)?.setup?.appliedAt
    for(const k of Object.keys(destinations)){
     const at=dates?.[k]
     if(Number.isSafeInteger(at)&&at>0&&at<=Date.now()&&!guard(textFor(setup,s.thread.role,k),sizeLimit))setup.appliedAt[k]=at
    }
   }catch{ /* Для повреждённого профиля остаются заводские значения. */ }
  }
  return profiles[vendor]
 }
 function persist(){
  const v=current().vendor
  if(s.prefs.history&&profiles[v])vault().setItem(key(v),JSON.stringify(trainingSnapshot(profiles[v])))
 }
 function reset(erase=false){
  ticket=null;profiles={}
  if(erase)for(const v of Object.keys(vendors))try{vault().removeItem(key(v))}catch{notice('Не удалось очистить сохранённые настройки.')}
 }
 function forgetRoom(){
  const w=state()
  w.room=crypto.randomUUID();w.last=[]
 }
 function resetTalk(mode,id){
  const w=state()
  if(hasWork(w.talk)&&!confirm('Начать новый диалог? Текущий черновик и незавершённые шаги не сохранятся.'))return false
  w.talk=startTalk(id,mode)
  return true
 }
 function resetLab(type,id){
  const w=state()
  if(hasData(w.lab)&&!confirm('Заменить текущий опыт? Тексты и введённые показатели будут очищены.'))return false
  w.lab={...startLab(current().vendor,id,type),rounds:w.lab.rounds}
  return true
 }
 function profileChanged(w){
  const x=w.setup
  x.profileDirty=true;x.results={};x.checks={};x.appliedAt={}
  w.testAnswer='';w.demo=false
 }
 function input(field){
  const w=state(),lab=w.lab,t=w.talk,key=field.dataset.tc.slice(3),v=field.value,x=lab.slots[lab.selected]
  if(current().pending)return
  const warn=document.getElementById('tc-warn')
  if(warn)warn.hidden=true
  if(key.startsWith('option-')){
   const k=key.slice(7)
   if(!Object.hasOwn(setupOptions,k)||!Object.hasOwn(setupOptions[k][1],v))return
   if(k==='space'){
    selectPaper(w,v,s.thread.role)
   }else if(w.setup[k]!==v){w.setup[k]=v;profileChanged(w)}
   return save()
  }
  if(key==='mode'||key==='case'){
   if(key==='mode'?Object.hasOwn(modes,v):Object.hasOwn(cases,v))resetTalk(key==='mode'?v:t.mode,key==='case'?v:t.id)
   return draw('ws-'+key,true)
  }
  if(key==='experiment'||key==='scenario'){
   if(key==='scenario'&&lab.fromPaper&&Object.hasOwn(cases,v)){
    if(resetLab('prompt',v))withPaper(w.lab,lab.fromPaper)
    return draw('ws-scenario',true)
   }
   if(key==='experiment'?Object.hasOwn(experiments,v):Object.hasOwn(cases,v))resetLab(key==='experiment'?v:lab.type,key==='scenario'?v:lab.id)
   return draw('ws-'+key,true)
  }
  if(['position','goalSkill','daily','hobby'].includes(key)){
   if(w.setup[key]!==v){w.setup[key]=v;profileChanged(w)}
   return save()
  }
  if(key==='draft'){
   updatePaper(w.setup,v);w.testAnswer='';w.demo=false
   if(el('length'))el('length').textContent=v.length+' / '+sizeLimit
   if(el('kind'))el('kind').textContent='Ваш текст'
   if(el('example'))el('example').hidden=!!v.trim()
   if(el('application'))el('application').outerHTML=applicationPanel(w.setup,current().vendor,s.thread.role)
   if(v&&guard(v,sizeLimit)&&warn){warn.hidden=false;warn.textContent=guard(v,sizeLimit)+' Этот вариант не будет сохранён.'}
   return save()
  }
  if(key==='test'){
   w.testAnswer=v
   if(el('res'))el('res').textContent=''
   return
  }
  if(key==='text'||key==='external'){t[key]=v;return}
  if(/^variant-[0-2]$/u.test(key)){
   const index=Number(key.at(-1)),slot=lab.slots[index]
   if(!slot||lab.selected===index)return
   if(slot.origin==='api'||slot.origin==='demo'||slot.stale)Object.assign(slot,freshMetrics())
   Object.assign(slot,{answer:v,origin:'manual',stale:false,problem:''})
   lab.dirty=true;lab.compared=false
   if(el('results'))el('results').textContent=''
   if(el('status-'+index))el('status-'+index).textContent=v.trim()?'Введено вручную':'Нет ответа'
   return
  }
  if(key==='prompt'){
   const master=samePrompt(lab)?lab.slots[0]:x
   if(master.prompt===v)return
   master.prompt=v
   for(const item of samePrompt(lab)?lab.slots:[x])if(item.answer)item.stale=true
   lab.slots.forEach((s,j)=>{if(s.stale&&el('status-'+j))el('status-'+j).textContent='Обновите ответ'})
   el('length').textContent='Запрос со сводкой · '+promptLab(lab,lab.selected).length+' знаков.'+(lab.slots.some(a=>a.stale)?' Вставьте новые ответы для изменённого запроса.':'')
  }else if(key==='answer'){
   const edited=x.origin==='api'||x.origin==='demo'||x.stale
   if(edited)Object.assign(x,freshMetrics())
   Object.assign(x,{answer:v,origin:'manual',stale:false,problem:''})
   if(el('status-'+lab.selected))el('status-'+lab.selected).textContent=v.trim()?'Введено вручную':'Нет ответа'
   if(edited){
    const at=field.selectionStart
    lab.compared=false;lab.dirty=true;draw('ws-answer',true)
    el('answer')?.setSelectionRange(at,at)
    return
   }
  }else if(key==='model'&&x.origin!=='api')x.model=v
  else if(key.startsWith('num-')){
   const name=key.slice(4)
   if(!['cost','input','output','seconds','changes'].includes(name)||field.readOnly)return
   x[name]=v
   if(!field.validity.valid)x[name]=null
  }else return
  lab.dirty=true;lab.compared=false
  if(el('results'))el('results').textContent=''
 }
 function payload(lab){
  if(lab.fromPaper)return null
  const {dept,role}=s.thread,{id,type,selected:index,slots}=lab,x=slots[index]
  if(x.v!=='chatgpt'||!['model','context','size','prompt'].includes(type))return null
  return {dept,role,mode:current().mode,id,type,index,prompt:(samePrompt(lab)?slots[0]:x).prompt.trim(),confirmed:true,online:true}
 }
 const enabled=()=>s.status.workshop&&s.status.online&&s.status.teacher&&s.status.model
 function preview(lab){
  const body=payload(lab)
  if(!enabled()||!body)return notice('Проверьте доступ к OpenAI и версию сервера.')
  if(guard(body.prompt,650))return error(guard(body.prompt,650))
  ticket={lab,body,key:scope(),model:s.status.model}
  modal('Один вызов OpenAI API',`<div class="tc tc-pop">
  ${note('Модель · '+ticket.model,'Возможны расходы. Лимит ответа — 850 токенов. Вход оплачивается отдельно. При успехе текущий ответ и показатели этого варианта будут заменены.','tc-warm')}
  <p>Проверьте инструкцию и сводку. Другие ответы и переписка не отправляются.</p>
  <pre>${e(promptLab(lab,lab.selected))}</pre>
  ${group(primary('ws-send','Подтвердить отправку','Send'),btn('close','Отмена','','tc-button'))}</div>`)
 }
 async function send(w,lab){
  const dialog=document.getElementById('dialog'),d=current(),item=ticket
  ticket=null
  if(!item||!dialog.open||!enabled()||item.key!==scope()||item.lab!==lab||s.status.model!==item.model||JSON.stringify(payload(lab))!==JSON.stringify(item.body))return notice('Проверьте настройки и отправку заново.')
  const x=lab.slots[item.body.index],start=performance.now()
  dialog.close()
  d.pending=true;w.pending=true;draw('',true)
  let result
  try{result=await post('lab',item.body)}catch{result={issue:'network'}}
  finally{d.pending=false;w.pending=false}
  if(d!==current()||item.key!==scope()||w!==state()||w.lab!==lab)return
  trackProvider(result)
  if(result?.provider==='openai'&&!guard(result.answer,1200)){
   const u=result.usage
   Object.assign(x,freshMetrics(),{origin:'api',answer:result.answer,model:item.model,input:u?.input??'',output:u?.output??'',cached:u?.cached,total:u?.tokens,stale:false,seconds:((performance.now()-start)/1000).toFixed(2),changes:0})
   lab.compared=false
  }else x.problem=(result?.issue==='private'?'Материал может быть закрытым. Запрос остановлен.':describeIssue(result?.issue||'service'))+' Автоматического повтора нет.'
  draw('ws-answer',true)
 }
 function action(act,val){
  const d=current(),w=state(),x=w.setup,t=w.talk,lab=w.lab
  if(d.pending)return notice('Дождитесь ответа на текущий запрос.')
  const role=s.thread.role,instruction=()=>textFor(x,role)
  if(act==='applied'||act==='unapply'){
   const applied=act==='applied'
   if(applied){
    const why=guard(instruction(),sizeLimit)
    if(why)return error(why)
    const target=x.space==='code'?'Codex':vendors[d.vendor]
    if(!confirm('Вы вручную применили текущий текст в '+target+'? Откроется новая серия проб. Портал не меняет настройки аккаунта.'))return
    x.appliedAt[x.space]=Date.now()
   }else delete x.appliedAt[x.space]
   delete x.checks[x.space]
   x.results={};w.testAnswer='';w.demo=false;w.trial=0
   return draw('ws-application',true)
  }
  if(act==='save-paper'||act==='revert-paper'){
   x.paperVersions??={}
   const saved=x.paperVersions[x.space],text=instruction()
   if(act==='save-paper'){
    const why=guard(text,sizeLimit)
    if(why)return error(why)
    if(saved?.text===text)return notice('Этот текст уже сохранён.')
    if(saved&&!confirm('Заменить предыдущую копию для раздела «'+destinations[x.space][0]+'»?'))return
    x.paperVersions[x.space]={text,at:Date.now()}
   }else{
    if(!saved||guard(saved.text,sizeLimit))return error('Копия недоступна.')
    if(saved.text===text)return notice('Сейчас используется тот же текст.')
    if(!confirm('Заменить текущий текст сохранённой копией? Несохранённые правки будут потеряны.'))return
    updatePaper(x,saved.text)
    delete x.checks[x.space]
    w.testAnswer='';w.demo=false
   }
   draw('ws-active',true)
   return notice(act==='save-paper'?'Копия доступна в этой вкладке.':'Текст восстановлен. Перепроверьте его на примере.')
  }
  if(act==='pair'){
   const text=instruction(),issue=guard(text,sizeLimit)
   if(issue)return error(issue)
   if(!resetLab('prompt',Object.hasOwn(cases,x.task)?x.task:t.id))return
   withPaper(w.lab,{text,key:x.space})
   d.tab='lab';return draw()
  }
  if(act==='pair-copy'&&lab.fromPaper&&/^[01]$/.test(val)){
   const issue=guard(lab.slots[0].prompt,650)
   return issue?error(issue):copy(promptLab(lab,Number(val)))
  }
  if(act==='pair-return'&&lab.fromPaper){
   d.tab='setup';selectPaper(w,lab.fromPaper.key,role);x.step=2
   return draw()
  }
  if(act==='dest'&&Object.hasOwn(destinations,val)){
   selectPaper(w,val,role);x.step=2;return draw('ws-active',true)
  }
  if(act==='stage'&&/^[0-3]$/u.test(val)){
   const stage=Number(val)
   if(stage===1&&surveyIssue(x)){x.step=0;draw();return error(surveyIssue(x))}
   if(stage===3&&guard(instruction(),sizeLimit)){x.step=2;draw();return error('Подготовьте инструкцию для проверки. '+guard(instruction(),sizeLimit))}
   if(stage===2&&!x.step&&!surveyIssue(x))return action('next','')
   x.draft=instruction();x.step=stage
   return draw()
  }
  if(act==='compose'){
   const fields=questions[x.space].map(([label,example],j)=>`<label class="tc-field"><b>${e(label)}</b><textarea id="tc-ws-part-${j}" maxlength="240" rows="2" placeholder="${e(example)}" autocomplete="off"></textarea></label>`).join('')
   return modal('Написать по вопросам · '+destinations[x.space][0],`<div class="tc tc-pop in-guided">
    <p>Ответьте на один или несколько вопросов. Ваши ответы дополнят только этот текст. Примеры в полях не попадут в него.</p>
    ${fields}<p id="tc-ws-guided-error" hidden role="alert"></p>
    ${group(primary('ws-insert','Добавить в текст','Plus',x.space),btn('close','Отмена','','tc-button'))}</div>`)
  }
  if(act==='insert'&&val===x.space&&el('guided-error')){
   const result=composeAnswers(x.space,instruction(),questions[x.space].map((_,j)=>el('part-'+j).value))
   if(result.error){
    const warning=el('guided-error')
    warning.hidden=false;warning.textContent=result.error
    return
   }
   updatePaper(x,result.text);w.testAnswer='';w.demo=false
   document.getElementById('dialog').close()
   draw('ws-draft',true)
   const field=el('draft')
   if(field){field.setSelectionRange(field.value.length,field.value.length);field.scrollTop=field.scrollHeight}
   return
  }
  if(act==='example'&&!instruction().trim()){
   const example=draftFor({...x,hobby:'',position:'Специалист',daily:'сверять данные двух отчётов',goalSkill:'находить расхождения',task:'stock',material:'table'},role,x.space)
   updatePaper(x,example)
   return draw('ws-draft',true)
  }
  if(act==='rule'&&/^[0-2]$/u.test(val)){
   const why=appendRule(x,role,Number(val))
   if(why)return error(why)
   w.testAnswer='';w.demo=false
   draw('ws-draft',true)
   const field=el('draft')
   if(field){field.setSelectionRange(field.value.length,field.value.length);field.scrollTop=field.scrollHeight}
   return
  }
  if(act==='download'){
   const text=instruction()
   if(guard(text,sizeLimit))return error(guard(text,sizeLimit))
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
   a.download='Happy-Mentor-'+d.vendor+'-'+x.space+'.txt'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return
  }
  if(act==='memory'){w.continued=!w.continued;forgetRoom();return draw('',true)}
  if(act.startsWith('pref-')){
   const k=act.slice(5)
   if(!Object.hasOwn(setupOptions,k)||!Object.hasOwn(setupOptions[k][1],val)||x[k]===val)return
   if(k==='space')selectPaper(w,val,role)
   else {x[k]=val;profileChanged(w)}
  }else if(act==='next'){
   if(!x.step){
    const why=surveyIssue(x)
    if(why)return error(why)
    if(x.profileDirty){
     x.results={};x.checks={};w.testAnswer='';w.demo=false;x.profileDirty=false
    }
   }
   x.draft=instruction()
   if(x.step===2&&guard(x.draft,sizeLimit))return error(guard(x.draft,sizeLimit))
   x.step=x.step===2?3:2
   return draw()
  }else if(act==='back'){x.step=x.step===3?2:0;return draw()}
  else if(act==='mark'&&/^[0-9]\|(done|missing|clear)$/u.test(val)){
   const [k,v]=val.split('|')
   if(v==='clear')delete x.marks[k]
   else x.marks[k]=v
   w.open=v==='clear'?Number(k):Array.from({length:10},(_,i)=>(i+1+Number(k))%10).find(n=>!x.marks[n])??Number(k)
   return draw('ws-item-'+w.open,true)
  }else if(act==='restore'){
   const original=draftFor(x,role,x.space)
   if(!original)return error('Заполните анкету, чтобы создать инструкцию по своим ответам.')
   if(instruction()&&instruction()!==original&&!confirm('Заменить только текст «'+destinations[x.space][0]+'» по анкете и сбросить его проверки?'))return
   delete x.papers[x.space];x.draft=original;x.results={};w.testAnswer='';w.demo=false
   delete x.appliedAt[x.space];delete x.checks[x.space]
  }else if(act==='trial'&&/^[0-2]$/u.test(val)){w.trial=Number(val);w.testAnswer='';w.demo=false}
  else if(act==='test-reply'){
   if(guard(w.testAnswer,1200))return error(guard(w.testAnswer,1200))
   x.results[w.trial]=testReply(w.trial,w.testAnswer)?'ok':'retry'
   return draw('ws-res',true)
  }else if(act==='demo')w.demo=true
  else if(act==='practice'){
   if(!resetTalk(w.useful||t.mode,Object.hasOwn(cases,x.task)?x.task:t.id))return
   d.tab='talk';return draw()
  }else if(act==='simulate'){
   x.draft=instruction()
   if(guard(x.draft,sizeLimit))return error(guard(x.draft,sizeLimit))
   const text=x.draft
   return modal('Предпросмотр · '+destinations[x.space][0],`<div class="hm"><p>Только предварительный просмотр. Аккаунт не подключён, запросы и списания отключены.</p>
    <p>${e(placement(x.space,d.vendor,checklist(d.vendor,x)))}</p><label>Текст инструкции<textarea rows="9" readonly>${e(text)}</textarea></label>
    <details><summary>Что получит помощник после согласования подключения</summary><p>Инструкции портала и выбранный текст. Доступ к переписке, справочнику, файлам и изменению кода потребует отдельных разрешений.</p></details>
    <p>Сейчас можно перенести этот текст вручную. Инструкции диалога не подтверждают изменения настроек аккаунта.</p>
    ${btn('close','К инструкции','ArrowLeft','button')}</div>`)
  }else if(act==='copy'){
   if(val==='instruction'){x.draft=instruction();if(guard(x.draft,sizeLimit))return error(guard(x.draft,sizeLimit))}
   if(val==='turn'&&guard(t.text,650))return error(guard(t.text,650))
   if(val==='lab'){
    const q=lab.slots[samePrompt(lab)?0:lab.selected].prompt
    if(guard(q,650))return error(guard(q,650))
   }
   const data={trial:trials[w.trial][1],instruction:x.draft,turn:transferPrompt(t),transfer:t.turns.at(-1)?.text,lab:promptLab(lab,lab.selected)}
   if(Object.hasOwn(data,val)&&data[val])return copy(data[val])
   return
  }else if(act==='hint'&&!['exam','check'].includes(t.mode))t.hint=true
  else if(act==='restart'){if(resetTalk(t.mode,t.id))return draw();return}
  else if(act==='turn'){
   const why=guard(t.text.trim(),650)||(t.external.trim()&&guard(t.external,1200))
   if(why)return error(why)
   const step=makeTurn(t)
   w.talk=nextTraining(t,step)
   if(!t.turns.length)w.versions=[...w.versions.slice(-5),{id:t.id,text:step.text,missed:step.missed}]
   const done=w.talk.turns.length===endAt(t)
   if(done)w.notes=[...w.notes.slice(-9),finish(w.talk)]
   return draw(done?'ws-review':'ws-next-turn',true)
  }else if(act==='useful')w.useful=t.mode
  else if(act==='forget'){
   if(!confirm('Очистить сводку тренажёра, версии запросов, текущий диалог и выбор полезного режима? План настройки и журнал проверок останутся.'))return
   w.notes=[];w.versions=[];w.useful='';w.talk=startTalk(Object.hasOwn(cases,x.task)?x.task:t.id);w.continued=false;forgetRoom()
  }else if(act==='slot'&&/^[0-2]$/u.test(val)&&lab.slots[Number(val)]){lab.selected=Number(val);return draw('ws-prompt',true)}
  else if(act==='sample'&&!lab.fromPaper){
   if(!resetLab(lab.type,lab.id))return
   for(const [k,item] of w.lab.slots.entries())Object.assign(item,{answer:k===0?cases[lab.id].weak:k===1?cases[lab.id].good:'',origin:k<2?'demo':''})
  }else if(act==='wipe')resetLab(lab.type,lab.id)
  else if(act==='api')return preview(lab)
  else if(act==='send')return send(w,lab)
  else if(act==='compare'){
   if(lab.slots.filter(v=>v.answer.trim()).length<2)return error(lab.fromPaper?'Вставьте оба ответа, полученных в отдельных диалогах.':'Для сравнения нужны хотя бы два ответа. Вставьте свои или нажмите «Загрузить два примера».')
   for(const [k,a] of lab.slots.entries()){
    if(!a.answer.trim())continue
    const issue=a.stale?'После изменения инструкции нужен новый ответ.':guard(a.answer,1200)||guard(lab.slots[samePrompt(lab)?0:k].prompt,650)||(a.model&&(riskReason(a.model)||/[<>\p{Cf}]|https?:|www\./iu.test(a.model))&&'Проверьте название модели.')||(['input','output','changes','seconds','cost'].some(key=>a[key]===null)&&'Проверьте числовые показатели.')
    if(issue)return error('Вариант '+(k+1)+'. '+issue)
   }
   if(!lab.compared)lab.rounds=[...lab.rounds.slice(-7),{type:lab.type,id:lab.id,at:Date.now(),scores:measure(lab).map(r=>r?.report.count??null),demo:lab.slots.some(a=>a.origin==='demo')}]
   lab.compared=true;return draw('ws-results',true)
  }else return
  draw('',true)
 }
 return {state,action,input,reset,persist,forgetRoom}
}
