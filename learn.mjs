import { e,btn,describeIssue } from './views.mjs'
import { riskReason } from './privacy.mjs'
import { findDept } from './mentor.mjs'
import { complete,archive,learnKey,signature,readStudies,restoreStudy,newStudy,portablePrompt,sameRole } from './learn-state.mjs'
import { plain,samples,localLesson,matchSkill,privateRequest,coach,learnFocus,cleanHelp,normalizeLesson,practiceTips,practiceFeedback } from './learn-data.mjs'
import { targetGoal, targetSkill } from './lesson-role.mjs'
import { fillPractice } from './lesson-fields.mjs'
import { installFragment } from './lesson-fragment.mjs'
import { broadTopic, thoughtTask, evidence } from './lesson-path.mjs'
import { conflictFor } from './trust.mjs'
import { remain } from './learn-view.mjs'

const $=q=>document.querySelector(q)
const empty=thread=>({level:thread.mode,topic:'',target:'',goal:'',tool:'',outcome:'',before:'',details:false,clarify:false,active:null,suggestions:[],missing:false,error:'',loading:false,showMap:false})
const inputValue=(text,max,min=1)=>{
  const risk=riskReason(text)
  if(risk)throw Error(risk)
  if(text.trim().length<min)throw Error('Опишите задачу чуть подробнее.')
  if(text.trim().length>max)throw Error('Сократите текст до '+max+' знаков.')
  try{return plain(text,max,min)}catch{throw Error('Введите обычный текст без ссылок, разметки и личных данных.')}
}

