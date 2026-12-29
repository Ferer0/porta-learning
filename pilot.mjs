import { e, btn } from './views.mjs'
import { findDept, available } from './mentor.mjs'
import { cases } from './casebook.mjs'
import { expertFields, expertAnswer } from './expert-data.mjs'
import { personal } from './growth.mjs'
import { transferSummary } from './repeat-task.mjs'
import { experienceEnabled, gapTopic } from './experience-data.mjs'
import { gapConsent, installGapFlow } from './experience-ui.mjs'

const fieldNames={task:'Какая задача стоит перед вами?',attempt:'Что вы уже пробовали?',expected:'Какой результат ожидали?',question:'Что нужно уточнить у эксперта?'}
const listFields=row=>`<dl class="xp-fields">${Object.entries(fieldNames).map(([name,label])=>
  `<dt>${label}</dt><dd>${e(row[name])}</dd>`).join('')}</dl>`
const contextName=s=>e(findDept(s.thread.dept).name)
const mine=s=>s.experts?.mine||[]
export const reviewer=s=>s.account?s.account.rights==='expert':s.thread.mode==='pro'
const supports=s=>experienceEnabled(s)||['0.8','0.9'].includes(s.status?.release)

export function wrongOptions(s,m,n,active){
  if(!active||m.note||m.branchCell||s.thread.branch||m.media||m.brief)return ''
  const wrong=m.feedback==='wrong'
  if(!wrong&&!m.missing)return ''
  return `<section class="xp-offer">
    <strong>${wrong?'Попробуем выбрать другую тему':'Нужна помощь коллеги?'}</strong>
    <p>${wrong?'Уточните действие и предмет вопроса. В следующем поиске пропустим отклонённую подсказку.':'Можно выбрать материал вручную или передать эксперту один конкретный вопрос.'}</p>
    <div class="row">${btn('xp-refine','Уточнить вопрос','PenLine','button',n)}
    ${btn('xp-topic','Выбрать тему','BookOpen','button',n)}
    ${btn('xp-ask','Спросить эксперта','Users','primary',n)}
    ${experienceEnabled(s)&&!s.thread.study?btn('xp-gap-report','Сообщить о пробеле','Lightbulb','plain',n):''}</div></section>`
}
export function questionStatus(s){
  if(!s.experts||s.thread.branch)return ''
  const rows=mine(s).filter(q=>q.thread===s.thread.id)
  return rows.map(row=>`<section class="xp-status" id="xp-question-${e(row.id)}" tabindex="-1" aria-label="Вопрос эксперту"><div class="between"><b>${row.answer?'Эксперт ответил':'На рассмотрении у эксперта'}</b>
    ${btn('xp-refresh','Обновить','RefreshCw','plain',row.id)}</div>
    <p>${e(row.question)}</p>${row.answer?`<div class="xp-reply">${e(row.answer)}</div><small>Сверьте с регламентом отдела. Ответ не добавлен в общую память.</small>${s.field?btn('field-return','Вернуться к шагу','ArrowRight','button',row.id):''}`:
    '<small>Раздел «Предложения по улучшению» · Вопросы экспертам</small>'}</section>`).join('')
}
export function expertPanel(s){
  if(!s.experts||s.thread.branch)return ''
  const queue=reviewer(s)?s.experts.queue:[]
  const waiting=mine(s).filter(q=>!q.answer).length
  const demo=s.status.local?'Автономная демонстрация в этом браузере.':!s.account?'Локальная демонстрация. Режим «Я уже работаю» открывает учебную очередь.':'Вопросы видят их авторы и эксперты отдела.'
  const line=(q,respond)=>`<details class="xp-line"><summary><span>${e(q.question)}</span><small>${respond?'Ответить':q.answer?'Есть ответ':'В очереди'}</small></summary>
    ${listFields(q)}${q.answer?`<b>Ответ эксперта</b><p class="xp-reply">${e(q.answer)}</p>`:''}
    ${respond?btn('xp-reply','Написать ответ','MessageCircle','primary',q.id):s.state.threads.some(t=>t.id===q.thread)||s.thread.id===q.thread?
      btn('xp-thread','Открыть диалог','MessagesSquare','button',q.id):'<small>Исходный диалог не сохранён на этом устройстве.</small>'}
    </details>`
  return `<section class="xp-panel" id="expert-list"><div class="between"><h2>Вопросы экспертам</h2>${btn('xp-refresh','Обновить','RefreshCw','plain')}</div>
    <p>${demo} В память отдела попадают только отдельно проверенные памятки.</p>
    ${s.experts.error?'<p role="status">Не удалось обновить очередь. Нажмите «Обновить».</p>':''}
    ${reviewer(s)?`<h3>Ожидают ответа · ${queue.length}</h3>${queue.map(q=>line(q,true)).join('')}`:''}
    <details class="xp-mine" ${!queue.length&&mine(s).length?'open':''}><summary>Мои вопросы · ${mine(s).length} · Открыто ${waiting}</summary>
    ${mine(s).map(q=>line(q,false)).join('')||'<p>Ваши обращения появятся здесь и в диалоге.</p>'}</details>
    ${btn('xp-ask','Спросить эксперта','Users','button')}</section>`
}

