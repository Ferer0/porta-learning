import { btn, e, tool } from './views.mjs'
import { icon as i } from './icons.mjs'
import { defineTerms } from './explain.mjs'
import { questionTitles, suggestionBasis } from './review-local.mjs'
import { stepTip } from './step-tutor.mjs'
import { supportLevel } from './growth.mjs'
import { conditions, retainedConditions } from './work-conditions.mjs'
import { answersFor, additionsFor, draftBody, pending, revisionOwner, coachingFor, reviewLimits, stepBlockers } from './revision.mjs'

const plural=(n,one,few,many)=>n+' '+(n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many)
const link=(act,label,icon,value)=>btn('rev-'+act,label,icon,'rv-link',value)
const next=(act,label,value)=>btn('rev-'+act,label,'ArrowRight','primary rv-next',value)
const lines=items=>`<ul>${items.map(t=>`<li>${e(t)}</li>`).join('')}</ul>`
const fold=(label,icon,body,open=false)=>`<details class="rv-fold" ${open?'open':''}><summary>${i(icon,17)}${e(label)}${i('ChevronDown',15)}</summary>${body}</details>`
const describe=text=>e(defineTerms(text))
const row=(info,body)=>`<div class="rv-row"><span>${info}</span>${body}</div>`

function compareDraft(source,current){
  if(!source)return ''
  const {facts,limits}=conditions(source)
  const tokens=[...new Set([...facts,...limits].map(f=>f.phrase))]
  const mismatch=!retainedConditions(source,current)
  const edited=current.split('\n').map(line=>source.includes(line)?e(line):'<mark>'+e(line)+'</mark>').join('\n')
  const changes='<div class="rv-compare"><section><b>Исходное ТЗ</b><p>'+e(source)+'</p></section>'+
    '<section><b>Редакция · изменённые строки выделены</b><p>'+edited+'</p></section></div>'
  const tags=tokens.length?'<div class="rv-facts" aria-label="Условия исходника">'+tokens.map(v=>'<span>'+e(v)+'</span>').join('')+'</div>':''
  return tags+(mismatch?'<p class="rv-alert" role="status">Изменились числа или ограничения. Сверьте обе версии перед копированием, включая ответы руководителя.</p>':'')+
    fold('Сравнить оригинал и правки','FileText',changes,mismatch)
}
function draftPanel(r,n,open,source){
  const summary=fold('Сверить редакцию с исходным ТЗ','FileText',
    (open.length?'<strong>Осталось уточнить</strong>'+lines(open.map(q=>questionTitles[q.id]+' · '+q.why)):'<p>Проверьте числа, ограничения и результат по исходному тексту.</p>'))
  const answers=answersFor(r)
  const accepted=additionsFor(r)
  const edits=r.changes.length?fold(plural(r.changes.length,'правка','правки','правок')+' в тексте','PenLine',lines(r.changes)):''
  return `<div class="rv-draft">
    ${row('Рабочая редакция',link('copy','Скопировать ТЗ','Copy',n))}
    <div class="rv-sheet">
    ${answers.length?`<div class="rv-answers"><strong>Уточнения руководителя · имеют приоритет</strong>${lines(answers)}</div>`:''}
    ${draftBody(r).split('\n').map(line=>{
      const match=line.match(/^([^—\n]{1,34}) — (.+)$/u)
      return match?`<p><b>${e(match[1])}</b> ${e(match[2])}</p>`:`<p>${e(line)}</p>`
    }).join('')}
    <div class="rv-applied" ${accepted.length?'':'hidden'}><strong>Предложенные дополнения</strong>${lines(accepted)}</div></div>
    ${compareDraft(source,draftBody({...r,gapHints:false}))}${summary}${edits}
    ${r.suggestions.length?`<div class="rv-additions">
      <div class="rv-caption">${i('WandSparkles',17)}Предлагаю добавить · выбрано ${accepted.length} из ${r.suggestions.length}</div>
      <p>Это идеи на выбор. Отметьте подходящие пункты. Они войдут в копию ТЗ с пометкой «Предложенные дополнения».</p>
      ${r.suggestions.map((t,j)=>`<label class="rv-option"><input type="checkbox" data-addition="${n}" value="${j}" ${r.accepted.includes(j)?'checked':''}><span><small class="rv-basis">${e(suggestionBasis(t,source))}</small>${e(t)}</span></label>`).join('')}
    </div>`:''}
    <div class="rv-actions">${link('edit','Редактировать','PencilLine',n)}
    ${open.length?next('questions','К вопросам',n):next('plan','Перейти к плану',n)}</div>
  </div>`
}
function questionsPanel(r,n,open) {
  function group(title,items){
    if(!items.length)return ''
    return `<section class="rv-questions"><h4>${e(title)}</h4>${items.map(q=>`<div class="rv-ask">
      <b>${e(q.ask)}</b><p>${e(q.why)}</p>
      ${link('answer','Записать ответ','MessageSquareText',n+':'+q.i)}
    </div>`).join('')}</section>`
  }
  const answered=r.questions.map((q,i)=>({...q,i})).filter(q=>r.answers[q.i])
  return `${open.length?row('Спросите у руководителя',link('questions-copy','Скопировать вопросы','Copy',n)):
    `<p class="rv-clear">${i('CircleCheck',18)}${answered.length?'Все ответы внесены в ТЗ. Сверьте с ними план.':'Явных пробелов не обнаружено. Перед началом сверьте условия с исходником.'}</p>`}
    ${group('До начала работы',open.filter(q=>q.blocking))}
    ${group('До сдачи',open.filter(q=>!q.blocking))}
    ${answered.length?`<section class="rv-questions resolved"><h4>Уточнения в ТЗ</h4>${answered.map(q=>`<div class="rv-ask">
      <b>${e(q.ask)}</b><p>${e(r.answers[q.i])}</p>${link('answer','Изменить ответ','PenLine',n+':'+q.i)}
    </div>`).join('')}</section>`:''}
    <div class="rv-actions">${link('text','К тексту','ArrowLeft',n)}${next('plan','Перейти к плану',n)}</div>`
}

