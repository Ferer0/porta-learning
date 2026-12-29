import { e, btn, describeIssue } from './views.mjs'
import { icon as i } from './icons.mjs'
import { findDept } from './mentor.mjs'
import { parseProfile } from './pocket.mjs'
import { assembledDraft, revisionOwner, coachingFor, validText } from './revision.mjs'
import { riskReason } from './privacy.mjs'
import { reviewWork, reviewExample, calculationExample } from './work-review.mjs'
import { withEvidence } from './work-evidence.mjs'
import {attach,release,evidence,fileTarget,withDescription} from './media-proof.mjs'
import { readWorkFile } from './work-file.mjs'
import { supportLevel } from './growth.mjs'
import { sameRole } from './learn-state.mjs'
import { privateTopic } from './learn-data.mjs'
import { mistakeButton, mistakeView, startMistake, mistakeInput, checkMistake,
  beginCorrection, correctionAdvice, finishCorrection, correctionResult } from './mistake.mjs'

const $=q=>document.querySelector(q)
const statuses={conflict:['Противоречие','CircleAlert'],missing:['Не найдено','CircleMinus'],check:['Сверить вручную','FileSearch'],found:['Есть в тексте','FileText']}
const displayedStatus=item=>item.verification==='conflict'?'conflict':item.status
const judgments={conflict:'Противоречие',manual:'Сверить вручную',agrees:'Согласуется по тексту'}
const latest=t=>coachingFor(t)||revisionOwner(t)
const hasMedia=d=>!!(d.media?.work?.length||d.media?.brief?.length)
const blank=()=>({brief:'',work:'',note:'',filter:'all'})
const viewLabel=s=>`<div class="learn-label">${i('FileCheck2',16)} ${e(findDept(s.thread.dept).name)} · ${e(s.thread.role)}</div>`
const header=(s,title,actions)=>`${viewLabel(s)}<div class="between learn-title"><h1>${title}</h1><div class="row">${actions}</div></div>`
const size=(target,max)=>`<small id="wk-${target}-count">${e(max)}</small>`
const workError='Уберите скрытые символы, личные данные и секреты.'
function activeLesson(s){
  const row=s.learn?.current?.()?.active, lesson=row?.lesson
  if(row?.id&&sameRole(row,s.thread)&&typeof lesson?.id==='string'&&!lesson.private&&!privateTopic(lesson))return row
}
// Основным текстом остаётся d[key]. В переписке только разделяем его на части.
function parts(d,key){
  const messages=d.parts?.[key]||[], prefix=messages.join('\n')
  if(!prefix||d[key]!==prefix&&!d[key].startsWith(prefix+'\n'))return {messages:[],prefix:'',tail:d[key]}
  return {messages,prefix,tail:d[key].slice(prefix.length+1)}
}
const together=(prefix,tail)=>prefix&&tail?prefix+'\n'+tail:prefix||tail
function conversation(d,key,tutor){
  const left=key==='brief',limit=left?8000:16000
  const {messages,prefix,tail}=parts(d,key)
  const title=left?'ТЗ и исходные данные':'Моя работа'
  const first=left?'Что нужно было сделать?':'Что получилось?'
  const hint=left?'Например, сравнить продажи за два месяца с учётом возвратов.':'Вставьте результат или загрузите документ.'
  const inputId=left?'wk-source':'wk-file',file=left?'Загрузить ТЗ':'Загрузить результат'
  const fileInfo=left?d.briefNote:d.note
  const length=Math.max(0,limit-prefix.length-(prefix?1:0))
  return `<section aria-label="${title}">
    <div class="wk-heading"><b><span>${left?1:2}</span> ${title}</b>${messages.length?btn('wk-join','Править весь текст','PencilLine','plain',key):''}</div>
    <div class="wk-stream"><div class="wk-ask" id="wk-${key}-intro">${first}</div>
    ${messages.map((x,j)=>`<div class="wk-piece"><div class="wk-heading"><small>${left?'Условие':'Ответ'} ${j+1}</small>${btn('wk-remove-part','Убрать','X','plain',key+':'+j)}</div>${e(x)}</div>`).join('')}</div>
    <label class="wk-entry" for="wk-${key}">${messages.length?(left?'Ещё одно условие':'Дополнение к результату'):(left?'Текст задания':'Текст работы')}</label>
    <textarea id="wk-${key}" name="${key}" ${prefix?'':'required'} rows="4" maxlength="${length}" aria-describedby="wk-${key}-intro wk-${key}-count" placeholder="${prefix?'Дополните или сразу переходите к проверке.':hint}">${e(tail)}</textarea>
    <div class="wk-meta">${btn('wk-add',left?'Добавить условие':'Добавить часть ответа','Plus','plain',key)}${size(key,d[key].length+' / '+limit.toLocaleString('ru-RU'))}</div>
    <div class="wk-doc">${btn(left?'wk-import':'wk-file',file,'Paperclip','button')}${left&&tutor?btn('wk-last','Взять ТЗ из чата','MessageSquareText','plain'):''}
      <input hidden type="file" id="${inputId}" aria-label="${file}" accept=".txt,.csv,.md,.docx,.xlsx"></div>
    ${fileInfo?`<small class="wk-file-note" role="status">${e(fileInfo)}</small>`:''}
    ${evidence(d,key)}
    ${left?`<p class="wk-limit" id="wk-limit" ${d.brief.length>limit?'':'hidden'}>Редакция больше 8 000 символов. Выберите часть ТЗ для проверки.</p>`:''}
  </section>`
}
function formView(s,d){
  const tutor=latest(s.thread)
  const model=s.status.workReview&&s.status.online&&!d.imported
  const progress=d.imported?'Импортированное задание проверяется локально без записи в карту навыков.':
    'В прогрессе учитываются число проверок, навык и результат тренировки без ваших текстов.'
  const examples=(s.rooms&&!d.imported?btn('rm-new','Передать коллеге','Layers','button','review'):'')+btn('wk-sample','Учебный пример','Lightbulb','button')+btn('wk-calc','Пример с ошибкой','FileSearch','button')
  const retry=d.before?.brief===d.brief
  const advice=d.before?.selected?.advice
  return `${header(s,'Проверка работы по ТЗ',examples)}
    <p class="learn-lead">Запишите требования и результат отдельно. Можно добавлять их по частям. При проверке учитывается и текст в полях.</p>
    ${correctionAdvice(d)||(retry?`<p class="wk-retry"><b>Повторная попытка.</b> ${e(advice||'Исправьте работу и повторите проверку с тем же ТЗ, чтобы сравнить результаты.')}</p>`:'')}
    <form id="wk-form" autocomplete="off"><fieldset class="wk-fields" ${s.busy?'disabled':''}>
      <div class="wk-grid">${conversation(d,'brief',tutor)}${conversation(d,'work')}</div>
      <small class="wk-drag">Документ добавится отдельным фрагментом. До 2 МБ на документ · TXT, CSV, MD, DOCX и XLSX. В каждой ленте до четырёх медиа по 25 МБ. Для анализа фото, видео и аудио добавьте описание.</small>
      ${d.before?`<p id="wk-recheck" class="wk-retry" role="status" ${d.before.brief===d.brief?'hidden':''}>ТЗ изменилось. При следующей проверке условия будут сопоставлены заново.</p>`:''}
      <div class="wk-consent">
        <div class="wk-info">${i('Lock',17)}<span>Используйте обезличенные данные. Текст и разбор остаются в этой вкладке до смены чата или перезагрузки. ${progress}</span></div>
        ${model?`<label class="inline"><input name="online" type="checkbox" value="yes">Разрешаю одну платную проверку в OpenAI. Передать оба текста и рабочий профиль без файла и истории чата.</label>`:'<small>Проверка в браузере без отправки текста в OpenAI.</small>'}
      </div>
      <div class="between wk-submit">${btn('wk-clear','Очистить','RotateCcw','plain')}
        <button class="primary" type="submit" ${s.busy?'disabled':''}>${i('ScanText',19)}<span>${s.busy?'Идёт проверка…':'Проверить работу'}</span></button></div>
    </fieldset></form>`
}
const counts=r=>Object.fromEntries(Object.keys(statuses).map(status=>[status,r.items.filter(x=>displayedStatus(x)===status).length]))
const basisLabel=v=>v.fromBrief?'Условие ТЗ':'Основание в работе'
const clipboardText=r=>[
  'Проверка по ТЗ · '+(r.provider==='openai'?'OpenAI':'локальная сверка'),
  ...(r.checks||[]).map(v=>['Сверка на устройстве · '+judgments[v.state],v.title,
    v.basis&&basisLabel(v)+' — '+v.basis,'Фрагмент — '+v.claim,v.advice].filter(Boolean).join('\n')),
  ...r.items.map((row,j)=>[(j+1)+'. '+row.requirement,statuses[displayedStatus(row)][0],row.evidence,row.advice].join('\n')),
  'Наличие фрагмента не подтверждает правильность работы. Перед сдачей проверьте факты и исходный файл.'
].join('\n\n')