function compose(s,draft){
  const max={task:320,attempt:420,expected:320,question:380}
  return `<form id="xp-edit" class="xp-form" autocomplete="off">
    <p>Отдел «${contextName(s)}». Оставьте только обезличенные данные. Диалог и вложения не передаются.</p>
    ${Object.entries(fieldNames).map(([name,label])=>`<label>${label}<textarea name="${name}" maxlength="${max[name]}" minlength="3" rows="2" required>${e(draft[name])}</textarea></label>`).join('')}
    <button class="primary" type="submit">Посмотреть перед отправкой</button></form>`
}

function searchExamples(check){
  if(!check?.examples?.length)return ''
  return `<details class="xp-benchmark"><summary>Проверка поиска · ${e(check.current)} из ${e(check.count)}</summary>
    <p>Один учебный набор для 12 отделов. Версия 0.7 · ${e(check.previous)} из ${e(check.count)}. Версия 0.8 · ${e(check.current)} из ${e(check.count)}. Здесь показаны примеры для отдела «${e(findDept(check.examples[0].dept).name)}».</p>
    <p>Оцениваем выбор источника или отсутствие ответа. Вопросы вымышлены, использовались при разработке и не входят в статистику сотрудников.</p>
    ${check.examples.map(row=>`<article><b>${e(row.question)}</b>
      <p>Ожидалось · ${e(row.expected)}</p><p>0.7 · ${e(row.before)}${row.before!==row.expected?' · ошибка':''}</p>
      <p>0.8 · ${e(row.actual)}${row.ok?' · совпало':' · ошибка'}</p></article>`).join('')}</details>`
}