function planPanel(m,n,blocked,s) {
  const r=m.revision,g=m.guide,step=r.step,count=g.steps.length
  const completed=m.done||[],done=completed.length===count
  const active=s.thread.coach===r.uid
  const tip=stepTip(g,step)
  const rank=supportLevel(s,'brief')
  const conditions=[...answersFor(r),...additionsFor(r)]
  const required=stepBlockers(r,g.steps[step])
  const progress=`<div class="rv-progress" aria-label="Прогресс выполнения">${g.steps.map((_,j)=>btn('rev-step',String(j+1),completed.includes(j)?'Check':'','rv-dot'+(completed.includes(j)?' complete':''),n+':'+j,`aria-label="Перейти к шагу ${j+1}${completed.includes(j)?', отмечен':''}" aria-pressed="${step===j}"`)).join('')}</div>`
  const list=`<ol class="rv-steps">${g.steps.map((v,j)=>`<li><label><input type="checkbox" data-rev-done="${n}" value="${j}" ${completed.includes(j)?'checked':''} aria-label="Шаг ${j+1} выполнен"><span>${j+1}. ${describe(v)}</span></label>${tool('rev-step','Разобрать шаг '+(j+1),'ChevronRight',n+':'+j)}</li>`).join('')}</ol>`
  return `<div class="rv-plan">
    ${row(`Отмечено ${completed.length} из ${count}`,link('edit','Уточнить ТЗ','PencilLine',n))}
    ${blocked?`<div class="rv-alert">${i('CircleAlert',18)}<span>${required.length?'Для завершения этого шага нужен ответ. '+e(required.map(q=>q.ask).join(' ')):'Остались вопросы к руководителю. На этом шаге можно продолжать.'}</span>${link('questions','Уточнить','ArrowRight',n)}</div>`:''}
    ${conditions.length?fold('Условия для всех шагов','ClipboardCheck',lines(conditions),true):''}
    ${progress}
    <div class="rv-focus">
      <div class="rv-caption">${i('Route',18)}Шаг ${step+1} из ${count}${completed.includes(step)?' · отмечен':''}</div>
      <strong>${describe(g.steps[step])}</strong>
      ${rank>1?'':`<p>${describe(tip.hint)}</p>`}
      <div class="rv-check"><b>${i('CircleCheck',17)}Как проверить</b><p>${describe(tip.check)}</p></div>
      ${rank===0?`<p class="rv-prompt">${describe(tip.prompt)}</p>`:`${rank===2?'<p>С чего вы начнёте этот шаг?</p>':''}${link('full','Показать подробную подсказку','Lightbulb',n)}`}
      <div class="rv-actions">${link('ask',active?'Ответить в чате':'Спросить о шаге','MessageCircle',n)}
      ${required.length?next('questions','К связанным вопросам',n):!completed.includes(step)?btn('rev-finish',completed.length+1===count?'Отметить шаг':'Готово, дальше','Check','primary',n):
        !done?next('continue','К следующему шагу',n):link('leave','Обычный чат','LogOut',n)}</div>
    </div>
    ${done?`<div class="rv-finish"><strong>Все шаги отмечены. Проверьте результат самостоятельно</strong><p>${describe(g.check)}</p>
      ${blocked?'<p>Остались вопросы к руководителю. Сверьте с ним спорные условия до сдачи.</p>':''}</div>`:''}
    ${fold('Весь план','ListChecks',list,s.thread.mode==='pro')}
    ${g.method?fold('Почему такой порядок','Signpost',`<p>${describe(g.method)}</p>`):''}
    ${g.example?fold('Пример на других данных','Lightbulb',`<p>${describe(g.example)}</p>`):''}
    ${g.mistake?fold('Где легко ошибиться','CircleAlert',`<p>${describe(g.mistake)}</p>`):''}
    ${!done?fold('Итоговая самопроверка','ClipboardCheck',`<p>${describe(g.check)}</p>`):''}
  </div>`
}