function retryResult(previous,report){
  const old=previous?.checks||[],now=report.checks||[]
  const conflicts=old.filter(v=>v.state==='conflict')
  if(!conflicts.length)return ''
  let resolved=0,unknown=0
  for(const item of conflicts){
    const matches=now.filter(v=>v.key===item.key)
    if(matches.length!==1||old.filter(v=>v.key===item.key).length!==1||matches[0].state==='manual')unknown++
    else if(matches[0].state==='agrees')resolved++
  }
  const left=conflicts.length-resolved-unknown
  return `<p class="wk-retry" role="status"><b>Повторная проверка.</b>
    ${resolved?'Теперь согласуются с числами в тексте — '+resolved+'. ':''}
    ${left?'Сохранились противоречия — '+left+'. ':''}
    ${unknown?'Пунктов без сопоставимых данных — '+unknown+'. Проверьте, все ли исходные значения остались в работе.':''}</p>`
}

function numberChecks(report){
  const checks=report.checks||[]
  if(!checks.length)return ''
  const conflicts=checks.filter(v=>v.state==='conflict').length
  const cards=checks.map((v,index)=>{
    const proof=v.basis?`<div class="wk-proof"><b>${basisLabel(v)}</b> ${e(v.basis)}</div>`:''
    const body=`${proof}<blockquote>${e(v.claim)}</blockquote><p>${e(v.advice)}</p>`
    if(v.state==='agrees')return `<details class="wk-fact agrees"><summary>${i('FileSearch',17)}${e(v.title)}${i('ChevronDown',16)}</summary>${body}</details>`
    return `<article class="wk-fact ${v.state==='conflict'?'conflict':'manual'}">
      <h3 id="wk-check-${index}">${i('CircleAlert',18)}${e(v.title)}</h3>${body}
      <div class="mk-actions">${btn('wk-correct','К фрагменту работы','PencilLine','plain',index)}${mistakeButton(v,index)}</div>
    </article>`
  }).join('')
  return `<section class="wk-numbers" aria-labelledby="wk-numbers-title">
    <div class="between"><h2 id="wk-numbers-title">Сверка условий на устройстве</h2>
      ${conflicts?`<span class="wk-flag">Противоречий — ${conflicts}</span>`:''}</div>
    ${cards}
    ${report.unchecked?`<p class="learn-warn">За пределами списка осталось сопоставлений — ${e(report.unchecked)}. Разделите работу на части и повторите проверку.</p>`:''}
  </section>`
}
function reportView(s,d){
  const r=d.report, tally=counts(r),rank=supportLevel(s,'verify')
  const old=d.before?.brief===d.brief?d.before:null
  const delta=old&&old.provider===r.provider?r.items.filter(item=>item.status==='found'&&old.items.some(o=>o.requirement===item.requirement&&o.status!=='found'&&o.verification!=='conflict')).length:0
  const filters=['all',...Object.keys(statuses)].filter(id=>id!=='conflict'||tally.conflict).map(id=>{
    const [label,glyph]=statuses[id]||['Все','List']
    return btn('wk-filter',label+' '+(id==='all'?r.items.length:tally[id]),glyph,'wk-filter '+id,id,`aria-pressed="${d.filter===id}"`)
  }).join('')
  const entries=r.items.map((row,index)=>{
    const {requirement,evidence,advice}=row,status=displayedStatus(row)
    if(d.filter!=='all'&&d.filter!==status)return ''
    const [label,glyph]=statuses[status]
    const quoted=!!evidence&&d.work.includes(evidence)
    const detail=status==='found'?(row.verification==='agrees'?'См. сверку чисел':row.verification==='manual'?'Сверьте расчёт вручную':'Сверьте с источником'):quoted?'Фрагмент найден':''
    const hide=status!=='conflict'&&rank>0&&(status==='found'||rank>1&&status==='check'||rank>2)
    const shown=status==='conflict'&&r.checks?.some(v=>v.claim===evidence)
    return `<article class="wk-item ${status}">
      <div><span class="wk-badge">${i(glyph,16)}${label}</span>${detail?`<small class="wk-detail">${detail}</small>`:''}</div>
      <div><h3 id="wk-item-${index}">${e(requirement)}</h3><p class="wk-evidence">${quoted?'«'+e(evidence)+'»':e(evidence)}</p>
      ${shown?'':hide?btn('wk-help','Как проверить','Lightbulb','plain',index):`<p class="wk-advice">${i('ArrowRight',16)}${e(advice)}</p>`}${quoted&&!shown?btn('wk-evidence','К фрагменту работы','PencilLine','plain',index):''}${shown?'':mistakeButton(row,index)}</div>
    </article>`
  }).join('')
  const provider=r.provider==='openai'?'OpenAI':'Локальная сверка'
  return `${header(s,'Сверка с ТЗ',(s.rooms&&!d.imported?btn('rm-new','Передать коллеге','Layers','button','review'):'')+btn('wk-copy','Копировать','Copy','button')+btn('wk-edit','Исправить работу','PencilLine','primary'))}
    <p class="learn-lead">${provider} · ${delta?'Новых подтверждений по сравнению с прошлой проверкой — '+delta+'. ':''}«Есть в тексте» отмечает наличие фрагмента. Сверьте исходные числа с документом, а срок с отметкой об отправке.</p>
    ${r.fallback?`<p class="learn-warn">${e(describeIssue(r.issue))} Показана локальная проверка. Если запрос уже ушёл в OpenAI, возможны расходы.</p>`:''}
    ${correctionResult(d)}${retryResult(old,r)}${numberChecks(r)}
    ${r.manualReview?'<p class="wk-retry" role="status">Нужна ручная проверка. Не удалось однозначно сопоставить условия. Укажите название поля, значение и единицу рядом друг с другом.</p>':''}
    ${d.before&&d.before.brief!==d.brief?'<p class="wk-retry">Проверена новая редакция ТЗ. Предыдущие результаты не засчитывались.</p>':''}
    ${s.trainingPlan?.next(d)||''}
    ${r.remaining?`<p class="learn-warn">За пределами разбора осталось условий — ${r.remaining}. Проверьте их отдельно.</p>`:r.items.length===10?'<p class="learn-warn">В одном разборе до 10 условий. Проверьте оставшиеся пункты отдельно.</p>':''}
    ${r.checks?.length?'<h2 class="wk-coverage">Требования ТЗ</h2>':''}
    <div class="wk-filters" role="group" aria-label="Показать требования">${filters}</div>
    <section class="wk-items" aria-label="Проверка по пунктам">${entries||'<p class="wk-empty">Таких пунктов в разборе нет.</p>'}</section>
    <details class="learn-fold"><summary>${i('FileText',18)}Исходные тексты${i('ChevronDown',16)}</summary>
      <b>Техническое задание</b><p>${e(d.brief)}</p><b>Ваша работа</b><p>${e(d.work)}</p></details>
    <div class="between learn-end"><span>Потренируйте самостоятельную проверку на других данных.</span>${btn('skill-start','Потренироваться','GraduationCap','button','verify')}</div>
    <div class="learn-foot">${btn('wk-clear','Новая проверка','Plus','plain')}<a href="#skills">Карта навыков ${i('ArrowRight',16)}</a></div>`
}
export function workPage(s){
  const d=s.work||blank()
  const back=d.lessonId&&activeLesson(s)?.id===d.lessonId
    ? `<div class="mk-lesson-link"><a href="#learn">${i('ArrowLeft',16)}Вернуться к уроку</a><small>Здесь вы правите копию. Решение в уроке останется прежним.</small></div>` : ''
  return `<div class="sub learn wk-page">${back}${d.training?.open?mistakeView(d):d.report?reportView(s,d):formView(s,d)}</div>`
}