export function progressPanel(s,report){
  const pilot=report?.pilot, local=transferSummary(s.thread,personal(s))
  const metric=(title,val,info)=>`<div><span>${title}</span><b>${e(val)}</b><small>${e(info)}</small></div>`
  const choice=`<label class="xp-consent"><input type="checkbox" id="pilot-share" ${s.experts?.sharing?.has(s.thread.dept)?'checked':''}>
      <span>Учитывать мою практику в отчёте отдела до закрытия страницы
      <small>Новые попытки · код профиля, навык, исход, признак повторения. Без текста и файлов. Хранение до 90 дней.</small></span></label>`
  const rate=report?.limits?.rate,cost=pilot?.cost
  const unitCost=cost&&rate&&pilot.successes&&cost.measured===cost.calls?
    (cost.tokens*rate/1000/pilot.successes).toLocaleString('ru-RU',{style:'currency',currency:'RUB'}):'—'
  const percentage=pilot?.participants?Math.round(pilot.independent*100/pilot.participants)+' %':'—'
  return `<section class="xp-panel xp-report"><div class="between"><h2>Результаты обучения</h2><small>${pilot?'Отдел «'+contextName(s)+'» · '+pilot.days+' дн. · v'+e(pilot.release):'Моя практика'}</small></div>
    ${pilot?`<div class="xp-grid">
      ${metric('Самостоятельно через сутки',percentage,pilot.independent+' из '+pilot.participants+' участников повтора')}
      ${metric('Затруднения',pilot.wrong,'Подсказки · '+pilot.hints)}
      ${metric('Вопросы экспертам',pilot.questions,'Получили ответ · '+pilot.answered)}
      ${metric('Расход на успех',unitCost,'Успешных повторов · '+pilot.successes)}
    </div><p>Доля участников, решивших хотя бы одну повторную задачу без подсказки. Учитываются переданные попытки. В демо участник определяется по браузеру.</p>
    <details><summary>Как считается стоимость</summary><p>Оценка всех расходов API отдела за период по заданной ставке, делённая на число самостоятельных повторов. Вызовы могут относиться к другим задачам. Прочерк означает, что нет повторов, ставки или полных данных о токенах.</p></details>`:
    `<div class="xp-grid">${metric('Своими силами',local.solo,'Всего решений · '+local.solved)}
      ${metric('Повтор без помощи',local.repeatSolo,'Всего повторов · '+local.repeatSolved)}
      ${metric('Ошибки',local.wrong,'Подсказки · '+local.hints)}</div>`}
    ${searchExamples(pilot?.search)}
    <div class="row"><a href="#skills" class="button">Открыть карту навыков</a></div>
    ${supports(s)&&!s.status.local?choice:''}</section>`
}