export function revisionCard(m,n,s) {
  const r=m.revision,open=pending(r),blocked=open.filter(q=>q.blocking).length
  const tabs=[['text','Текст ТЗ','FileText',''],['questions','Вопросы','MessageSquareText',open.length],['plan','План','ListChecks',`${m.done?.length||0}/${m.guide.steps.length}`]]
  const lead=blocked?plural(blocked,'вопрос','вопроса','вопросов')+' до начала работы':open.length?'Есть уточнения до сдачи':'Можно перейти к плану'
  return `<section class="rv" id="rv-${n}" aria-label="Разбор технического задания">
    <div class="rv-top"><h3>Доработанное ТЗ</h3>${btn(blocked||open.length?'rev-questions':'rev-plan',lead,blocked?'CircleAlert':'CircleCheck','rv-status'+(blocked?' pending':''),n)}</div>
    <div class="rv-tabs" role="group" aria-label="Разделы доработки">${tabs.map(([tab,label,icon,amount])=>`<button type="button" data-act="rev-${tab}" data-value="${n}" aria-pressed="${tab===r.tab}" aria-controls="rv-panel-${n}">${i(icon,16)}${label}${amount!==''?`<small>${amount}</small>`:''}</button>`).join('')}</div>
    <div class="rv-panel" id="rv-panel-${n}">${r.tab==='text'?draftPanel(r,n,open,s?.thread?.messages?.[n-1]?.role==='user'?s.thread.messages[n-1].text:''):r.tab==='questions'?questionsPanel(r,n,open):planPanel(m,n,blocked,s)}</div>
    ${s.field&&!s.thread.branch?s.field.handoff(m,n):''}
    <div class="wk-bridge"><small>После сверки можно решить похожую задачу и сохранить свой способ в памятках.</small>${btn('wk-from','Проверить работу по ТЗ','FileCheck2',m.done?.length===m.guide.steps.length?'primary':'plain',n)}</div>
  </section>`
}

export function revisionStrip(thread){
  const owner=coachingFor(thread)
  if(!owner)return ''
  const {index,r,message}=owner
  return `<div class="rv-context">
    ${link('plan',`ТЗ · Шаг ${r.step+1} из ${message.guide.steps.length}`,'ListChecks',index)}
    <span>${e(message.guide.steps[r.step])}</span>
    ${tool('rev-leave','Выйти из работы по ТЗ','X',index)}
  </div>`
}

export function stepLinks(m,s) {
  const task=revisionOwner(s.thread,m.stepReply?.uid)
  if(!task||!m.stepReply||m.stepReply.index>=task.message.guide.steps.length)return ''
  const {index, message}=task
  const step=m.stepReply.index
  return `<div class="rv-actions rv-resume">${link('step','Вернуться к шагу '+(step+1),'ListChecks',index+':'+step)}
    ${!message.done?.includes(step)?btn('rev-finish','Шаг выполнен','Check','button',index+':'+step):''}</div>`
}

export function answerForm(r,n,j) {
  const q=r.questions[j]
  return `<form id="rv-reply" data-value="${n}:${j}" autocomplete="off">
    <b>${e(q.ask)}</b><p>${e(q.why)}</p>
    <label>${e(questionTitles[q.id])}<textarea rows="4" name="answer" required maxlength="${reviewLimits.answer}" placeholder="Внесите полученный ответ без личных или закрытых данных">${e(r.answers[j])}</textarea></label>
    <small>Ответ добавится в ТЗ и появится в плане. Он останется в этом браузере до отдельного согласия на отправку.</small>
    <div class="rv-actions">${r.answers[j]?link('reopen','Вернуть в вопросы','RotateCcw',n+':'+j):btn('close','Отмена')}<button class="primary" type="submit">Учесть в ТЗ</button></div>
  </form>`
}

export function followForm(text,step) {
  return `<form id="rv-follow" autocomplete="off">
    <p>Можно разобрать попытку локально или отправить её в OpenAI. При отправке модель получит профиль, краткое содержание задания, текущий шаг, критерий и уточнения с дополнениями. История чата останется в браузере.</p>
    <label>Вопрос по шагу ${step+1}<textarea name="attempt" maxlength="1024" rows="3" required>${e(text)}</textarea></label>
    <div class="rv-actions"><button type="submit" class="button" value="local">Разобрать локально</button><button type="submit" class="primary" value="online">В OpenAI · платно</button></div></form>`
}