export function installLearning({s,storage,notice,modal,render,copy,post,trackProvider,growth,releaseMedia,onSkill,reviewWork,openMemo,saveStep}){
  let rows=[],temporary=false,pending,dirty=false
  const byProfile=new Map()
  try{storage??=globalThis.localStorage;rows=readStudies(storage.getItem(learnKey))}catch{temporary=true}
  function current(){
    const key=signature(s.thread)
    if(!byProfile.has(key))byProfile.set(key,empty(s.thread))
    const st=byProfile.get(key)
    const active=st.active
    const source=active?.lesson.private&&localLesson(active.lesson.id,active,s.extra,active.topic)
    if(active?.lesson.private&&(!source||source.version!==active.lesson.version)){
      st.active=null
      st.error='Источник недоступен, отозван или противоречит другому материалу. Уточните у эксперта отдела, какой порядок действует.'
    }
    return st
  }
  function recent(){
    if(!s.prefs.history)return []
    return rows.filter(r=>sameRole(r,s.thread)).map(r=>restoreStudy(r,s.thread,s.extra)).filter(Boolean)
  }
  function managed(id){
    const source=id?rows.find(r=>r.id===id&&sameRole(r,s.thread))?.source:current().active?.lesson.id
    return /^(?:e-|case-)/u.test(source||'')
  }
  function outdated(){
    if(!s.prefs.history)return []
    return rows.filter(r=>sameRole(r,s.thread)&&r.origin==='local'&&(r.controlled||/^(?:e-|case-)/u.test(r.source))&&
      !restoreStudy(r,s.thread,s.extra)).map(r=>({id:r.id,version:Number.isSafeInteger(r.sourceVersion)?r.sourceVersion:null,finished:r.finished===true}))
  }
  function storageHint(){
    if(!s.prefs.history)return 'История отключена. Урок доступен до обновления страницы или начала нового урока.'
    if(temporary)return 'Уроки доступны в этой вкладке. Браузер не смог сохранить их на устройстве.'
    return s.account?'Уроки доступны в этой вкладке до выхода из рабочего сеанса.':'До 36 последних уроков хранятся в этом браузере по должностям. Не используйте личные данные.'
  }
  function write(){
    if(temporary)return
    try{
      if(rows.length)storage.setItem(learnKey,JSON.stringify(rows))
      else storage.removeItem(learnKey)
    }catch{temporary=true;notice('Не удалось сохранить уроки в этом браузере.')}
  }
  function save(row){
    dirty=false
    if(!s.prefs.history||!row)return
    rows=archive(rows,row)
    write()
  }
  function flush(){
    if(dirty)save(current().active)
  }
  function clear(remove=false){
    pending=null;dirty=false
    byProfile.clear()
    if(remove){rows=[];write()}
  }
  function draw(target){
    if(s.page!=='learn')return
    render()
    const field=target&&$(target)
    if(field){
      field.focus({preventScroll:true})
      if(target==='#ln-stage')$('#content').scrollTop=0
      else field.scrollIntoView({block:'nearest'})
    }
    const log=$('.ln-chat')
    if(log)log.scrollTop=log.scrollHeight
  }
  function start(st,profile,lesson,origin='local',retryOf=''){
    const row=newStudy(profile,st.topic,profile.goal,lesson,origin)
    if(retryOf)row.retryOf=retryOf
    st.showMap=['map','outline'].includes(s.personal?.format())
    st.active=row
    s.personal?.started(row)
    st.error='';st.missing=false;st.suggestions=[]
    save(row)
    draw('#ln-stage')
  }
  function go(page){
    flush()
    releaseMedia()
    if($('#dialog').open)$('#dialog').close()
    $('#shell').classList.remove('drawer')
    if(location.hash!=='#'+page)history.pushState(null,'','#'+page)
    render()
    $('#content').scrollTop=0
  }
  function restart(id){
    flush()
    const previous=recent().find(row=>row.id===id)
    if(!previous?.finished||previous.lesson.private||previous.origin==='import'||managed(id)){
      notice('Исходная версия урока недоступна для новой попытки.')
      return false
    }
    const st=current()
    pending=null
    const {topic,goal,tool,before,outcome,mode:level}=previous
    Object.assign(st,empty(s.thread),{topic,goal,tool,before,outcome,level})
    start(st,previous,structuredClone(previous.lesson),previous.origin,id)
    go('learn')
    return true
  }
  function begin(prefill='',goal='',tool=''){
    const st=current()
    if(!s.prefs.history&&st.active&&!st.active.finished&&!window.confirm('История отключена. Перейти к новой теме без сохранения текущего урока?'))return
    flush()
    Object.assign(st,empty(s.thread))
    st.showMap=false
    if(typeof goal==='string'&&!riskReason(goal))st.goal=goal.slice(0,340)
    if(typeof tool==='string'&&!riskReason(tool))st.tool=tool.slice(0,100)
    st.details=!!st.tool
    if(prefill){
      if(prefill.length<=500&&!riskReason(prefill))st.topic=prefill
      else notice('Вопрос оставлен в чате. Опишите навык кратко и без личных данных.')
    }
    go('learn')
    $('#ln-topic')?.focus()
  }
  function input(field){
    const st=current(),row=st.active
    if(['ln-topic','ln-goal','ln-tool','ln-before','ln-outcome','ln-role'].includes(field.id)){
      if(field.id==='ln-role'&&(!st.topic||st.topic===targetSkill(st.target))){
        st.topic=targetSkill(field.value)
        $('#ln-topic').value=st.topic
        st.clarify=false
      }
      st[field.name]=field.value
      st.details=!!$('#ln-details')?.open
      if(field.id==='ln-topic')st.clarify=false
      if(st.missing||st.suggestions.length||st.error){
        st.missing=false;st.suggestions=[];st.error=''
        $('.ln-unmatched')?.remove()
        $('.ln-error')?.remove()
      }
    }else if(row&&field.name==='question')row.input=field.value
    else if(row&&field.form?.id==='ln-practice'){
      const form=field.form
      if(field.name==='practice'){
        try{inputValue(field.value,1000,0)}catch(error){
          field.setCustomValidity(error.message)
          $('#ln-remain').textContent=error.message
          form.querySelector('[type=submit]').disabled=true
          return
        }
        field.setCustomValidity('')
        row.practice=field.value
        row.proof=false
        row.reflection=''
        for(const box of form.querySelectorAll('input:checked'))box.checked=false
        $('#ln-advice').textContent=''
      }
      row.checks=Array.from(form.querySelectorAll('input:checked'),box=>Number(box.value))
      const needsHelp=/^(?:я )?не (?:пон|могу|знаю|получается)/iu.test(row.practice.trim())
      $('#ln-remain').textContent=needsHelp?'Если застряли, нажмите «Подсказка по решению». Прогресс сохранится.':remain(row)
      form.querySelector('[type=submit]').disabled=!complete(row)||!form.elements.practice.validity.valid
      dirty=true
    }
  }
  function request(st){
    st.topic=inputValue(st.topic,500,3)
    st.goal=inputValue(st.goal,340,0)
    st.tool=inputValue(st.tool||'',100,0)
    st.before=inputValue(st.before||'',200,0)
    st.outcome=inputValue(st.outcome||'',200,0)
    const context=targetGoal(st.target)
    const goal=context?inputValue([st.goal,context].filter(Boolean).join(' · '),340):st.goal
    return {dept:s.thread.dept,role:s.thread.role,mode:st.level,topic:st.topic,goal,tool:st.tool,before:st.before,outcome:st.outcome}
  }
  function pick(st,id){
    const profile=request(st)
    const lesson=localLesson(id,profile,s.extra,st.topic)
    if(!lesson){
      st.error='Материал недоступен или имеются противоречащие друг другу правила. Уточните действующий порядок у эксперта.'
      return draw('.ln-error')
    }
    start(st,profile,lesson)
  }
  function ask(st,question,reply,online=false,issue=''){
    const row=st.active
    const terminology=/термин|что (?:значит|означает|такое)/iu.test(question)
    if(!row.finished&&row.step===3&&!terminology)row.assisted=true
    if(!terminology&&!row.lesson.private&&row.origin!=='import'&&/не (?:по[нл]|вижу)|проще|ошиб|другой результат|результат другой/iu.test(question))s.personal?.trouble(row.lesson.title)
    row.talk=[...row.talk,{question,...reply,step:row.step,online}].slice(-8)
    if(!issue&&row.input.trim()===question)row.input=''
    st.error=issue
    save(row)
    draw('#ln-ask textarea')
  }
  function confirm(st,task,question=st.active?.input){
    if(!s.status.online||!s.status.learn)return notice('Включите ответы OpenAI на сервере версии 0.10.')
    const row=st.active
    const base=request(st)
    if(row?.lesson.private||row?.origin==='import'||privateRequest({...base,question},s.extra))
      return notice('Это материал отдела или импортированный урок. Разберите его локально.')
    const data={...base,task,online:true,confirmed:true}
    if(task==='help'){
      data.question=inputValue(question,1000,2)
      data.focus=learnFocus(row.lesson,row.step)
      const prev=s.prefs.context&&row.talk.findLast(t=>t.online&&t.step===row.step)
      if(prev)data.previous={question:prev.question,answer:prev.message+' '+prev.next}
    }
    pending={st,data,row}
    modal('Запрос к OpenAI',`<p>Один платный запрос через ${e(s.status.model)}. Проверьте поля и уберите рабочие секреты.</p>
      <div class="ln-preview"><b>${e(base.role)} · ${e(findDept(base.dept).name)} · ${base.mode==='new'?'С нуля':'Есть опыт'}</b>
      <p>${e(base.topic)}</p>${[base.goal,base.tool,base.outcome,base.before].filter(Boolean).map(v=>`<p>${e(v)}</p>`).join('')}
      ${data.focus?`<p>${Object.values(data.focus).map(e).join(' · ')}</p><p>${e(data.question)}</p>`:''}
      ${data.previous?`<p>Предыдущее уточнение · ${e(data.previous.question)} ${e(data.previous.answer)}</p>`:''}</div>
      <p>Не передаются основная переписка, файлы и личные закладки. Ответ может содержать ошибки.</p>
      <div class="row">${btn('ln-confirm','Отправить в OpenAI','Sparkles','primary')}${btn('close','Отмена')}</div>`)
  }
  async function send(){
    const next=pending
    pending=null
    if(!next||next.st!==current()||next.row!==next.st.active||!s.status.online||!s.status.learn||s.page!=='learn')return
    const {st,row,data}=next
    $('#dialog').close()
    st.loading=true;st.error='';s.busy=true
    draw('.ln-wait')
    let result
    try{
      result=await post('learn',data)
      trackProvider(result)
      if(result.private)throw Error('Источник доступен только локально. Начните урок из памяти.')
      if(result.provider!=='openai')throw Error(describeIssue(result.issue))
    }catch(err){
      if(!row){
        st.missing=!matchSkill(st.topic,s.thread,s.extra).length
        st.error=err.message+(st.missing?' Скопируйте запрос или вставьте готовый урок.':' Нажмите «Начать урок», чтобы открыть разбор из учебной базы.')
      }else st.error=err.message+' Ниже в диалоге доступна локальная подсказка.'
      result=null
    }finally{st.loading=false;s.busy=false}
    if(!result){
      if(!row||!st.active||st.active!==row)return draw('.ln-error')
      return ask(st,data.question,coach(row.lesson,row.step,data.question,row,s.extra),false,st.error)
    }
    if(row)ask(st,data.question,cleanHelp(result.reply),true)
    else start(st,data,{...normalizeLesson(result.lesson),id:'generated',source:'OpenAI · Учебный разбор'},'openai')
  }
  function submit(form,data){
    const st=current(),row=st.active
    if(form.id==='ln-start'){
      st.topic=data.topic;st.goal=data.goal||'';st.tool=data.tool||'';st.before=data.before||'';st.outcome=data.outcome||'';st.target=data.target||''
      const profile=request(st)
      const broad=broadTopic(st.topic)
      if(broad&&!st.clarify&&(!st.goal||!st.tool||!st.outcome||!st.before)){
        st.clarify=true;st.details=true
        return draw(!st.goal?'#ln-goal':'#ln-tool')
      }
      if(broad&&!st.goal&&!st.outcome){
        st.error='Назовите одно действие или желаемый результат. Например, «получать сводку по заказам по понедельникам».'
        return draw('#ln-goal')
      }
      let matches=matchSkill(st.topic,profile,s.extra)
      if(broad){
        const specific=matchSkill([profile.goal,profile.outcome,profile.tool].filter(Boolean).join(' '),profile,s.extra)
        if(specific.length)matches=specific
        else if(/автоматиз/iu.test(st.topic)&&!matches.length)matches=[{id:'automation'}]
      }
      if(matches.some(k=>conflictFor(k,s.extra))){
        const k=matches.find(x=>conflictFor(x,s.extra)),other=conflictFor(k,s.extra)
        st.error='Противоречие в действующих материалах «'+k.title+'» и «'+other.title+'». Спросите эксперта отдела, какой порядок действует и при каких условиях нужно остановиться.'
        return draw('.ln-error')
      }
      if(matches.length===1)return pick(st,matches[0].id)
      st.suggestions=matches.map(k=>({id:k.id,title:k.title}))
      st.missing=!matches.length
      st.error=''
      draw('.ln-unmatched')
      if(st.missing&&s.status.online&&s.status.learn)confirm(st,'plan')
      return
    }
    if(form.id==='ln-import'){
      const profile=request(st)
      try{
        const raw=JSON.parse(data.json.trim().replace(/^```(?:json)?\s*|\s*```$/giu,''))
        const lesson=normalizeLesson(raw)
        $('#dialog').close()
        start(st,profile,{...lesson,id:'generated',source:'Импортированный урок'},'import')
      }catch{notice('Проверьте JSON. Нужны три шага, три критерия и один вопрос из шаблона, без ссылок или личных данных.')}
      return
    }
    if(!row)return
    if(form.id==='ln-ask'){
      const q=inputValue(data.question,1000,2)
      return ask(st,q,coach(row.lesson,row.step,q,row,s.extra))
    }
    if(form.id==='ln-practice'&&!row.finished&&!row.proof){
      const answer=inputValue(data.practice,1000,12)
      if(!complete(row)||answer!==row.practice.trim())return notice('Сначала пройдите шаги и отметьте критерии.')
      const hints=practiceTips(row.lesson,answer)
      if(hints.length){
        row.assisted=true
        if(!row.lesson.private&&row.origin!=='import')s.personal?.trouble(row.lesson.title)
        save(row)
        $('#ln-advice').textContent=hints[0]
        $('#ln-advice').scrollIntoView({block:'center'})
        return
      }
      row.proof=true
      row.reflection=''
      save(row)
      draw('#ln-stage')
      return
    }
    if(form.id==='ln-proof'&&row.proof&&!row.finished&&row.step===3&&complete(row)){
      const answer=inputValue(data.proof||'',600)
      const check=evidence(row,answer)
      const attempt=practiceFeedback(row.lesson,row.practice)
      if(attempt.tips.length){row.proof=false;save(row);return draw('#ln-result')}
      if(!check.ok){
        row.proofRetries++
        row.assisted=true
        save(row)
        const advice=$('#ln-proof-hint')
        advice.textContent=check.hint
        advice.scrollIntoView({block:'nearest'})
        return
      }
      row.verified=attempt.verified&&check.verified
      row.solo=row.verified&&!row.assisted&&!row.retries&&!row.proofRetries
      row.reflection=thoughtTask(row.lesson)[1]?.[Number(answer)]||answer
      row.finished=true;row.proof=false
      growth.change(item=>{item.lessons=Math.min(999999,item.lessons+1)},row)
      save(row)
      onSkill?.({id:row.lesson.id,title:row.lesson.title,topic:row.topic,goal:row.goal,tool:row.tool,solo:row.solo,verified:row.verified,
        helped:row.assisted||row.retries>0,lesson:row.lesson,studyId:row.id,retryOf:row.retryOf,origin:row.origin,private:!!row.lesson.private})
      draw('#ln-stage')
    }
  }
  async function action(act,value){
    const st=current(),row=st.active
    if(act==='ln-open')return begin($('#question')?.value.trim())
    if(act==='ln-new')return begin()
    if(act==='ln-change'){
      flush()
      if(!s.prefs.history&&row&&!row.finished&&!window.confirm('История отключена. Вернуться к настройке темы без сохранения попытки?'))return
      Object.assign(st,{active:null,details:true,error:'',showMap:false})
      return draw('#ln-goal')
    }
    if(act==='ln-tools'){
      const name=s.personal?.data().tools[Number(value)]
      if(name&&s.personal.enabled()){
        st.tool=name.slice(0,100)
        $('#ln-tool').value=st.tool
        $('#ln-tool').focus()
      }
      return
    }
    if(act==='ln-map')return go('skills')
    if(act==='ln-remove'){
      if(![...recent(),...outdated()].some(r=>r.id===value))return
      return modal('Удалить урок?',`<p>Урок, решение и вопросы по шагам будут удалены из истории этого браузера. Счётчик практики сохранится.</p>
        <div class="row">${btn('ln-delete','Удалить урок','Trash2','danger',value)}${btn('close','Отмена')}</div>`)
    }
    if(act==='ln-delete'){
      rows=rows.filter(r=>r.id!==value||!sameRole(r,s.thread))
      s.mastery?.forget?.(value)
      if(row?.id===value)Object.assign(st,empty(s.thread))
      write();$('#dialog').close();render();return
    }
    if(act==='ln-resume'){
      const found=recent().find(r=>r.id===value)
      if(!found)return notice('Урок недоступен. Проверьте профиль и срок действия материала.')
      flush()
      Object.assign(st,empty(s.thread),{topic:found.topic,goal:found.goal,tool:found.tool,before:found.before,outcome:found.outcome,level:found.mode,active:found,showMap:['map','outline'].includes(s.personal?.format())})
      go('learn');$('#ln-stage')?.focus({preventScroll:true});return
    }
    if(act==='ln-level'&&['new','pro'].includes(value)){
      st.level=value
      for(const b of document.querySelectorAll('.ln-pick'))b.setAttribute('aria-pressed',String(b.dataset.value===value))
      return
    }
    if(act==='ln-sample'){
      const sample=samples(s.thread)[Number(value)]
      if(!sample)return
      st.topic=sample.topic
      return pick(st,sample.id)
    }
    if(act==='ln-choose'&&st.suggestions.some(v=>v.id===value))return pick(st,value)
    if(act==='ln-generate'||act==='ln-import'||act==='ln-prompt'){
      if(!$('#ln-start')?.reportValidity())return
      const profile=request(st)
      if(act==='ln-generate')return confirm(st,'plan')
      if(act==='ln-prompt'||act==='ln-import'){
        if(act==='ln-prompt'){
          if(privateRequest(profile,s.extra))return notice('Разбирайте материалы отдела только локально.')
          return copy(portablePrompt(profile,st.topic,profile.goal))
        }
        return modal('Вставить готовый урок',`<p>Скопируйте запрос, вставьте его в выбранный чат с ИИ и перенесите сюда ответ в формате JSON. Проверьте, что тема и цель не содержат закрытых данных.</p>
          <div class="row">${btn('ln-prompt','Скопировать запрос','Copy')}</div><form id="ln-import"><label>Ответ в формате JSON<textarea name="json" rows="7" maxlength="16000" required></textarea></label>
          <button type="submit" class="primary">Открыть урок</button></form>`)
      }
    }
    if(act==='ln-confirm')return send()
    if(!row)return
    const lesson=row.lesson
    if(act==='ln-direct'&&!row.finished){
      row.direct=true;row.step=3;row.input='';save(row)
      return draw('#ln-stage')
    }
    if(act==='ln-fill'&&row.step===3&&!row.finished&&!row.proof){
      const field=$('#ln-result')
      field.value=fillPractice(row,field.form)
      input(field)
      field.focus()
      return
    }
    if(act==='ln-work'&&!lesson.private&&row.step===3&&(!lesson.quiz||row.answer===lesson.quiz.correct)){
      flush()
      return reviewWork(row)
    }
    if(act==='ln-fragment')return fragment.open(row)
    if(act==='ln-note'||act==='ln-memo'){
      if(lesson.private)return notice('Этот материал доступен только на время действия источника. Сохраните личный урок в истории.')
      const step=lesson.steps[row.step]||{title:'Практика',action:lesson.practice,check:lesson.criteria.join(' ')}
      const title=lesson.title+' · '+(row.step===3?'Практика':'Шаг '+(row.step+1))+ ' · '+step.title
      const source='Источник · '+lesson.source
      const guide={title,steps:[step.action,step.example||lesson.mistake,source],check:step.check}
      const message={role:'assistant',guide,text:[title,step.action,step.example,step.check,source].filter(Boolean).join('\n\n')}
      return act==='ln-note'?saveStep(message):openMemo(message)
    }
    if(act==='ln-fix'){row.proof=false;save(row);draw('#ln-result');return}
    if(act==='ln-scheme'){
      st.showMap=!st.showMap
      draw(st.showMap?'#ln-flow':'#ln-ask textarea')
      return
    }
    if(act==='ln-useful'){
      s.personal?.method(st.showMap?'Схема действий':row.method||'Пошаговое объяснение')
      return notice('Приём сохранён в профессиональной памяти.')
    }
    if(act==='ln-blocked')return copy('Подскажите, пожалуйста, какой порядок действует для '+(lesson.private?'моего отдела':'темы «'+lesson.title+'»')+
      ' на этапе «'+(lesson.private?'укажите действие':lesson.steps[row.step]?.title||'Практика')+'»? Ожидал(а) [результат], получилось [обезличенный пример]. Что проверить и при каком условии следует остановиться?')
    if(act==='ln-to-coach'){
      $('#ln-ask textarea')?.focus({preventScroll:true})
      $('.ln-coach')?.scrollIntoView({block:'start'})
      return
    }
    if(act==='ln-ask-ai')return confirm(st,'help')
    if(act==='ln-review'||act==='ln-review-ai'){
      const value=inputValue($('#ln-result').value,1000,3)
      if(act==='ln-review-ai')return confirm(st,'help',value)
      row.assisted=true
      save(row)
      const tips=practiceTips(lesson,value)
      const msg=tips[0]||'Найдите в решении подтверждение каждого критерия ниже. Если чего-то не хватает, дополните ответ и повторите проверку.'
      $('#ln-advice').textContent=msg
      return
    }
    if(act==='ln-copy'){
      const step=lesson.steps[row.step]
      return copy([step.title,step.action,step.why,step.example,step.check,lesson.source].join('\n\n'))
    }
    if(['ln-simple','ln-example','ln-reason'].includes(act)){
      const q=act==='ln-simple'?'Объясни проще':act==='ln-example'?'Покажи пример':(['Не вижу кнопку','Не понял термин','Результат другой'][Number(value)]||'Разбери мою попытку')
      row.method=act==='ln-example'?'Разбор на примере':act==='ln-simple'?'Объяснение простыми словами':'Вопрос по конкретной трудности'
      const count=row.talk.filter(t=>t.step===row.step).length
      const reply=row.step===3?{message:row.answer!==lesson.quiz?.correct&&lesson.quiz?lesson.quiz.hint:lesson.criteria[count%3],
        next:row.proof?thoughtTask(lesson)[3]:'Как вы это проверите на своих данных?'}:coach(lesson,row.step,q,row,s.extra)
      if(count>=2&&!row.finished)st.showMap=true
      ask(st,q,reply)
      return
    }
    if(act==='ln-quiz'&&lesson.quiz&&row.answer!==lesson.quiz.correct&&[0,1,2].includes(Number(value))){
      row.answer=Number(value)
      if(row.answer!==lesson.quiz.correct)row.retries++
      save(row);draw('.ln-card [role=status]');return
    }
    if(act==='ln-next'||act==='ln-step'){
      if(act==='ln-next'&&row.step<3){
        if(!row.done.includes(row.step))row.done.push(row.step)
        row.step++
      }else if(act==='ln-step'&&[0,1,2,3].includes(Number(value)))row.step=Number(value)
      row.input=''
      st.error=''
      save(row)
      draw('#ln-stage')
    }
  }
  globalThis.addEventListener?.('pagehide',flush)
  const fragment=installFragment({s,modal,notice,post,trackProvider,current,ask})
  s.learn={current,recent,outdated,storageHint,begin,restart,flush,managed}
  function startImport(raw){
    const lesson=normalizeLesson(raw)
    const st=current()
    if(!s.prefs.history&&st.active&&!st.active.finished&&!window.confirm('Открыть новый урок вместо текущего несохранённого?'))return
    flush()
    Object.assign(st,empty(s.thread),{topic:lesson.title})
    const profile=request(st)
    go('learn')
    start(st,profile,{...lesson,id:'generated',source:'Учебный пример из конструктора'},'import')
  }
  return {input,clear,action,submit,flush,begin,startImport}
}