export function installPilot({s,post,modal,notice,redraw,openThread,storage,records,remember,render,refresh}){
  let draft,seq=0
  const state=s.experts={mine:[],queue:[],sharing:new Set()}
  const read=(key,fallback)=>{try{return JSON.parse((storage||localStorage).getItem(key))||fallback}catch{return fallback}}
  const write=(key,data)=>{try{(storage||localStorage).setItem(key,JSON.stringify(data))}catch{notice('Сохранить в этом браузере не удалось. Данные не отправлены.');return false}return true}
  const cacheKey=()=> 'happy-legacy:expert:1:'+s.thread.dept
  const scope=()=>s.thread.dept+'|'+s.thread.mode
  const gaps=installGapFlow({s,post,modal,notice,render,refresh,read,write,expert:reviewer})
  const reset=()=>{
    seq++
    gaps.reset()
    state.mine=[];state.queue=[];state.error=false;state.focusQuestion=null;draft=null
    s.external=[];s.decisions=[];s.access=null
    if(s.status.local){
      const rows=read('happy-legacy:casebook:1',[])
      s.decisions=Array.isArray(rows)?rows:[]
      const saved=read(cacheKey(),[])
      if(Array.isArray(saved))state.mine=saved.filter(q=>q&&typeof q.id==='string'&&typeof q.question==='string').slice(0,100)
      state.queue=state.mine.filter(q=>!q.answer)
    }
  }
  async function load(data={action:'list'}){
    const tag=++seq,guard=scope()
    const {dept,mode}=s.thread
    if(!supports(s))return false
    if(s.status.local){
      if(data.action==='list')return true
      const rows=state.mine.map(q=>({...q}))
      if(data.action==='ask')rows.unshift({...expertFields(data),thread:data.thread,id:crypto.randomUUID(),created:Date.now()})
      else{
        const q=rows.find(q=>q.id===data.id)
        if(!q||q.answer||!reviewer(s))return false
        q.answer=expertAnswer(data.answer)
      }
      if(!write(cacheKey(),rows.slice(0,100)))return false
      state.mine=rows.slice(0,100)
      state.queue=state.mine.filter(q=>!q.answer)
      return true
    }
    try{
      const answer=await post('expert',{dept,mode,...data})
      if(tag!==seq||guard!==scope())return false
      Object.assign(state,{mine:answer.mine,queue:answer.queue,gaps:answer.gaps||[],error:false})
      return true
    }catch(error){
      if(tag===seq)state.error=true
      if(data.action!=='list')throw error
      return false
    }
  }
  function wrong(index){
    const msg=s.thread.messages[index]
    if(!msg||msg.feedback!=='wrong'||msg.media||msg.brief)return
    if(msg===s.thread.messages.at(-1)){
      s.thread.context={topic:'',step:0,trouble:0,offered:false,awaitingLesson:false}
      remember()
    }
    modal('Уточним тему',`<p>${msg.source?.title?'Пропущу материал «'+e(msg.source.title)+'» при следующей попытке. ':''}Сам вопрос останется в чате. Укажите действие и предмет, который нужно проверить.</p>
      <div class="row">${btn('xp-refine','Уточнить вопрос','PenLine','primary',index)}${btn('xp-topic','Выбрать тему','BookOpen','button',index)}
      ${btn('xp-ask','Спросить эксперта','Users','button',index)}</div>`)
  }
  function edit(){modal('Спросить эксперта',compose(s,draft))}
  async function action(act,id){
    if(act.startsWith('xp-gap-'))return gaps.action(act,id)
    const t=s.thread,query=id!==''?t.messages[Number(id)-1]?.text:''
    if(act==='xp-refine'){
      const input=document.querySelector('#question')
      if(!input)return
      const rejected=t.messages[id]?.source?.id
      if(rejected)t.excludedId=rejected
      document.querySelector('#dialog').close()
      if(!input.value.trim())input.value=query||''
      input.dispatchEvent(new Event('input',{bubbles:true}))
      input.focus();input.setSelectionRange(input.value.length,input.value.length)
      return
    }
    if(act==='xp-topic'){
      const rejected=t.messages[id]?.source?.id
      return modal('Выбрать тему',`<p>Материалы отдела «${contextName(s)}». Выбор откроет разбор в этом чате без платного запроса.</p>
        <div class="xp-topics">${available(t.dept,s.extra).filter(k=>k.id!==rejected).map(k=>
          btn('xp-use',k.title,'BookOpen','button',k.id)).join('')}</div>`)
    }
    if(act==='xp-ask'){
      s.field?.cancelQuestion()
      if(!supports(s))return notice('Нужен сервер версии 0.8. Перезапустите портал.')
      draft={thread:t.id,question:query?.length<=380?query:''}
      return edit()
    }
    if(act==='xp-edit')return edit()
    if(act==='xp-refresh'){
      const ok=await load()
      if(s.thread===t&&s.page==='chat')state.focusQuestion=id
      redraw()
      notice(ok?'Вопросы обновлены.':'Очередь недоступна. Попробуйте ещё раз.')
      return
    }
    if(act==='xp-thread'){
      const row=mine(s).find(q=>q.id===id)
      const thread=[t,...s.state.threads].find(q=>q.id===row?.thread)
      if(thread)openThread(thread,false,id)
      return
    }
    if(act==='xp-reply'){
      const row=state.queue.find(q=>q.id===id)
      if(!row||!reviewer(s))return
      return modal('Ответить сотруднику',`${listFields(row)}
        <form class="xp-form" id="xp-answer" data-id="${e(id)}"><label>Подсказка и способ проверки
        <textarea name="answer" rows="4" minlength="3" maxlength="1200" required></textarea></label>
        <p>Только для автора вопроса. Для общей базы оформите отдельную памятку.</p>
        <label class="inline"><input name="confirm" required type="checkbox">Я проверил ответ и адресата</label>
        <button class="primary" type="submit">Отправить ответ</button></form>`)
    }
    if(act.startsWith('case-')&&reviewer(s)){
      const item=cases.find(k=>k.id===id&&k.dept===t.dept)
      if(!item||!supports(s))return notice('Обновите сервер и откройте нужный отдел.')
      const publish=act==='case-publish'
      return modal(publish?'Утвердить учебный пример?':'Отозвать учебный пример?',`<h3>${e(item.title)}</h3>
        <p>Версия ${item.version} · ${publish?'После проверки станет доступна кладовщикам. Материал останется учебным.':'Перестанет использоваться в новых подсказках.'}</p>
        <form id="xp-case" data-id="${id}" data-next="${publish?'publish':'revoke'}">
        <label class="inline"><input type="checkbox" name="confirm" required>Подтверждаю решение по этой версии</label>
        <button type="submit" class="primary">${publish?'Утвердить':'Отозвать'}</button></form>`)
    }
  }
  async function submit(form,data){
    const t=s.thread
    if(form.id==='xp-gap-confirm')return gaps.submit(data)
    if(form.id==='xp-edit'){
      draft={...expertFields(data),thread:t.id}
      return modal('Проверьте перед отправкой',`<p>Отдел «${contextName(s)}». ${s.status.local?'Только демонстрация в этом браузере.':s.account?'Эксперт вашего отдела получит четыре поля. Срок хранения до 90 дней.':'Учебную очередь увидят опытные профили этого отдела на локальном сервере. Хранение до 90 дней.'}</p>
        ${listFields(draft)}<form id="xp-confirm">${gapConsent(s,draft.question)}
        <label class="inline"><input name="confirm" type="checkbox" required>Проверил текст и согласен передать эти поля</label>
        <div class="row">${btn('xp-edit','Исправить','PenLine','button')}<button class="primary" type="submit">${s.status.local?'Сохранить в демо':'Передать эксперту'}</button></div></form>`)
    }
    if(!data.confirm)return
    s.busy=true
    let done=false,message,id
    try{
      if(form.id==='xp-confirm'&&draft?.thread===t.id){
        const share=experienceEnabled(s)&&data.shareGap==='yes'
        if(share&&!gapTopic(data.gap))return notice('Выберите тему пробела или снимите флажок учёта в сводке.')
        done=await load({action:'ask',confirmed:true,...draft})
        if(done){
          if(!t.messages.length)t.messages.push({role:'user',text:draft.question,privateSource:true})
          state.focusQuestion=mine(s).find(q=>q.thread===t.id)?.id
          s.field?.rememberQuestion(state.focusQuestion)
          remember();draft=null
          message=s.status.local?'Вопрос сохранён в демо.':'Вопрос появился в очереди отдела.'
          if(share){
            try{
              if(await gaps.signal(data.gap,'expert'))message+=' Тема учтена в сводке.'
            }catch{message+=' Учесть тему в сводке не удалось.'}
          }
        }
      }else if(form.id==='xp-answer'){
        done=await load({action:'reply',confirmed:true,id:form.dataset.id,answer:expertAnswer(data.answer)})
        message='Ответ доступен в исходном диалоге.'
      }else if(form.id==='xp-case'&&reviewer(s)){
        const item=cases.find(k=>k.id===form.dataset.id&&k.dept===t.dept)
        if(!item)return
        id=item.id
        const action=form.dataset.next
        if(s.status.local){
          const rows=[...s.decisions.filter(q=>q.id!==id),{id,version:item.version,
            status:action==='publish'?'published':'revoked',reviewer:'Эксперт демо',reviewedAt:new Date().toISOString()}]
          if(!write('happy-legacy:casebook:1',rows))return
          s.decisions=rows
        }else{
          const reply=await post('case',{dept:t.dept,mode:t.mode,action,id,version:item.version,confirmed:true})
          s.decisions=reply.decisions
        }
        records(s.records)
        message=action==='publish'?'Пример допущен к обучению.':'Пример отозван.'
        done=true
      }
    }finally{s.busy=false}
    if(done){
      document.querySelector('#dialog').close()
      redraw()
      if(id){
        const row=document.getElementById(id)
        if(row){row.open=true;row.scrollIntoView({block:'center'})}
      }
      notice(message)
    }
  }
  function onTransfer(event){
    const {dept,role,mode}=s.thread
    if(!state.sharing.has(dept)||s.status.local||!supports(s))return
    post('practice-event',{dept,role,mode,...event,id:crypto.randomUUID(),confirmed:true})
      .catch(()=>notice('Личный результат записан. Обновить отчёт отдела не удалось.'))
  }
  return {action,submit,wrong,onTransfer,reset,load,prepare(fields){draft={thread:s.thread.id,...fields};edit()}}
}
