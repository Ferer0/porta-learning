import {localFetch as fetch} from './browser.mjs'
import {portalTip} from './portal-help.mjs'
import { versions } from './versions.mjs'
import { installSchool,schoolRoute } from './school.mjs'
import {routeTarget} from './instructions.mjs'
import { installTeacher } from './teacher.mjs'
import { installAcademy } from './ai-academy.mjs'
import {beginPortal} from './portal-api.mjs'
import {adminPage,syncAdmin} from './admin.mjs'
import {boardPage,syncBoard} from './board-next.mjs'
import {coursePage,syncCourse} from './course.mjs'
import {signalPage,syncSignals} from './signals.mjs'
import {portalPage,syncPortal} from './portal-pages.mjs'
import { draftBook } from './drafts.mjs'
import { installRooms } from './rooms.mjs'
import { installField } from './field.mjs'
import { installPilot, reviewer } from './pilot.mjs'
import { dataPath, installRoutes } from './routes.mjs'
import { caseKnowledge } from './casebook.mjs'
import { installRecall, memoryPage } from './recall.mjs'
import { installFeedback } from './feedback.mjs'
import { installUsage, usagePage } from './usage.mjs'
import { installGrowth, supportLevel } from './growth.mjs'
import { installSkills, skillMap } from './skill-map.mjs'
import { installLearning } from './learn.mjs'
import { installCareer } from './career.mjs'
import { installSimulator } from './simulator.mjs'
import { installMastery } from './mastery.mjs'
import { installPersonal } from './personal.mjs'
import { experienceDetails } from './experience-ui.mjs'
import { learnPage } from './learn-view.mjs'
import { installWork, workPage } from './work.mjs'
import { installIdeas, ideasPage } from './ideas.mjs'
import { installCapture } from './capture.mjs'
import { installStudio } from './studio.mjs'
import { installPlayback } from './playback.mjs'
import { slidesFor } from './answer.mjs'
import { roleProfile } from './profile.mjs'
import { briefDialog, briefExample, briefPlan, briefSource } from './brief.mjs'
import { localReview, normalizeBriefText } from './review-local.mjs'
import { briefIntent, copyResponse, restoreRevision, trimThread } from './revision.mjs'
import { installRevision } from './revision-controller.mjs'
import { formatIntent, modelResult } from './explain.mjs'
import { installVoice } from './voice.mjs'
import { installGraph } from './graph.mjs'
import { installMemos } from './memos.mjs'
import { installConnections } from './connections.mjs'
import { preferences, prefsKey, settingsPanel, roleChoices, deptChoices } from './settings.mjs'
import { branchNodes, askBranch } from './branches.mjs'
import * as view from './views.mjs'
import { e, btn, tool } from './views.mjs'
import { tutor, findDept, findApp, getTopic, bookmarkIntent } from './mentor.mjs'
import { asksForDocument, topicHistory } from './dialogue.mjs'
import { makeContribution, toKnowledge } from './contributions.mjs'
import { riskReason } from './privacy.mjs'
import { categories, parseProfile, key, id, newThread, restore, insertNote } from './pocket.mjs'

import {routeFor} from './task-route.mjs'
import {installHub} from './hub.mjs'
const serverMode = true
const $=q=>document.querySelector(q)
const dialog=$('#dialog')
const shell=$('#shell')
const session=await beginPortal(shell)
const account=session.account
const drafts=draftBook()
const scoped=()=>session.storage||localStorage
let raw
try {raw=scoped().getItem(key)}catch{}
const state=restore(raw)
if(account){
  if(!raw||state.profile.dept!==account.dept)state.profile=parseProfile({dept:account.dept,role:session.portal.actor.role})
  state.threads=state.threads.filter(t=>t.dept===account.dept)
}
const preference=key+':online-model'
let selectedModel=''
if(serverMode)try{selectedModel=scoped().getItem(preference)||''}catch{}
let savedPreferences
try{savedPreferences=scoped().getItem(prefsKey)}catch{}
const prefs=preferences(savedPreferences)
const s={
  portal:session.portal,state,prefs,account,thread:(prefs.resume&&prefs.history?state.threads.find(t=>t.id===state.current):null)??newThread(state.profile),
  status:{local:!serverMode,model:'',bridge:false,online:false},page:'chat',
  records:[],extra:[],busy:false,previews:new Map(),
}
s.portal.ask=question=>openConnection({name:'Порта',question})
s.portal.notice=notice
document.querySelector('.skip')?.addEventListener('click',ev=>{ev.preventDefault();$('#content')?.focus()})
const context={s,storage:session.storage,modal,notice,persist,render,copy,openBranch,openConnection,contribute,serverMode,post:(...args)=>post(...args)}
const growth=installGrowth(context)
const usage=installUsage(context)
const recall=installRecall({...context,openThread,remember})
const pilot=installPilot({...context,redraw,openThread,records,refresh,remember})
pilot.reset()
const routes=installRoutes(context)
const feedback=installFeedback({...context,remember,redraw,onWrong:pilot.wrong})
const skills=installSkills({...context,growth,onTransfer:pilot.onTransfer})
const personal=installPersonal(context)
const learning=installLearning({...context,growth,trackProvider,releaseMedia,onSkill,
  reviewWork:row=>work.fromLesson(row),openMemo:message=>memos.fromLesson(message),saveStep:message=>notice(saveAnswer(message))})