export function workIntent(input){
  const m=input.trim().match(/^(?:(?:пожалуйста|можешь)[, ]+)?(?:провер(?:ь(?:те)?|ить|ка)|свер(?:ь|ить))(?:,\s*пожалуйста,?)?\s+(?:(?:мою|мой|выполненную|готовую|выполненной|этой|моей)\s+){0,2}(?:работ[уы]|результат|выполнение|отч[её]т)(?:\s+по\s+(?:этому\s+)?тз)?(?:[!?.:]*$|[ \t]*(?:[:—–-]|\r?\n|\.\s)\s*([\s\S]+)$)/iu)
  return m?{work:(m[1]||'').trim()}:null
}
export function installWork({s,render,modal,notice,copy,post,trackProvider,growth,onSkill}){
  s.work=blank()
  let deferred
  function askReplace(fn){
    deferred=fn
    modal('Заменить текущий текст?',`<p>Предыдущая проверка и введённые данные исчезнут из этой вкладки.</p><div class="row">${btn('wk-confirm','Продолжить','Check','primary')+btn('close','Отмена')}</div>`)
  }
  function show(next,focus=''){
    if(next.media!==s.work.media)release(s.work)
    s.work=next
    if(location.hash!=='#work')history.pushState(null,'','#work')
    render()
    if(focus)$(focus)?.focus()
    else $('#content')?.focus()
  }
  function open(r,work='',fromChat=false){
    const brief=r?assembledDraft(r):''
    const d=s.work
    const reset=()=>{
      if(fromChat&&$('#question'))$('#question').value=''
      show({...blank(),brief,work},brief?'#wk-work':'#wk-brief')
    }
    if(!work&&(!brief||brief===d.brief)&&(d.brief||d.work))return show(d)
    if(hasMedia(d)||d.work||d.brief&&d.brief!==brief)return askReplace(reset)
    reset()
  }
  function fromLesson(row){
    const d=s.work
    const unavailable='Откройте доступный учебный пример в своём профиле. Материалы отдела остаются в уроке.'
    if(!row||row!==activeLesson(s))return notice(unavailable)
    if($('#ln-result')?.validity?.customError)return notice('Проверьте решение в уроке. '+workError)
    const load=()=>{
      if(row!==activeLesson(s)||d!==s.work)return notice(unavailable)
      const {practice,criteria}=row.lesson,work=row.practice||''
      if(!validText(practice,8000)||!Array.isArray(criteria)||criteria.length!==3||
          !criteria.every(v=>validText(v,8000))||!validText(work,1000,true))return notice('Проверьте задание и критерии урока. '+workError)
      const brief=[practice,'','Критерии приёмки',...criteria.map(v=>'• '+v)].join('\n')
      if(!validText(brief,8000)||riskReason(brief+' '+work))return notice('Проверьте длину и содержание задания. '+workError)
      // Переносим только задание, критерии и текст решения. Оценки,
      // переписка, разбор и ключи теста остаются внутри урока.
      show({...blank(),brief,work,lessonId:row.id,imported:row.origin==='import'},'#wk-work')
    }
    return hasMedia(d)||d.brief||d.work?askReplace(load):load()
  }
  function route(input){
    const found=workIntent(input)
    if(!found||s.thread.branch)return false
    if(found.work.length>16000){notice('Оставьте до 16 000 символов результата.');return true}
    open(latest(s.thread)?.r,found.work,true)
    return true
  }
  function edit(selected){
    const d=s.work
    if(!d.report)return
    const {provider,items,checks}=d.report
    const before={brief:d.brief,provider,items,checks,selected}
    show({...d,parts:selected?{...d.parts,work:[]}:d.parts,training:null,report:null,before,filter:'all'},'#wk-work')
    const field=$('#wk-work')
    if(selected&&field){
      const claim=selected.claim.replace(/\r\n?/gu,'\n')
      const at=claim?field.value.indexOf(claim):field.value.length
      if(at>=0)field.setSelectionRange(at,at+claim.length)
    }
  }
  function action(act,value){
    const d=s.work
    switch(act){
      case 'wk-from':{
        const r=s.thread.messages[Number(value)]?.revision
        if(r&&!s.thread.branch)open(r)
        break
      }
      case 'wk-add':
      case 'wk-join':{
        if(s.busy||!['brief','work'].includes(value))return
        const {messages,tail}=parts(d,value),limit=value==='brief'?8000:16000
        if(act==='wk-add'){
          if(!tail.trim())return notice('Сначала введите текст в это поле.')
          if(d[value].length>=limit-1)return notice('Места для дополнений нет. Перед проверкой можно сократить текст.')
          if(!validText(d[value],limit)||riskReason(d[value]))return notice(workError)
        }
        d.parts={...d.parts,[value]:act==='wk-add'?[...messages,tail]:[]}
        const scroll=$('#content')?.scrollTop
        show(d)
        const field=$('#wk-'+value)
        if(scroll!=null)$('#content').scrollTop=scroll
        field?.focus({preventScroll:true})
        field?.scrollIntoView?.({block:'nearest'})
        const stream=field?.closest?.('section')?.querySelector('.wk-stream')
        if(stream)stream.scrollTop=stream.scrollHeight
        return
      }
      case 'wk-remove-part':{
        const [key,index]=value.split(':'),j=Number(index)
        if(s.busy||!['brief','work'].includes(key)||!Number.isInteger(j))return
        const {messages,tail}=parts(d,key)
        if(!messages[j]||!window.confirm('Убрать этот фрагмент из ленты? Остальные данные сохранятся.'))return
        const keep=messages.filter((_,k)=>k!==j)
        d.parts={...d.parts,[key]:keep}
        d[key]=together(keep.join('\n'),tail)
        d[key==='brief'?'briefNote':'note']=''
        d.correction=null
        return show(d,'#wk-'+key)
      }
      case 'wk-confirm':{
        const fn=deferred
        deferred=null
        $('#dialog').close()
        return fn?.()
      }
      case 'wk-sample':
      case 'wk-calc':{
        const load=()=>show({...blank(),...(act==='wk-calc'?calculationExample:reviewExample),example:true},'#wk-work')
        return hasMedia(d)||d.brief||d.work?askReplace(load):load()
      }
      case 'wk-last':{
        const r=latest(s.thread)?.r
        if(!r)return
        const update=()=>show({...d,example:false,before:null,correction:null,parts:{...d.parts,brief:[]},briefNote:'',brief:assembledDraft(r)},'#wk-work')
        if(d.brief)return askReplace(update)
        return update()
      }
      case 'wk-import':return $('#wk-source')?.click()
      case 'wk-caption':{
        const [key,i]=value.split(':'),item=d.media?.[key]?.[i]
        if(!item||s.busy)return
        const max=key==='brief'?8000:16000
        try{
          const text=withDescription(d[key],item.caption||'',max)
          if(!validText(text,max)||riskReason(text+' '+d[key==='brief'?'work':'brief']))return notice(workError)
          d[key]=text;item.caption='';d.example=false;d.correction=null
          show(d,'#wk-'+key)
          return notice('Описание добавлено в конец текста. Проверьте его перед отправкой.')
        }catch(error){return notice(error.message)}
      }
      case 'wk-remove-media':{
        const [key,i]=value.split(':')
        release(d,key,Number(i));return show(d)
      }
      case 'wk-file':return $('#wk-file')?.click()
      case 'wk-evidence':{
        const row=d.report?.items?.[Number(value)]
        if(row?.evidence&&d.work.includes(row.evidence))return edit({claim:row.evidence,advice:row.advice})
        break
      }
      case 'wk-correct':{
        const selected=d.report?.checks?.[Number(value)]
        if(d.correction&&selected?.key!==d.correction.row.key)d.correction=null
        return edit(selected)
      }
      case 'wk-edit':
        if(d.correction?.result?.verified)d.correction=null
        return edit(null)
      case 'wk-mistake':
        if(startMistake(d,value))show(d,'#mk-title')
        break
      case 'wk-mistake-back':
        if(!d.training?.open)return
        d.training.open=false
        return show(d,'[data-act="wk-mistake"][data-value="'+d.training.value+'"]')
      case 'wk-mistake-hint':
        if(!d.training?.open||d.training.passed)return
        Object.assign(d.training,{hinted:true,solo:false,feedback:''})
        return show(d,'#mk-feedback')
      case 'wk-mistake-next':
        if(!d.training?.open)return
        startMistake(d,d.training.value,true)
        return show(d,'#mk-task')
      case 'wk-mistake-edit':{
        const selected=beginCorrection(d)
        if(selected)return edit(selected)
        break
      }
      case 'wk-mistake-retry':
        if(d.correction?.result)return edit({claim:d.correction.result.after||'',advice:d.correction.topic.back})
        break
      case 'wk-clear':return d.brief||d.work||d.media?askReplace(()=>show(blank(),'#wk-brief')):show(blank(),'#wk-brief')
      case 'wk-copy':return copy(clipboardText(d.report))
      case 'wk-filter':
        if(value==='all'||Object.hasOwn(statuses,value)){d.filter=value;show(d,'[data-act="wk-filter"][data-value="'+value+'"]')}
        break
      case 'wk-help':{
        const y=$('#content')?.scrollTop
        growth.help('verify')
        show(d)
        $('#content').scrollTop=y
        break
      }
    }
  }
  function input(field){
    if(field.dataset?.hmCaption){
      const [key,i]=field.dataset.hmCaption.split(':')
      const item=s.work.media?.[key]?.[i]
      if(item)item.caption=field.value
      return
    }
    if(s.work.training?.open)return mistakeInput(s.work.training,field.name,field.value)
    if(!['wk-brief','wk-work'].includes(field.id))return
    const d=s.work,limit=field.name==='brief'?8000:16000
    d[field.name]=together(parts(d,field.name).prefix,field.value)
    if(field.name==='brief'&&d.before&&d.before.brief!==d.brief)d.correction=null
    const warning=$('#wk-recheck')
    if(warning)warning.hidden=d.before.brief===d.brief
    $('#'+field.id+'-count').textContent=d[field.name].length+' / '+limit.toLocaleString('ru-RU')
    $('#wk-limit').hidden=d.brief.length<=8000
    const box=$('#wk-form')?.elements.online
    if(box){box.checked=false;change(box)}
  }
  function change(field){
    if(field.name==='online'&&field.form?.id==='wk-form'){
      field.form.querySelector('[type=submit] span').textContent=field.checked?'В OpenAI · платно':'Проверить работу'
    }
  }
  async function drop(section,files){
    const key=section.querySelector('#wk-brief')?'brief':'work'
    const type=fileTarget(files)
    if(!type)return
    const target=type==='media'?section.querySelector('[data-media]'):section.querySelector(key==='brief'?'#wk-source':'#wk-file')
    if(target)return file(target,Array.from(files))
  }
  async function file(field,files=Array.from(field.files||[])){
    const file=files[0],d=s.work
    if(field.dataset.media){
      if(s.busy)return
      try{attach(d,field.dataset.media,files);show(d)}catch(err){notice(err.message)}
      field.value='';return
    }
    const key=field.id==='wk-source'?'brief':'work',max=key==='brief'?8000:16000
    if(!file||s.busy)return
    field.value=''
    const load=async()=>{
      try{
        const orig=d[key]
        const {text,note}=await readWorkFile(file)
        if(s.work!==d||s.busy||!field.isConnected||d[key]!==orig)return
        const {messages,tail}=parts(d,key)
        const chunks=[...messages,...(tail.trim()?[tail]:[]),text.replace(/\r\n?/gu,'\n').trim()]
        const next=chunks.join('\n')
        if(next.length>max)return notice('С документом получится '+next.length+' символов при лимите '+max+'. Сократите текст или выберите другой файл.')
        if(!validText(next,max))return notice(riskReason(next)||workError)
        d.parts={...d.parts,[key]:chunks};d[key]=next;d[key==='brief'?'briefNote':'note']=note;d.example=false;d.correction=null
        show(d,'#wk-'+key)
        notice('Файл прочитан на устройстве. Проверьте текст перед отправкой.')
      }catch(error){if(s.work===d)notice(error.message)}
    }
    return load()
  }
  async function submit(form,data){
    if(s.work.training?.open){
      const t=s.work.training
      checkMistake(t,data)
      return show(s.work,t.passed?'#mk-success':'#mk-feedback')
    }
    const d=s.work,thread=s.thread
    const brief=together(parts(d,'brief').prefix,data.brief).trim(),work=together(parts(d,'work').prefix,data.work).trim()
    if(!brief||!work)return notice('Добавьте и техническое задание, и готовую работу.')
    if(brief.length>8000||work.length>16000)return notice('Лимит ТЗ — 8 000, результата — 16 000 символов. Сократите текст.')
    const issue=riskReason(brief+' '+work)
    if(!validText(brief,8000)||!validText(work,16000)||issue)return notice(issue||workError)
    const online=data.online==='yes'
    if(online&&(d.imported||!(s.status.online&&s.status.workReview)))return notice('Режим изменился. Материалы не отправлены.')
    const payload={...parseProfile(thread),brief,work}
    const local=()=>({...reviewWork(payload),provider:'local'})
    let result
    if(online){
      s.busy=true
      render()
      try{
        const response=await post('work-review',{...payload,online:true,confirmed:true})
        result=response.provider==='openai'&&Array.isArray(response.items)?withEvidence(payload,response):{...local(),fallback:true,issue:response.issue}
      }catch{result={...local(),fallback:true,issue:'network'}}
      finally{s.busy=false}
      trackProvider(result)
    }else result=local()
    if(s.thread!==thread||d!==s.work)return
    Object.assign(d,{brief,work,report:result,filter:'all',training:null})
    finishCorrection(d,d.imported?undefined:onSkill)
    if(!d.example&&!d.imported){s.trainingPlan?.review(result);growth.change(row=>{row.checks++})}
    if(s.page==='work')show(d)
    else {render();notice('Результаты доступны в разделе «Проверка работы по ТЗ».')}
  }
  return {action,input,change,submit,route,drop,file,fromLesson,clear:()=>{deferred=null;release(s.work);s.work=blank()}}
}
