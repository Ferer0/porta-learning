import { briefIntent, reviewCommand, coachingFor, revisionOwner, stepContext, managerNote, stepBlockers,
  assembledDraft, validText, reviewLimits, refreshLocalPlan } from './revision.mjs'
import { revisionCard, revisionStrip, answerForm, followForm } from './revision-ui.mjs'
import { riskReason } from './privacy.mjs'
import { stepFeedback } from './step-tutor.mjs'
import { parseProfile } from './pocket.mjs'

const $=q=>document.querySelector(q)

export function installRevision({s,copy,post,notice,persist,remember,render,modal,briefOpen,sendMaterial,goChat,stopVoice,trackProvider,growth}) {
  const hasOnline=()=>s.status.revision&&s.status.online
  const clear=()=>{
    const field=$('#question')
    if(field){field.value='';field.dispatchEvent(new Event('input',{bubbles:true}))}
  }
  function update(n,focus='tabs'){
    persist()
    const m=s.thread.messages[n],anchor=$('#rv-'+n)
    if(!anchor||!m?.revision)return
    const list=anchor.querySelector('.rv-steps')?.closest('details')?.open
    anchor.outerHTML=revisionCard(m,n,s)
    const card=$('#rv-'+n)
    if(list!==undefined&&card.querySelector('.rv-steps'))card.querySelector('.rv-steps').closest('details').open=list
    const strip=$('#rv-strip')
    if(strip)strip.innerHTML=revisionStrip(s.thread)
    const field=$('#question')
    if(field)field.placeholder=coachingFor(s.thread)?'Что получилось? Где возникла трудность?':field.dataset.hint
    if(!focus)return
    const target=focus==='tabs'?card.querySelector('.rv-tabs [aria-pressed=true]'):card.querySelector(focus)
    const move=focus==='.rv-focus'?target:card
    move?.scrollIntoView({block:'start'})
    if(target){
      if(focus==='.rv-focus')target.tabIndex=-1
      target.focus({preventScroll:true})
    }
  }
  function edit(r){
    const text=assembledDraft(r)
    briefOpen(text)
    if(text.length>8000)notice('В редакции больше 8 000 символов. Сократите её в форме перед повторной отправкой.')
  }
  function setAnswer(n,j,value) {
    const m=s.thread.messages[n],r=m?.revision
    if(!r?.questions[j])return
    if(value&&!validText(value,reviewLimits.answer))return notice(riskReason(value)||'Проверьте длину и уберите скрытые символы.')
    if(value&&/^(?:пока )?(?:не знаю|неясно|позже|неизвестно|уточнить|нет ответа|не решили|[?….-]+)[?!. ]*$/iu.test(value))
      return notice('Оставьте вопрос открытым до получения ответа.')
    r.answers[j]=value
    if(!value&&r.questions[j].blocking)m.done=(m.done||[]).filter(k=>!stepBlockers(r,m.guide.steps[k]).some(q=>q.i===j))
    const original=s.thread.messages[n-1]
    const changed=refreshLocalPlan(m,parseProfile(s.thread),original?.role==='user'&&original.brief?original.text:'')
    $('#dialog').close()
    update(n)
    notice(changed?'Условия изменили план. Отметки сохранены для неизменённых шагов.':value?'Ответ добавлен в ТЗ и план.':'Вопрос снова открыт.')
  }
  function action(act,value){
    const [n,j]=String(value).split(':').map(Number)
    const t=s.thread,m=t.messages[n],r=m?.revision
    if(t.branch||!r||!m.guide)return
    const count=m.guide.steps.length
    if(act==='full'){growth.help('brief');return update(n,'.rv-focus')}
    if(act==='copy')return copy(assembledDraft(r))
    if(act==='questions-copy'){
      const note=managerNote(r)
      return note?copy(note):notice('Открытых вопросов нет.')
    }
    if(act==='edit')return edit(r)
    if(act==='answer'&&r.questions[j])return modal('Ответ руководителя',answerForm(r,n,j))
    if(act==='reopen')return setAnswer(n,j,'')
    if(act==='leave'){
      delete t.coach
      persist()
      const strip=$('#rv-strip')
      if(strip)strip.innerHTML=''
      const field=$('#question')
      if(field){field.placeholder=field.dataset.hint;field.focus()}
      return notice('Обычный чат. Перейти к плану можно в карточке ТЗ.')
    }
    if(act==='questions'||act==='text'){
      if(t.coach===r.uid)delete t.coach
      r.tab=act
      return update(n)
    }
    if(!['plan','step','back','next','finish','continue','ask'].includes(act))return
    let pos=r.step
    if(act==='step')pos=j
    if(act==='back')pos--
    if(act==='next')pos++
    if(!Number.isInteger(pos)||pos<0||pos>=count)return notice('В плане шаги с 1 по '+count+'.')
    if(act==='finish'||act==='continue'){
      const completed=m.done??=[]
      const at=j??r.step
      if(!Number.isInteger(at)||at<0||at>=count)return
      if(act==='finish'&&stepBlockers(r,m.guide.steps[at]).length)
        return notice('Получите ответ руководителя перед завершением этого шага.')
      if(act==='finish'&&!completed.includes(at))completed.push(at)
      const following=m.guide.steps.findIndex((_,k)=>k>at&&!completed.includes(k))
      pos=following===-1?m.guide.steps.findIndex((_,k)=>!completed.includes(k)):following
      if(pos===-1)pos=at
    }
    r.step=pos
    r.tab='plan'
    t.coach=r.uid
    update(n,act==='ask'?null:act==='plan'?'tabs':'.rv-focus')
    if(act==='ask')$('#question')?.focus()
  }

  function change(field){
    if(s.busy)return
    const j=Number(field.value)
    const addition=field.hasAttribute('data-addition')
    const n=Number(addition?field.dataset.addition:field.dataset.revDone)
    const m=s.thread.messages[n],r=m?.revision
    if(!r||s.thread.branch||!Number.isInteger(j)||j<0||j>=(addition?r.suggestions:m.guide.steps).length)return
    if(!addition&&field.checked&&stepBlockers(r,m.guide.steps[j]).length){
      field.checked=false
      return notice('Сначала запишите ответ на связанный вопрос руководителю.')
    }
    const entries=new Set(addition?r.accepted:m.done||[])
    if(field.checked)entries.add(j)
    else entries.delete(j)
    if(addition)r.accepted=[...entries]
    else m.done=[...entries]
    const before=field.getBoundingClientRect().top
    update(n,null)
    const attr=addition?'data-addition':'data-rev-done'
    const fresh=$(`#rv-${n} [${attr}][value="${j}"]`)
    if(fresh){
      $('#transcript').scrollTop+=fresh.getBoundingClientRect().top-before
      fresh.focus({preventScroll:true})
    }
    if(addition)notice(field.checked?'Пункт включён в рабочую редакцию и план.':'Пункт исключён из редакции и плана.')
  }
  async function feedback(task,attempt,online){
    const t=s.thread
    if(!task||t.branch||task.r.uid!==t.coach)return notice('Откройте нужный шаг заново.')
    if(!validText(attempt,1024))return notice(riskReason(attempt)||'Опишите попытку в пределах 1 024 символов.')
    if(online&&!hasOnline())return notice('Режим изменился. Текст не отправлен.')
    const {message:m,r}=task,step=r.step
    const stepReply={uid:r.uid,index:step}
    if(/подска|не (?:по[нл]|зна|мог|получ)|помоги|проще|ошиб|неясн|запут/iu.test(attempt))growth.help('brief')
    const local=stepFeedback(m.guide,step,attempt)
    const user={role:'user',text:attempt,privateSource:true}
    stopVoice()
    s.busy=true
    s.pending='Разбираю попытку по шагу '+(step+1)+'…'
    t.messages.push(user)
    goChat()
    let result={provider:'local',text:local}
    try{
      if(online){
        const payload={...parseProfile(t),question:attempt,taskStep:stepContext(m),online:true,confirmed:true}
        const reply=await post('brief-step',payload)
        result={...reply,text:reply.fallback?local:reply.text}
      }
    }catch{
      result={...result,issue:'network',fallback:true}
    }finally{
      s.busy=false;s.pending=''
    }
    trackProvider(result)
    t.messages.push({role:'assistant',...result,stepReply,privateSource:true})
    remember()
    render()
  }
  function submit(form,data,submitter){
    if(form.id==='rv-reply'){
      const [n,j]=form.dataset.value.split(':').map(Number)
      if(!data.answer?.trim())return notice('Введите ответ руководителя.')
      return setAnswer(n,j,data.answer.trim())
    }
    if(form.id==='rv-follow')return feedback(coachingFor(s.thread),data.attempt.trim(),submitter?.value==='online')
  }

  // Изолируем сообщения по ТЗ от обычного запроса и его истории.
  async function route(question) {
    const t=s.thread
    if(t.branch)return false
    const found=briefIntent(question)
    const task=coachingFor(t)
    const recent=task||revisionOwner(t)
    if(found?.open){
      const last=t.messages.findLast(m=>m.role==='user'&&!m.media&&!m.privateSource)
      if(recent&&(!last||last.brief))edit(recent.r)
      else briefOpen(last?.text||'')
      return true
    }
    if(found?.question){
      if(found.question.length>8000){
        notice('ТЗ длиннее 8 000 символов. Сократите его или разделите на части.')
        return true
      }
      if(hasOnline())briefOpen(found.question)
      else await sendMaterial({brief:true,question:found.question,online:false})
      return true
    }
    const cmd=reviewCommand(question)
    const connected=recent&&(task||recent.message===t.messages.at(-1)||t.messages.at(-1)?.stepReply?.uid===recent.r.uid)
    if(recent&&cmd&&(connected||/тз|руководител|к плану/iu.test(question))){
      clear()
      action(cmd.act,recent.index+(cmd.act==='step'?':'+cmd.step:''))
      return true
    }
    if(task){
      if(question.length>1024){notice('Сократите попытку до 1 024 символов или выберите «ТЗ».');return true}
      if(hasOnline())modal('Разобрать попытку',followForm(question,task.r.step))
      else await feedback(task,question,false)
      return true
    }
    if(question.length>1024){
      if(question.length>8000)notice('Для доработки ТЗ оставьте до 8 000 символов. Исходный текст сохранён в поле.')
      else briefOpen(question)
      return true
    }
    return false
  }
  return {action,change,submit,route}
}