const openLesson=(...args)=>learning.begin(...args)
const academy=installAcademy({...context,openLesson})
const school=installSchool(context)
const teacher=installTeacher({...context,openLesson,startImport:learning.startImport,trackProvider})
const mastery=installMastery({...context,openLesson,onProgress:skillProgress})
function onSkill(event){
  mastery.record(event)
  skillProgress(event)
}
function skillProgress(event){
  personal.progress(event)
  s.field?.progress(event)
}
const career=installCareer({...context,openLesson,onSkill})
const simulator=installSimulator({...context,onSkill})
const ideas=installIdeas(context)
const work=installWork({...context,growth,trackProvider,onSkill})
const voice=installVoice(context)
const playback=installPlayback({...context,stopVoice:()=>voice.stop()})
const stopVoice=()=>{voice.stop();playback.stop()}
const studio=installStudio({...context,getSlides:n=>slidesFor(s.thread.messages[n]),stopVoice})
const capture=installCapture({...context,stopVoice,sendCapture})
const revisions=installRevision({...context,remember,goChat,stopVoice,trackProvider,briefOpen,sendMaterial,growth})
const rooms=installRooms(context)
const shift=installField({...context,openThread,remember,pilot,mastery,action,refresh})
function releaseMedia(){
  voice.stop()
  capture.stop()
  playback.clear()
  studio.stop()
  for(const entry of s.previews.values())URL.revokeObjectURL(entry.url)
  s.previews.clear()
}
const graph=installGraph(context)
const memos=installMemos(context)
const hub=installHub({...context,action,briefOpen,memos,school,academy})
let lastRoute=''
const connections=installConnections(context)
let timer,sessionRequest=0
function notice(text) {
  const toast=$('#toast')
  const host=dialog.open?dialog:document.body
  if(toast.parentElement!==host)host.append(toast)
  toast.textContent=text
  clearTimeout(timer)
  timer=setTimeout(()=>{toast.textContent=''},4400)
}
dialog.addEventListener('close',()=>document.body.append($('#toast')))
function persist(){
  if(!s.thread.study&&!s.thread.branch)state.profile=parseProfile(s.thread)
  state.current=prefs.history&&s.thread.messages.length?s.thread.id:''
  try{scoped().setItem(key,JSON.stringify(state,(name,value)=>name==='ticket'||name==='transcript'?undefined:value))}
  catch{notice('Не удалось сохранить данные. До закрытия вкладки можно продолжать работу.')}
}
function remember(){
  trimThread(s.thread)
  if(prefs.history)state.threads=[s.thread,...state.threads.filter(t=>t.id!==s.thread.id)].slice(0,30)
  persist()
}
function modal(title,body){
  stopVoice()
  document.body.append($('#toast'))
  dialog.innerHTML=`<div class="between dialog-title"><h2 id="modal-heading">${e(title)}</h2>${tool('close','Закрыть','X')}</div>${body}`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  const preferred=dialog.querySelector('[data-initial-focus]')
  ;(preferred||dialog.querySelector('input:not([type="checkbox"],[type="radio"],[type="hidden"]),textarea'))?.focus()
}
const post=async(path,payload)=>{
  const response=await fetch('./api/v1/'+path,{method:'POST',headers:{'Content-Type':'application/json',...usage.headers(path),...session.headers},body:JSON.stringify(payload),signal:AbortSignal.timeout(path==='attachment'?72000:38000)})
  if(response.status===401&&account){session.lock();throw Error('Сеанс завершён.')}
  if(response.status===202)return {}
  if(path==='proof'&&!response.ok)throw Object.assign(Error('Проверьте доступ к проверке навыков и версию сервера.'),{status:response.status})
  if(path==='rooms'&&!response.ok)throw Object.assign(Error(({400:'Проверьте поля и размер данных.',403:'Нет доступа к этому пространству.',409:'В пространстве появились изменения. Обновите его перед продолжением.'})[response.status]||'Пространство временно недоступно.'),{status:response.status})
  if(path==='field'&&!response.ok)throw Object.assign(Error(response.status===409?'Запись изменилась. Обновите карточку и сверьте прогресс.':response.status===403?'Нет доступа к этой передаче. Проверьте профиль и срок.':'Не удалось сохранить. Проверьте данные и подключение к серверу.'),{status:response.status})
  if(!response.ok&&['brief','brief-step','attachment','speak','work-review'].includes(path))throw Error(response.status===413?'Материал слишком большой. Попробуйте меньший фрагмент.':path==='speak'?'Разрешение на озвучку истекло. Выберите голос устройства.':'Не удалось разобрать материал. Проверьте формат и уберите личные данные. Если запрос уже ушёл в OpenAI, возможны расходы.')
  if(!response.ok) throw Error(({403:'Нет разрешения для этого действия. Проверьте права и подтверждение.',409:'Запись уже рассмотрена или требуется другой эксперт. Обновите список.',422:'Проверьте текст сообщения.',429:'Слишком много запросов. Повторите через минуту.'})[response.status]||'Портал не ответил. Проверьте подключение и повторите попытку.')
  return response.json()
}
function records(rows){
  s.records=rows.filter(r=>r.dept===s.thread.dept&&(reviewer(s)||r.status==='published'))
  s.extra=[...toKnowledge(s.records,s.thread.dept),...caseKnowledge(s.decisions,s.thread.dept,s.thread.role),
    ...(s.external||[]).filter(k=>k.dept===s.thread.dept&&k.expires>Date.now())]
}
async function checkLessonSource(id){
  if(!serverMode||!s.learn.managed(id))return true
  const thread=s.thread
  const req=++sessionRequest
  const info=await post('session',parseProfile(thread))
  if(req!==sessionRequest||s.thread!==thread)return false
  s.decisions=info.decisions||[]
  s.external=info.external?.cards||[]
  s.externalError=info.external?.unavailable
  records(info.records)
  if(id?s.learn.recent().some(r=>r.id===id):s.learn.current().active)return true
  notice('Источник изменился или недоступен. Сверьтесь с новой версией в памяти отдела.')
  render()
  return false
}
async function refresh(){
  const req=++sessionRequest
  if(!serverMode){records(state.records);return}
  try{
    const info=await post('session',parseProfile(s.thread))
    if(req!==sessionRequest)return
    s.fieldUnavailable=false
    s.status.release=info.release
    const newLearn=s.status.learn!==info.learn||s.status.model!==info.model
    s.status.memoReview=info.memoReview===true
    s.status.teacher=info.teacher===true
    s.status.proof=info.proof===true
    s.status.workshop=info.workshop===true
    s.status.learn=info.learn===true
    s.access=info.access
    s.decisions=info.decisions||[]
    s.external=info.external?.cards||[]
    s.externalError=info.external?.unavailable
    records(info.records)
    // Если процесс 0.6 ещё запущен, его привычные функции работают до перезапуска.
    // Данные о затратах не имитируем. Старый сервер не умеет их учитывать.
    s.status.legacy=info.version===4&&!info.release
    s.status.version=info.version>=4?info.version:0
    s.status.revision=info.revision===true
    s.status.workReview=info.workReview===true
    s.status.trends=info.trends===true
    s.teamCounts={dept:s.thread.dept,counts:info.counts||{}}
    s.status.sound=!!info.sound
    s.status.model=s.status.version?info.model:''
    s.status.bridge=info.bridge
    s.status.online=s.status.version>=4 && !!info.model && selectedModel===info.model
    capture.sync()
    if(s.page==='shift'||s.page==='ideas'||s.page==='chat'||s.page==='share'&&['0.10','0.11','0.12','0.13','0.14','0.17','0.18','0.19'].includes(info.release)){
      await pilot.load()
      if(req!==sessionRequest)return
    }
    if(s.page==='shift')await shift.sync(false)
    if(req!==sessionRequest)return
    const foot=$('.fineprint')
    if(foot)foot.textContent=view.chatFoot(s)
    const updateMemory=s.page==='memory'&&!document.activeElement?.closest('#recall-search')
    const updateWork=s.page==='work'&&!s.busy&&!$('#wk-form')?.elements.online?.checked&&document.activeElement?.tagName!=='TEXTAREA'
    const updateLearn=s.page==='learn'&&!s.busy&&(s.learn.current().error||newLearn&&!document.activeElement?.closest('.ln form'))
    if(s.page==='shift'&&!document.activeElement?.closest('.fd form')||['share','apps','ideas'].includes(s.page)||updateMemory||updateWork||updateLearn||s.page==='teacher'&&!document.activeElement?.closest('.tc'))render()
    else if(!s.busy&&s.page==='chat'&&(s.experts.mine.some(q=>q.thread===s.thread.id)||s.thread.messages.some(m=>m.source?.kind==='team'||m.source?.casebook)||
      !s.thread.messages.length&&s.extra.length&&recall.latestPin()))redraw()
    else if($('#shell header'))$('#shell header').outerHTML=view.header(s)
  }catch{if(req===sessionRequest){s.fieldUnavailable=true;notice('Сервер недоступен. Перезапустите портал.')}}
}
function searchMenu(field){
  const area=field.closest('.nav-scroll'),q=field.value.trim().toLowerCase().replaceAll('ё','е')
  let found=0
  for(const group of area.querySelectorAll('.nav-group')){
    let any=false
    for(const a of group.querySelectorAll('a')){
      if(a.classList.contains('nav-child')&&!a.dataset.initial)a.dataset.initial=a.hidden?'hidden':'visible'
      a.hidden=(!q&&a.dataset.initial==='hidden')||!(a.textContent+' '+a.dataset.find).toLowerCase().replaceAll('ё','е').includes(q)
      if(!a.hidden){found++;any=true}
    }
    group.hidden=!any
  }
  area.querySelector('.nav-empty').hidden=!!found
  area.classList.toggle('filtered',!!q)
  area.scrollTop=0
}
function render(){
  const railScroll=$('.nav-scroll')?.scrollTop||0

  drafts.capture($('#question'))
  document.body.classList.toggle('large-type',prefs.large)
  s.page=schoolRoute(location.hash)?'school':view.navigation.some(n=>n[0]===location.hash.slice(1))?location.hash.slice(1):'chat'
  const direct=routeTarget(location.hash),sub=direct?'setup':location.hash.slice(1)
  if(['setup','proof','guide','cost','create','talk','lab'].includes(sub))s.page='teacher'
  if(s.page==='teacher'&&lastRoute!==location.hash)teacher.openTab(sub==='teacher'?'home':sub,direct)
  lastRoute=location.hash
  teacher.prepare()
  hub.cancel()
  shell.innerHTML=`<aside class="sidebar">${view.side(s.page==='teacher'?{...s,page:sub}:s)}</aside><button data-act="menu" class="shade" aria-label="Закрыть меню"></button>
  <div class="space">${view.header(s,sub)}<main data-route="${e(sub)}" tabindex="-1" id="content" class="page-${s.page}">${['skills','work','school'].includes(s.page)?'<div class="pn-day pn-banner"><a href="#course">Учебное ТЗ · решить и подтвердить через семь дней →</a></div>':s.page==="ideas"?'<div class="pn-day pn-banner"><a href="#signals">Повторы, пробелы в ТЗ и решения отдела →</a></div>':""}${hub.before(s.page)}${({admin:adminPage,course:coursePage,signals:signalPage,office:boardPage,reports:portalPage,workspace:portalPage,books:portalPage,projects:()=>"",cabinet:()=>"",chat:view.chat,school:school.page,teacher:teacher.page,ai:academy.page,rooms:rooms.page,shift:shift.page,learn:learnPage,apps:view.apps,share:view.expertise,notes:view.notes,work:workPage,skills:skillMap,ideas:ideasPage,memory:memoryPage,usage:usagePage})[s.page](s)}</main></div>`
  const rail=$('.nav-scroll')
  rail.scrollTop=railScroll
  const active=rail.querySelector('a[aria-current]')
  if(active&&rail.clientHeight){
    const viewport=rail.getBoundingClientRect(),at=active.getBoundingClientRect()
    if(at.top<viewport.top+43||at.bottom>viewport.bottom-5)rail.scrollTop+=at.top-viewport.top-rail.clientHeight/2
  }
  drafts.bind($('#question'),s.thread.id)
  voice.sync()
  capture.sync()
  studio.sync()
  playback.sync()
  const log=$('#transcript')
  if(log){
    const request=s.experts.focusQuestion&&document.getElementById('xp-question-'+s.experts.focusQuestion)
    const last=Array.from(log.children).findLast(node=>!node.classList.contains('xp-status'))
    if(request&&log.contains(request)){
      s.experts.focusQuestion=null
      request.focus({preventScroll:true})
      request.scrollIntoView({block:'nearest'})
    }else if(last && last.classList.contains('from-tutor')){
      const top=last.getBoundingClientRect().top-log.getBoundingClientRect().top
      log.scrollTop=Math.max(0,top-16)
    }else log.scrollTop=last?.classList.contains('branch-ref')?0:log.scrollHeight
  }
  usage.sync()
  rooms.afterRender()
  hub.sync()
  if(s.page==='admin')syncAdmin(s)
  if(s.page==='office')syncBoard(s)
  if(s.page==='signals')syncSignals(s)
  if(s.page==='course')syncCourse()
  syncPortal(s)
  document.title=`${view.screenTitle(s.page,sub)} · Порта`
}
function resizeDraft(field){
  if(!field||CSS.supports('field-sizing','content'))return
  field.rows=1
  field.rows=Math.min(6,Math.ceil(field.scrollHeight/parseFloat(getComputedStyle(field).lineHeight)))
}
function goChat(){
  if(dialog.open)dialog.close()
  shell.classList.remove('drawer')
  if(location.hash!=='#chat')history.pushState(null,'','#chat')
  render()
}
function openThread(t,keepPage=false,focusQuestion=null){
  learning.flush()
  if(t&&(t.dept!==s.thread.dept||t.role!==s.thread.role)){
    career.clear()
    simulator.clear()
  }
  releaseMedia()
  if(!t)return
  work.clear()
  s.ideas.tab='open'
  s.teamCounts=null
  s.thread=t
  pilot.reset()
  s.experts.focusQuestion=focusQuestion
  records(serverMode?[]:state.records)
  persist()
  if(keepPage&&s.page!=='chat'){dialog.close();shell.classList.remove('drawer');render()}
  else goChat()
  refresh()
}
function openBranch(nodes){
  const t=newThread(state.profile)
  t.branch=nodes.map(n=>n.id)
  openThread(t)
  $('#question')?.focus()
}
function openConnection({name,app,question}){
  const t=newThread(s.thread)
  if(s.thread.study)t.study=true
  if(findApp(app))t.app=app
  openThread(t)
  const field=$('#question')
  field.value=question
  resizeDraft(field)
  field.focus()
  notice('Черновик из «'+name+'». Проверьте текст перед отправкой.')
}
function saveAnswer(m,typed=''){
  const text=typed||m?.text
  if(!text)return 'Пока нет ответа для сохранения. Укажите текст после слов «Перенеси в закладки».'
  const category=/^команда|ctrl\+|alt\+|shift\+/i.test(text)?categories[0]:/^настройк/i.test(text)?categories[2]:categories[1]
  const title=(!typed&&(m?.guide?.title||m?.source?.title))||text.split('\n')[0]
  const parentId=branchNodes(s).find(n=>n.id===s.thread.focusId)?.id??branchNodes(s)[0]?.id
  const ok=insertNote(state,{text,title:title.slice(0,100),category,parentId})
  if(ok){
    const note=state.notes.find(n=>n.text===text.trim())
    if(note){
      const fingerprint=JSON.stringify(note)
      s.portal.lastNote={note,undo:()=>{
        if(state.notes.some(x=>x.parentId===note.id)||!state.notes.some(x=>JSON.stringify(x)===fingerprint))return notice('Запись уже изменилась. Откройте её в подсказках.')
        state.notes=state.notes.filter(x=>x.id!==note.id)
        if(s.thread.branch)s.thread.branch=s.thread.branch.filter(n=>n!==note.id)
        delete s.portal.lastNote
        persist();render();notice('Сохранение отменено')
      }}
      queueMicrotask(()=>syncPortal(s))
    }
  }
  if(ok)Object.assign(s.graph,{focus:parentId||'',query:'',category:''})
  if(ok&&parentId&&s.thread.branch.length<200){
    const added=state.notes.find(n=>n.parentId===parentId&&n.text===text.trim())
    if(added)s.thread.branch.push(added.id)
  }
  persist()
  return ok?'Сохранено в закладках.':'Такая запись уже есть в закладках.'
}
function trackProvider(result){
  if(result.provider==='openai')s.status.connection='ok'
  if(result.fallback){
    s.status.connection=result.issue==='budget'?'limited':'error'
    s.status.issue=result.issue
  }
}
function briefOpen(draft=''){
  if(s.thread.branch)return notice('Разбор ТЗ доступен в обычном чате.')
  modal('Доработать ТЗ',briefDialog(s,draft))
}
async function sendCapture({question,attachment,preview,online}){
  return sendMaterial({question,attachment,preview,online})
}
async function sendMaterial({question,attachment,preview,online,brief=false}){
  if(s.busy||!question?.trim()||brief&&s.thread.branch)return false
  question=question.trim()
  const reason=riskReason(question)
  if(reason||question.length>(brief?8000:1024)){notice(reason||'Проверьте длину текста.');return false}
  const t=s.thread, payload={...parseProfile(t),question}
  if(online&&(t.branch||!s.status.online||s.status.version<4||brief&&!s.status.revision)){
    notice('Режим изменился. Материал не отправлен.')
    return false
  }
  const flags=brief?{brief:true}:{media:attachment.kind}
  const user={role:'user',text:question,...flags}
  const localAnswer=()=>{
    if(brief){
      const clean={...payload,question:normalizeBriefText(question)}
      const source=briefSource(clean),guide={...briefPlan(clean),clarify:''}
      const revision=localReview(payload,guide)
      return {...modelResult(guide),revision,provider:'local',...(source?{source:{id:source.id,title:source.title,kind:source.kind}}:{})}
    }
    const result=t.branch?askBranch(s,question):tutor(payload,s.extra)
    if(result.missing){
      const hints={
        photo:'Опишите, что видно на фото и с чем это нужно сверить. Например, укажите, какие размеры стоят на бирке и в описании.',
        screen:'Назовите открытый раздел, последнее действие и что ожидали увидеть. Текст сообщения можно переписать без личных данных.',
        video:'Опишите действия до и после затруднения. На каком шаге результат отличается от ожидаемого?',
        voice:'Напишите, что произошло и какого результата вы ждали. Одного или двух предложений достаточно.'
      }
      return {text:hints[attachment.kind]||'Уточните, что произошло и какого результата вы ждали.',provider:'local',note:true}
    }
    return result
  }
  let result
  let localPlan
  try{
    if(brief)localPlan=localAnswer()
    if(!online)result=localPlan||localAnswer()
  }catch{notice('Проверьте текст. Уберите скрытые символы и личные данные. Материал не отправлен.');return false}
  stopVoice()
  s.busy=true
  delete t.coach
  s.pending=brief?'Проверяю условия, собираю вопросы и план…':attachment.kind==='voice'?'Распознаю речь и готовлю объяснение…':'Разбираю изображение и ваш вопрос…'
  if(preview){
    while(s.previews.size>=4){
      const [old,entry]=s.previews.entries().next().value
      URL.revokeObjectURL(entry.url)
      s.previews.delete(old)
    }
    s.previews.set(user,preview)
  }
  const sourceDraft=$('#question')?.value?.trim()
  if(brief&&sourceDraft&&(sourceDraft===question||briefIntent(sourceDraft)?.question===question))
    drafts.sent($('#question'),t.id,sourceDraft)
  t.messages.push(user)
  goChat()
  try{
    if(online)result=await post(brief?'brief':'attachment',{...payload,...(brief?{revise:true}:{attachment}),online:true,confirmed:true})
    if(!brief&&result.fallback)result.note=true
    trackProvider(result)
  }catch(err){
    result=brief?{...localPlan,issue:'network',fallback:true}:
      {text:'Вложение не удалось разобрать. Попробуйте описать ситуацию в сообщении.',provider:'local',note:true,fallback:true,issue:'network'}
    notice(err.name==='TimeoutError'?'Ожидание истекло. Запрос мог быть оплачен.':err.message)
  }finally{s.busy=false;s.pending=''}
  if(brief){
    const uid=id()
    if(result.revision?.suggestions)result.revision.suggestions=[...new Set([...result.revision.suggestions,...localPlan.revision.suggestions])].slice(0,8)
    result.revision=restoreRevision({...result.revision,uid,gapHints:true},result.guide)||
      restoreRevision({...localPlan.revision,uid,gapHints:true},result.guide)
  }
  t.context=result.context||newThread(t).context
  t.messages.push({role:'assistant',...result,...flags,outline:true,privateSource:true})
  if(brief)ideas.observe(t.messages.at(-1),question)
  remember()
  render()
  return true
}
async function send(input,lesson=false,{local=false,cell}={}) {
  if(s.busy)return
  const question=input?.trim()
  if(!question){$('#question')?.focus();return}
  const risk=riskReason(question)
  if(risk){notice(risk);return}
  stopVoice()
  const t=s.thread
  const online=!local&&!t.branch&&s.status.online
  const help=!lesson&&!local&&!t.branch&&!t.coach&&!t.app&&portalTip(question)
  const intent=help?null:bookmarkIntent(question)
  if(!help&&!lesson&&!local&&!t.branch&&intent===null){
    if(recall.route(question)){
      if($('#question')){$('#question').value='';resizeDraft($('#question'))}
      return
    }
    if(work.route(question)||!formatIntent(question)&&await revisions.route(question))return
  }
  if(question.length>1024){notice('Сократите вопрос до 1 024 символов или выберите «ТЗ».');return}
  const lastReply=t.messages.at(-1)
  const excludedId=t.excludedId||(lastReply?.feedback==='wrong'?lastReply.source?.id:'')
  const params={question,...(excludedId?{excludedId}:{}),level:supportLevel(s,'role'),mode:t.mode,dept:t.dept,role:t.role,app:t.app,context:t.context,lesson,pace:personal.pace(prefs.pace),practice:prefs.practice}
  const remind=!lesson && !t.branch && asksForDocument(question,t.context.topic)
  const history=excludedId?[]:remind?topicHistory(t,false):online&&prefs.context?topicHistory(t):[]
  const user={role:'user',text:question}
  const previous=t.messages.findLast(m=>m.role==='assistant'&&!m.note&&!m.missing)
  const format=!help&&!t.branch&&!local&&!lesson&&formatIntent(question)
  if(format&&previous&&!previous.branchCell){
    const value=String(t.messages.indexOf(previous))
    const button=$(`[data-act="${format}"][data-value="${value}"]`)
    if(button){
      if($('#question')){$('#question').value='';resizeDraft($('#question'))}
      if(button.getAttribute('aria-expanded')!=='true')await action(format,value)
      else button.scrollIntoView({block:'center'})
      if(format==='audio-show')await action('audio-play',value)
      return
    }
  }
  s.busy=true
  if(intent===null)delete t.coach
  drafts.sent($('#question'),t.id,question)
  t.messages.push(user)
  goChat()
  try{
    let result
    if(help)result=help
    else if(t.branch&&(cell!==undefined||intent===null))result=askBranch(s,question,cell)
    else if(intent!==null)result={text:saveAnswer(previous,intent),note:true}
    else if(remind)result=tutor(params,s.extra,history)
    else if(serverMode&&s.status.version>=4)result=await post('chat',{...params,online,history})
    else result=tutor(params,s.extra)
    if(result.missing&&!result.obstacle&&!result.privateSource&&!result.general&&!result.fallback&&!result.source&&result.provider!=='openai'&&result.text?.includes('не нашёл подтверждённого ответа. Начните с одного примера.')){
      const route=routeFor(question)
      if(route)result.text=result.text.split(' Начните с одного примера.')[0]+'\n\nУчебный вариант\n'+route[0]+'\n\nСамопроверка\n'+route[1]+'\n\nЧто у вас получилось на первом примере?'
    }
    if(local&&result.missing)result.privateSource=true
    result.outline=prefs.pace==='outline'||prefs.pace==='auto'&&t.mode==='pro'
    trackProvider(result)
    if(result.provider==='openai'&&!result.general)user.provider='openai'
    if(result.context){t.context=result.context;delete t.excludedId}
    if(result.source?.id&&result.source.id===params.context?.topic&&intent===null&&!lesson)
      result.sameTask=true
    t.messages.push({role:'assistant',...result})
    if(!help&&intent===null&&!t.branch)recall.observe(result)
    if(!help&&!local&&intent===null&&!lesson&&!t.branch){
      ideas.observe(t.messages.at(-1),question)
      if(result.needsHelp)personal.trouble(result.source?.title)
      if(result.needsHelp&&getTopic(result.source?.id,t.dept)?.dept===t.dept)growth.help('role')
    }
    remember()
  }catch(err){
    t.messages.pop()
    notice(err.name==='TimeoutError'?'Время ожидания истекло. Попробуйте ещё раз.':err.message)
  }finally{
    s.busy=false
    render()
    if(t===s.thread&&!t.messages.includes(user)&&$('#question')&&!$('#question').value){
      $('#question').value=question
      resizeDraft($('#question'))
    }
    if(matchMedia('(pointer:fine)').matches)$('#question')?.focus()
  }
}
function settings(tab='guide'){
  modal('Настройки портала',settingsPanel(s,tab))
}
function keepPrefs(){
  try{scoped().setItem(prefsKey,JSON.stringify(prefs))}catch{notice('Настройки действуют только в этой вкладке.')}
}
function redraw(){
  render()
}
function picker(lesson=false){
  modal(lesson?'Мини-урок':'Рабочий профиль',view.profileForm(lesson?s.thread:state.profile,lesson,lesson&&!s.thread.branch?$('#question')?.value.trim():'',s.extra,account?.dept))
  $('#dept-list [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
}
function pickDept(id){
  if(account&&account.dept!==id)return
  const form=$('.picker')
  const d=findDept(id)
  if(!form||!d)return
  const lesson=form.id==='lesson-form'
  const query=$('#dept-search').value.trim().toLowerCase()
  const matching=query&&d.roles.find(role=>role.toLowerCase().includes(query))
  const role=matching||(form.elements.dept.value===id?form.elements.role.value:d.roles[0])
  form.elements.dept.value=id
  $('#dept-list').innerHTML=deptChoices(id,query,account?.dept)
  $('#role-list').innerHTML=roleChoices(id,role,lesson)
  $('#dept-list [aria-pressed=true]')?.focus({preventScroll:true})
  if(lesson&&form.elements.topic.dataset.auto==='yes'){
    form.elements.topic.value=roleProfile(id,role).question
    form.elements.topic.placeholder=d.question
  }
}
function review(r){
  if(!reviewer(s))return notice('Требуются права эксперта отдела.')
  if(!r)return notice('Памятка уже недоступна.')
  modal(r.insight?'Проверка совета':'Проверка памятки',`<h3>${e(r.title)}</h3><ol>${r.steps.map(t=>`<li>${e(t)}</li>`).join('')}</ol>
    <h4>Как себя проверить</h4><p>${e(r.check)}</p>
    ${experienceDetails(r,true)}
    ${r.status!=='revoked'?`<form id="review" data-id="${e(r.id)}">
    <label class="inline"><input type="checkbox" required>Я проверяю этот пример в роли эксперта отдела и подтверждаю решение.</label>
    <div class="row">${r.status==='pending'?'<button type="submit" class="primary" value="published">Опубликовать</button>':''}
    <button type="submit" class="button" value="revoked">${r.status==='pending'?'Отклонить':'Отозвать'}</button></div>
    </form>`:'<p>Памятка исключена из поиска.</p>'}`)
}
async function contribute(data){
  if(!data.confirmed||(data.action==='review'?!reviewer(s):s.thread.mode!=='pro'||data.mode!=='pro'))
    throw Error('Для этого действия нужны соответствующие права и подтверждение.')
  const advice=data.insight||s.records.find(r=>r.id===data.id)?.insight
  if(advice&&data.action==='submit'&&advice!=='manual'&&s.records.some(r=>r.insight===advice&&r.status!=='revoked'))throw Error('Этот совет уже есть в списке отдела.')
  if(s.status.version===0)throw Error('Перезапустите Start-Mentor.cmd для обновления сервера.')
  if(serverMode) {
    ++sessionRequest
    const response=await post('experience',data)
    if(data.dept===s.thread.dept)records(response.records)
    if(s.page==='ideas'&&['0.10','0.11','0.12','0.13','0.14','0.17','0.18','0.19'].includes(s.status.release))await pilot.load()
  }else{
    if(data.action==='submit'){
      if(state.records.length>=200)throw Error('Достигнут предел учебных записей в этом браузере.')
      state.records.unshift(makeContribution(data,'e-'+id(),Date.now()))
    }else{
      const r=state.records.find(r=>r.id===data.id&&r.dept===data.dept)
      if(!r||!(r.status==='pending'||r.status==='published'&&data.status==='revoked'))throw Error('Решение уже принято.')
      r.status=data.status
    }
    records(state.records)
    persist()
  }
  dialog.close()
  s.busy=false
  if(advice&&s.page==='ideas')s.ideas.tab=data.status||(reviewer(s)?'pending':'open')
  if(data.action==='submit'&&!advice&&s.page!=='share')history.pushState(null,'','#share')
  render()
  if(advice)notice(data.action==='submit'?'Совет отправлен на проверку.':data.status==='revoked'?'Совет исключён из поиска.':'Совет добавлен в память отдела.')
  else notice(data.action==='submit'?'Памятка отправлена на проверку.':data.status==='revoked'?'Памятка исключена из поиска.':'Памятка добавлена в память отдела.')
}
async function copy(text) {
  try{await navigator.clipboard.writeText(text);notice('Скопировано.')}
  catch{modal('Скопируйте текст',`<textarea rows="7" readonly>${e(text)}</textarea>`);dialog.querySelector('textarea').select()}
}
function confirmAction(title,text,act,value=''){
  modal(title,`<p>${e(text)}</p><div class="row">${btn(act,'Удалить','Trash2','danger',value)}${btn('close','Отмена')}</div>`)
}
function changeApp(app){
  if(app===s.thread.app && s.page==='chat'){dialog.close();return}
  if(app&&!findApp(app))return
  const draft=$('#question')?.value
  const t=newThread(state.profile)
  t.app=app
  openThread(t)
  if(draft)$('#question').value=draft
}
function searchChats(){
  modal('Поиск диалогов',`<input type="search" aria-label="Поиск диалогов" placeholder="Введите слово или фразу" id="search-chats"><div id="found">${view.recent(state,s.thread.id,true)}</div>`)
}
async function action(act,val){
  const t=s.thread
  const record=()=>s.records.find(r=>r.id===val)
  if(s.busy&&!['rail','menu','close'].includes(act))return notice('Подождите ответа наставника.')
  if(act.startsWith('hub-'))return hub.act(act.slice(4),val)
  if(act==='memo-new')hub.cancel()
  if(act.startsWith('sc-'))return school.action(act.slice(3),val)
  if(act.startsWith('tc-'))return teacher.action(act.slice(3),val)
  if(act.startsWith('al-'))return academy.action(act,val)
  if(act.startsWith('rm-'))return rooms.action(act,val)
  if(act.startsWith('field-'))return shift.action(act,val)
  if(act==='data-path')return modal('Куда уходят данные',dataPath(s))
  if(act==='ln-resume'&&!await checkLessonSource(val))return
  if(act.startsWith('ln-'))return learning.action(act,val)
  if(act.startsWith('pm-'))return personal.action(act,val)
  if(act.startsWith('car-'))return career.action(act,val)
  if(act.startsWith('sim-'))return simulator.action(act,val)
  if(act.startsWith('ms-'))return mastery.action(act,val)
  if(act==='xp-logout'&&account){
    if(!window.confirm(s.portal.mode==='pilot'?'Завершить пилотный сеанс и убрать личные материалы этой вкладки?':'Завершить локальный сеанс? Материалы профиля сохранятся в браузере.'))return
    releaseMedia();drafts.forget()
    return session.logout()
  }
  if(act==='xp-use'){
    const topic=getTopic(val,t.dept,s.extra)
    if(!topic||t.messages.at(-1)?.feedback==='wrong'&&val===t.messages.at(-1)?.source?.id)return
    return send(topic.title,false,{local:true})
  }
  if(act.startsWith('xp-')||act.startsWith('case-'))return pilot.action(act,val)
  if(act.startsWith('route-'))return routes.action(act)
  if(act.startsWith('voice-')){playback.stop();return voice.action(act,val)}
  if(act.startsWith('recall-'))return recall.action(act,val)
  if(act.startsWith('usage-'))return usage.action(act,val)
  if(act.startsWith('feedback-'))return feedback(act,val)
  if(act.startsWith('wk-'))return work.action(act,val)
  if(act.startsWith('skill-'))return skills.action(act,val)
  if(act.startsWith('idea-'))return ideas.action(act,val)
  if(act==='guide-full'){
    growth.help('role')
    const scroll=$('#transcript')?.scrollTop
    redraw()
    if($('#transcript'))$('#transcript').scrollTop=scroll
    return
  }
  if(act.startsWith('capture-'))return capture.action(act,val)
  if(act.startsWith('rev-'))return revisions.action(act.slice(4),val)
  if(act.startsWith('studio-'))return studio.action(act,val)
  if(act.startsWith('audio-'))return playback.action(act,val)
  if(act.startsWith('graph-'))return graph.action(act,val)
  if(act==='interview')return memos.action('memo-quick',val)
  if(act.startsWith('memo-'))return memos.action(act,val)
  if(act==='test-app')return connections.action('conn-topic',val)
  if(act==='api')return connections.action('conn-api',val)
  if(act.startsWith('conn-'))return connections.action(act,val)
  switch(act){
    case 'zoom':{
      const shot=s.previews.get(t.messages[val])
      if(shot&&['photo','screen'].includes(shot.kind))modal('Прикреплённый снимок',`<img class="big-shot" src="${e(shot.url)}" alt="Снимок из текущего чата">`)
      break
    }
    case 'brief':{
      const text=$('#question')?.value??''
      const intent=briefIntent(text)
      return briefOpen(intent?.question??(intent?.open?'':text))
    }
    case 'brief-revise':return briefOpen(t.messages[Number(val)-1]?.text)
    case 'brief-example':{
      const field=$('#brief-question')
      if(!field)return
      if(field.value.trim()&&!window.confirm('Заменить текущий текст учебным примером?'))return
      field.value=briefExample(t)
      field.dispatchEvent(new Event('input',{bubbles:true}))
      field.focus()
      break
    }
    case 'menu': stopVoice();shell.classList.toggle('drawer');break
    case 'rail': shell.classList.toggle('rail');break
    case 'close':dialog.close();break
    case 'settings':settings();break
    case 'new':openThread(newThread(state.profile));$('#question').focus();break
    case 'thread':{
      const selected=state.threads.find(item=>item.id===val)
      if(selected)openThread(prefs.history?selected:structuredClone(selected))
      break
    }
    case 'branch-cell':{
      const cell=Number(val)
      const n=branchNodes(s)[cell]
      if(n)return send(n.title,false,{cell})
      break
    }
    case 'pref-tab':settings(val);dialog.querySelector('.pref-tab[aria-pressed=true]')?.focus();break
    case 'pace':prefs.pace=val;keepPrefs();settings();dialog.querySelector('.seg-btn[aria-pressed=true]')?.focus();break
    case 'pick-dept':pickDept(val);break
    case 'search':searchChats();break
    case 'forget':confirmAction('Удалить диалог?','Закладки из этого диалога сохранятся.','remove-chat',val);break
    case 'clear':confirmAction('Очистить диалоги?', 'Удалится диалогов — '+state.threads.length+'. Несохранённые черновики вопросов будут сброшены. Уроки, карта навыков, закладки, памятки и командные результаты сохранятся.','remove-all');break
    case 'remove-all':
    case 'remove-chat':
      if(act==='remove-all'||t.id===val){
        const field=$('#question')
        if(field)field.value=''
      }
      drafts.forget(act==='remove-all'?null:val)
      state.threads=act==='remove-all'?[]:state.threads.filter(x=>x.id!==val)
      dialog.close()
      if(t.id===val||act==='remove-all')openThread(newThread(state.profile))
      else{persist();render()}
      break
    case 'versions':return versions(modal)
    case 'help':modal('Как работает наставник',`<p>Порта · Учебный модуль 0.19</p>${btn('versions','История версий','History')}<p><a href="#school">Каталог уроков</a> открывает подборку из шести уроков, маршруты новичка и автоматизации, поиск по учебным материалам и тренажёр остатков.</p><p><a href="#teacher">Уроки по ИИ</a> поможет настроить сервис, составить учебный план и сократить расходы. Чат с преподавателем доступен локально. Отправка запроса на сервер OpenAI требует подтверждения.</p><p><a href="#ai">Практика с ИИ</a> поможет составить запрос и проверить результат. Ответы в тренажёре подготовлены заранее. Для работы с реальной моделью используйте разрешённый чат отдельно.</p><p>Выберите отдел и должность в рабочем профиле. Укажите свой опыт, затем задайте вопрос или выберите пример.</p>
      <h3>Как тренироваться</h3><p>В «Карте навыков» выберите карьерную цель или повторите занятие на новых данных. В «Проверке работы» можно потренироваться на похожей ошибке. В «Интеграциях» доступна учебная копия операции в 1С.</p>
      <h3>Что запоминает наставник</h3><p>В «Памяти» можно включить профессиональную память для своей должности. В «Памятках» опытный сотрудник может пройти интервью и предложить материал на проверку. В «Советах-улучшениях» отдел увидит повторяющиеся запросы.</p>
      <h3>Как освоить навык</h3><p>Нажмите «Урок по своей задаче», введите тему и выберите свой уровень. Выполните три шага, задавайте вопросы наставнику и попробуйте новую задачу. Если история включена, продолжить занятие можно в карте навыков.</p>
      <h3>Как продолжить тему</h3><p>Нажмите «Запомнить» под ответом. Затем выберите «Память» или напишите «На чём мы остановились?». В новом чате откроется сохранённый шаг. Вы можете удалить темы в любой момент.</p>
      <h3>Как спросить эксперта</h3><p>Если нужного материала нет, откройте «Спросить эксперта» под ответом или в разделе «Предложения по улучшению». Проверьте четыре поля, передайте карточку и вернитесь к исходному диалогу.</p>
      <h3>Как сообщить об ошибке</h3><p>Нажмите «Не помогло» и выберите причину. Рекомендации появятся в разделе «Предложения по улучшению». Там нет текста ваших вопросов.</p>
      <h3>Как контролировать расходы</h3><p>В «Расходах API» видны запросы и учтённые токены. Токен — часть текста, которую обрабатывает модель. В демонстрации опытный профиль может настроить дневной лимит вызовов. Указанная вручную ставка даёт приблизительный расчёт.</p>
      <h3>Как проверить работу</h3><p>Откройте «Проверка работы по ТЗ» или напишите «Проверь мою работу». Добавьте ТЗ и обезличенный результат. Сравните выводы наставника с оригиналом и попробуйте ещё раз.</p>
      <h3>Как отследить прогресс</h3><p>Решите самостоятельную задачу на карте навыков. Через 24 часа откроется похожая задача с другими числами. Результаты и добровольное участие в сводке доступны в разделе «Расходы и лимиты API».</p><p>«Карта навыков» содержит задания для вашей должности. Подсказки сворачиваются после 3, 6 и 10 самостоятельных решений подряд. Подробный разбор можно вернуть в любой момент.</p>
      <h3>Как предложить улучшение</h3><p>Повторяющиеся темы и пробелы в ТЗ появляются в разделе «Предложения по улучшению». Перед добавлением в память отдела совет проверяет эксперт.</p>
      <h3>Если что-то не получается</h3><p>Напишите «Объясни проще». После трёх затруднений по одной теме наставник предложит упражнение. Также можно сразу попросить мини-урок.</p>
      <h3>Если удобнее смотреть или слушать</h3><p>После ответа напишите «Покажи схему», «Сделай видео» или «Ответь голосом». Портал использует последний разбор и не отправляет повторный запрос. Для чтения вслух нужен русский голос на устройстве.</p>
      <h3>Как сохранить ответ</h3><p>Напишите «Перенеси в закладки». Чтобы поделиться приёмом с отделом, создайте памятку в разделе «Памятки». Опытные сотрудники могут предложить её для проверки.</p>
      <h3>Как доработать задание</h3><p>Нажмите «ТЗ» или напишите «Доработай ТЗ» и вставьте текст. Сравните с исходником, выберите дополнения и запишите ответы руководителя. В «Плане» опишите попытку или напишите «Помоги с шагом 2». Чтобы вернуться к обычным вопросам, нажмите крестик у шага.</p>
      <p>Скрепка позволяет добавить кадр выбранного окна, снимок, ролик или голосовую запись. Наставник объясняет действия, управление программами остаётся у вас. Данные и имя сотрудника в демонстрации вымышлены.</p>${btn('profile','Рабочий профиль','UserRound','primary')}`);break
    case 'profile':case 'switch-dept':picker();break
    case 'profile-view':{
      const current=$('#profile-form')
      if(!current||!dialog.open)break
      const draft=parseProfile(Object.fromEntries(new FormData(current)))
      if(account&&account.dept!==draft.dept)break
      modal('Рабочий профиль',val==='compact'?view.compactProfile(draft,account?.dept):view.profileForm(draft,false,'',s.extra,account?.dept))
      break
    }
    case 'mode':if(val!==t.mode){voice.stop();t.mode=val;pilot.reset();records(serverMode?[]:state.records);persist();redraw();refresh()}break
    case 'context':if(!t.branch)modal('Контекст вопроса',view.contexts(s));break
    case 'choose-app':changeApp(val);break
    case 'mini':picker(true);break
    case 'general':{
      const question=t.messages.at(-2)?.text
      if(t.branch||!serverMode||!s.status.online||!question||!t.messages.at(-1)?.missing||t.messages.at(-1).privateSource)return
      s.busy=true
      render()
      try{
        const answer=await post('chat',{...parseProfile(t),question,online:true,general:true})
        trackProvider(answer)
        t.messages[t.messages.length-1]={role:'assistant',...answer}
        t.context=answer.context
        remember()
      }finally{s.busy=false;render()}
      break
    }
    case 'suggest':return send(view.suggestions(t)[Number(val)][1])
    case 'pick-topic':{
      const last=t.messages.at(-1)
      const k=getTopic(val,t.dept,s.extra)
      if(k && last?.choices?.includes(val))return send(k.title,false,{local:true})
      break
    }
    case 'next':return send('Дальше')
    case 'simplify':return send('Объясни проще')
    case 'accept':return send('Дай мини-урок',true)
    case 'skip':return send('Продолжим без урока',false)
    case 'choice':{
      const [n,j]=val.split(':').map(Number)
      const m=t.messages[n]
      const k=getTopic(m.source.id,t.dept,s.extra)
      if(!k?.challenge||m.answer===k.challenge.correct)return
      m.answer=j
      if(j===k.challenge.correct)growth.change(row=>{row.lessons++})
      else if(k.dept===t.dept)growth.help('role')
      persist()
      render()
      document.querySelector(`[data-act=choice][data-value="${val}"]`)?.closest('.practice').scrollIntoView({block:'nearest'})
      break
    }
    case 'copy':return copy(copyResponse(t.messages[val]))
    case 'save':notice(saveAnswer(t.messages[val]));$('.sidebar').innerHTML=view.side(s);break
    case 'source':{
      if(serverMode&&['0.8','0.9','0.10','0.11','0.12','0.13','0.14','0.17','0.18','0.19'].includes(s.status.release)&&(val.startsWith('e-')||val.startsWith('case-'))){
        const info=await post('session',parseProfile(t))
        if(s.thread!==t)return
        s.decisions=info.decisions||[]
        s.external=info.external?.cards||[]
        records(info.records)
      }
      const k=getTopic(val,t.dept,s.extra)
      if(!k)return notice('Источник недоступен. Обновите страницу.')
      modal('Источник',view.sourceView(k));break
    }
    case 'review':review(record());break
    case 'ask-note':{
      const selected=record()
      if(selected?.status!=='published')return notice('Памятка уже недоступна.')
      releaseMedia()
      work.clear()
      s.thread={...newThread(t),study:!!t.study}
      return send(selected.title,false,{local:true})
    }

  }
}
function report(err){notice(err instanceof TypeError?'Проверьте поля и уберите из примера ссылки, личные данные и секреты.':err.message)}
document.addEventListener('click',ev=>{
  const button=ev.target.closest('[data-act]')
  const jump=ev.target.closest('a[href^="#setup/"]')
  if(jump&&location.hash===jump.hash&&s.page==='teacher'){
    teacher.openTab('setup',routeTarget(jump.hash));render()
  }
  if(button)action(button.hasAttribute('data-selection')?'hub-pick':button.dataset.act,button.dataset.value).catch(report)
  if(ev.target.closest('.sc a[href^="#"],.pref-jump')&&dialog.open)dialog.close()
  if(ev.target.closest('a[href^="#"]')||button?.closest('.sidebar')&&button.dataset.act!=='menu')shell.classList.remove('drawer')
})
document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape')hub.cancel()
  if(ev.key==='Escape')shell.classList.remove('drawer')
  if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='k'&&!dialog.open&&!s.busy){ev.preventDefault();if(s.page==='school')school.openSearch();else searchChats()}
  if(ev.target.id==='nav-search'&&ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();return hub.act('find','')}
  if(ev.target.id==='question'&&ev.key==='Enter'&&!ev.shiftKey&&!ev.isComposing&&(prefs.enter||ev.ctrlKey||ev.metaKey)){ev.preventDefault();ev.target.form.requestSubmit()}
  if(['ln-start','ln-ask'].includes(ev.target.form?.id)&&ev.target.tagName==='TEXTAREA'&&ev.key==='Enter'&&!ev.shiftKey&&!ev.isComposing&&(prefs.enter||ev.ctrlKey||ev.metaKey)){ev.preventDefault();ev.target.form.requestSubmit()}
})
for(const type of ['dragover','drop'])document.addEventListener(type,ev=>{
  if(s.page!=='work'||!ev.dataTransfer?.types.includes('Files'))return
  ev.preventDefault()
  const section=ev.target.closest('#wk-form .wk-grid > section')
  if(type!=='drop'||s.busy||dialog.open)return
  if(!section)return notice('Перетащите файл в область ТЗ или работы.')
  work.drop(section,ev.dataTransfer.files).catch(err=>notice(err.message))
})
document.addEventListener('paste',ev=>{
  if(ev.clipboardData?.files.length&&ev.target.matches('#wk-brief,#wk-work')){
    ev.preventDefault()
    return work.drop(ev.target.closest('section'),ev.clipboardData.files).catch(err=>notice(err.message))
  }
  const field=ev.target
  if((field.form?.id==='wk-form'||field.matches('textarea[data-tc^="ws-"]'))&&field.maxLength>0&&ev.clipboardData&&ev.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n').length+field.value.length-(field.selectionEnd-field.selectionStart)>field.maxLength){
    ev.preventDefault()
    return notice('Вставка отменена, чтобы не обрезать данные. Максимум символов — '+field.maxLength+'.')
  }
  if(!['brief-question','question'].includes(field.id)||s.thread.branch||!ev.clipboardData)return
  const paste=ev.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n')
  if(field.id==='brief-question'&&paste.length+field.value.length-(field.selectionEnd-field.selectionStart)>8000){
    ev.preventDefault()
    notice('Вставка отменена, чтобы не обрезать задание. Максимум 8 000 символов.')
  }
})
document.addEventListener('input',ev=>{
  const field=ev.target
  if(field.id==='nav-search')return searchMenu(field)
  if(field.closest('.sc'))return school.input(field)
  if(field.closest('.tc')&&field.dataset.tc)return teacher.input(field)
  if(field.closest('.al-lab')&&field.dataset.ai)return academy.input(field)
  if(field.form?.getAttribute('id')?.startsWith('rm-'))return rooms.input(field)
  if(field.form?.getAttribute('id')?.startsWith('ln-'))return learning.input(field)
  if(field.id.startsWith('sim-')||field.form?.getAttribute('id')?.startsWith('sim-'))return simulator.input(field)
  if(field.form?.id==='wk-form')return work.input(field)
  if(field.id==='dept-search')$('#dept-list').innerHTML=deptChoices(field.form.elements.dept.value,field.value,account?.dept)
  if(field.name==='topic')field.dataset.auto='no'
  if(field.id==='question'){
    resizeDraft(field)
    const hint=$('#rv-offer')
    if(hint){
      const pasted=ev.inputType==='insertFromPaste'&&field.value.trim().length>20
      const detected=field.value.length>1024||briefIntent(field.value)
      hint.hidden=!!s.thread.coach||!field.value.trim()||!(pasted||detected)
      hint.textContent=field.value.length>8000?'Проверьте длину ТЗ перед отправкой':detected?'Распознано ТЗ · проверить текст перед разбором':'Доработать вставленный текст как ТЗ'
    }
  }
  if(field.id==='brief-question'&&field.form.elements.online)field.form.elements.online.checked=false
  if(field.id.startsWith('graph-'))graph.input(field)
  if(field.id.startsWith('memo-'))memos.input(field)
  if(field.id.startsWith('conn-')||field.closest('[id^="conn-"]'))connections.input(field)
  if(field.id==='search-chats'){
    const threads=state.threads.filter(t=>t.messages.some(m=>m.text.toLowerCase().includes(field.value.toLowerCase())))
    $('#found').innerHTML=threads.length?view.recent({threads},s.thread.id,true):'<p>Совпадений нет.</p>'
  }
})
document.addEventListener('change',ev=>{
  const field=ev.target
  if(field.id==='compact-dept'&&field.form?.id==='profile-form'){
    if(account&&account.dept!==field.value)return
    field.form.elements.role.innerHTML=view.roleOptions(field.value)
    return
  }
  if(field.form?.id==='ln-practice')return learning.flush()
  if(field.id.startsWith('car-')||field.form?.getAttribute('id')?.startsWith('car-'))return career.change(field)
  if(field.id.startsWith('ms-')||field.form?.getAttribute('id')?.startsWith('ms-'))return mastery.change(field)
  if(field.id==='route-file'){routes.prepare(field.files[0]).catch(report);field.value='';return}
  if(field.id==='pilot-share'){
    const {sharing}=s.experts
    if(field.checked)sharing.add(s.thread.dept)
    else sharing.delete(s.thread.dept)
    return notice(field.checked?'Новые попытки будут учтены в отчёте отдела.':'Передача новых попыток остановлена.')
  }
  if(field.id==='sk-fixed')return skills.fixed(field.checked)
  if(field.id==='idea-sharing')return ideas.change(field)
  if(field.id==='wk-file'||field.id==='wk-source'||field.dataset.media)return work.file(field).catch(report)
  if(field.form?.id==='wk-form')return work.change(field)
  if(field.matches('[data-addition],[data-rev-done]'))return revisions.change(field)
  if(field.name==='role'&&field.form?.id==='lesson-form'){
    const {topic,dept}=field.form.elements
    if(topic.dataset.auto==='yes')topic.value=roleProfile(dept.value,field.value).question
  }
  if(field.matches('input[data-progress]')){
    const m=s.thread.messages[Number(field.dataset.progress)]
    if(!m?.guide||m.role!=='assistant')return
    const list=field.closest('.task-steps')
    m.done=[...list.querySelectorAll('input:checked')].map(input=>Number(input.value))
    list.querySelector('.step-status').textContent=m.done.length+' из '+m.guide.steps.length
    persist()
    return
  }
  if(field.id.startsWith('voice-'))return voice.change(field)
  if(field.id.startsWith('memo-'))return memos.change(field).catch(report)
  if(field.id.startsWith('conn-')||field.closest('[id^="conn-"]'))return connections.change(field)
  if(field.id.startsWith('pref-')){
    const name=field.id.slice(5)
    if(typeof prefs[name]!=='boolean')return
    if(name==='history'&&field.checked!==prefs.history&&!confirm('Сменить режим сохранения? Предыдущие диалоги останутся. Откроется новый чат, сбросятся локальные черновики, тренировки и прогресс преподавателя, практики, плана смены и личного обучения. Серверные результаты сохранятся.')){field.checked=prefs.history;return}
    prefs[name]=field.checked
    keepPrefs()
    if(name==='history'){
      s.trainingPlan?.erase();teacher.clear();academy.clear();school.reset()
      shift.clear()
      learning.clear()
      simulator.clear()
      mastery.clear()
      releaseMedia()
      work.clear()
      if($('#question'))$('#question').value=''
      drafts.forget()
      s.thread=newThread(state.profile)
      persist()
      refresh()
      const resume=$('#pref-resume')
      if(resume)resume.disabled=!prefs.history
      render()
    }else if(['checks','suggestions','large'].includes(name))redraw()
    return
  }
  if(field.id==='recall-auto')return recall.change(field.checked)
  if(field.id==='online'){
    const draft=$('#question')?.value
    s.status.online=s.status.version>=4&&!!s.status.model&&field.checked
    selectedModel=s.status.online?s.status.model:''
    s.status.connection=''
    let saved=true
    try{
      if(selectedModel)scoped().setItem(preference,selectedModel)
      else scoped().removeItem(preference)
    }catch{saved=false}
    dialog.close()
    render()
    if(draft)$('#question').value=draft
    notice(!saved?'Режим изменён только для этой вкладки.':s.status.online?'Выбраны платные ответы OpenAI.':'Включены ответы из локальной базы.')
  }
})
document.addEventListener('submit',async ev=>{
  ev.preventDefault()
  const form=ev.target, data=Object.fromEntries(new FormData(form)), dept=s.thread.dept
  if(s.busy)return
  try{
    if(form.dataset.hub)return await hub.submit(form)
    if(form.id.startsWith('sc-'))return await school.submit(form,data)
    if(form.id.startsWith('rm-'))return await rooms.submit(form,data)
    if(form.id.startsWith('field-'))return await shift.submit(form,data)
    if(form.id.startsWith('xp-'))return await pilot.submit(form,data)
    if(['ln-practice','ln-proof'].includes(form.id)&&(!await checkLessonSource()||!form.isConnected))return
    if(form.id.startsWith('ln-'))return await learning.submit(form,data)
    if(form.id.startsWith('pm-'))return await personal.submit(form,data)
    if(form.id.startsWith('car-'))return await career.submit(form,data)
    if(form.id.startsWith('ms-'))return await mastery.submit(form,data)
    if(form.id.startsWith('sim-'))return await simulator.submit(form,data)
    if(account&&['profile-form','lesson-form'].includes(form.id)&&account.dept!==data.dept)return notice('Этот отдел недоступен.')
    if(form.id==='recall-search')return recall.search(form.querySelector('input').value)
    if(form.id.startsWith('usage-'))return await usage.submit(form,data)
    if(form.id==='wk-form')return await work.submit(form,data)
    if(form.id.startsWith('idea-'))return await ideas.submit(form,data)
    if(form.id.startsWith('graph-'))return graph.submit(form,data)
    if(form.id.startsWith('memo-'))return await memos.submit(form,data)
    if(form.id.startsWith('conn-'))return connections.submit(form,data)
    if(form.id.startsWith('rv-'))return await revisions.submit(form,data,ev.submitter)
    if(form.id==='brief-form')return await sendMaterial({brief:true,question:data.question,online:data.online==='yes'})
    if(form.id==='lesson-form'){
      const issue=riskReason(data.topic)
      if(issue||!data.topic.trim())return notice(issue||'Опишите навык, который хотите освоить.')
      const t=newThread(parseProfile({...data,mode:s.thread.mode}))
      t.study=true
      openThread(t)
      return await send(data.topic,true,{local:true})
    }
    if(form.id==='composer')return await send(data.question)
    if(form.id==='profile-form'){
      const profile=parseProfile(data)
      if(!s.thread.study&&!s.thread.branch&&Object.keys(profile).every(k=>profile[k]===s.thread[k]))return dialog.close()
      openThread(newThread(profile),true)
      notice(findDept(profile.dept).name+' · '+profile.role+'. Подсказки и примеры обновлены.')
      return
    }
    if(form.id==='review'&&reviewer(s)&&form.querySelector('input').checked){
      s.busy=true
      try{
        await contribute({dept,action:'review',mode:s.thread.mode,id:form.dataset.id,status:ev.submitter.value,...(!account&&{reviewer:'demo-expert'}),confirmed:true})
      }finally{s.busy=false}
    }
  }catch(err){report(err)}
})
window.addEventListener('storage',ev=>{
  if(account)return
  if(ev.key?.startsWith(key+':recall:')||ev.key===null){
    recall.invalidate()
    if(s.page==='memory'&&!dialog.open)render()
  }
  if(ev.key!==preference&&ev.key!==null)return
  selectedModel=ev.newValue||''
  s.status.online=s.status.version>=4&&!!s.status.model&&selectedModel===s.status.model
  s.status.connection=''
  if($('#shell header'))$('#shell header').outerHTML=view.header(s)
  if($('.fineprint'))$('.fineprint').textContent=view.chatFoot(s)
  if($('#online'))$('#online').checked=s.status.online
})
window.addEventListener('pagehide',releaseMedia)
if(!location.hash&&document.querySelector('meta[name=happy-start]'))location.hash=document.querySelector('meta[name=happy-start][content=school]')?'school':'teacher'
window.addEventListener('hashchange',()=>{
  learning.flush();stopVoice();studio.stop();capture.stop()
  if(dialog.open)dialog.close()
  const shortcut=s.portal.adminFocus
  render()
  delete s.portal.adminFocus
  if(s.page==='school')$('#content')?.focus({preventScroll:true})
  if(shortcut==='proof'&&location.hash==='#proof')teacher.action('tab','report')
  if(shortcut==='handoff'&&s.page==='shift')shift.action('field-tab','manager')
  if(['chat','share','ideas','memory','learn','shift'].includes(s.page))refresh()
})
window.addEventListener('focus',()=>{if(['chat','share','ideas','memory','learn','shift'].includes(s.page)&&!dialog.open&&!s.busy)refresh()})
render()
refresh()
