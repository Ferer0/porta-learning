import { e, btn } from './views.mjs'
import { icon as i } from './icons.mjs'
import { knowledge } from './knowledge.mjs'
import { profileKey } from './growth.mjs'

const reasons={
  wrong:['Не та тема','Добавьте формулировку, которую используют сотрудники, и объясните, как выбрать нужную тему.'],
  stale:['Устаревший совет','Сверьте инструкцию с действующим регламентом и укажите дату проверки.'],
  unclear:['Сложно понять','Покажите одно действие на учебном примере и назовите видимый результат.'],
  gap:['Пропущен шаг','Уточните, что должно быть готово до этого шага и как перейти к следующему.'],
  absent:['Нет материала','Запросите у эксперта проверенный пример и способ самопроверки.'],
  blocked:['Ответ не прошёл проверку','Уточните источник для цифр и правил. Отделите пример от обязательного условия.'],
  stuck:['Повторная трудность','Разбейте объяснение на короткие действия и добавьте пример частой ошибки.']
}
const choices=['wrong','stale','unclear','gap']
export function feedbackBar(m,n,k){
  if(m.note||m.branchCell)return ''
  const negative=choices.includes(m.feedback)
  const pin=k&&m.context?.topic===k.id&&!m.brief&&!m.media
  const checked=m.quality?.ok===true&&m.provider==='openai'
  return `<div class="feedback" aria-label="Оценка ответа">
    ${pin?btn('recall-pin','Запомнить','Pin','plain',n,'title="Сохранить эту тему и шаг в личной памяти"'):''}
    ${btn('feedback-good',m.feedback==='helpful'?'Помогло ✓':'Помогло','Check','plain',n,`aria-pressed="${m.feedback==='helpful'}"`)}
    ${btn('feedback-more',negative?reasons[m.feedback][0]:'Не помогло','MessageCircle','plain',n,`aria-pressed="${negative}"`)}
    ${checked||m.source?.retrieval==='semantic'?btn('feedback-info',checked?'Проверка ответа':'Поиск по смыслу','Info','plain',n):''}
  </div>`
}
export function installFeedback({s,modal,notice,remember,redraw,onWrong}){
  return (act,id)=>{
    const [index,code]=id.split('|')
    const m=s.thread.messages[index]
    if(m?.role!=='assistant'||m.note||m.branchCell)return
    if(act==='feedback-info')return modal('Как получен ответ',
      (m.source?.retrieval==='semantic'?'<p>Источник подобран по смысловой близости слов и понятий в материалах вашего отдела.</p>':'')+
      (m.quality?.ok?'<p>Проверены признаки выдуманных чисел, ссылок и правил. Автоматическая проверка может пропустить ошибку. Сверьте важные решения с первоисточником.</p>':''))
    if(act==='feedback-more')return modal('Что можно улучшить?',`<p>Оценка останется в этом браузере. В разделе «Предложения по улучшению» появится рекомендация без текста вопроса.</p>
      <div class="feedback-options">${choices.map(c=>btn('feedback-set',reasons[c][0],'MessageSquareText','button',index+'|'+c)).join('')}
      ${m.feedback?btn('feedback-set','Снять оценку','Undo2','plain',index+'|reset'):''}</div>`)
    if(act==='feedback-good')m.feedback=m.feedback==='helpful'?undefined:'helpful'
    else if(act==='feedback-set'&&(choices.includes(code)||code==='reset')){
      m.feedback=code==='reset'?undefined:code
      document.querySelector('#dialog').close()
    }else return
    const top=document.querySelector('#transcript')?.scrollTop
    remember()
    redraw()
    if(document.querySelector('#transcript'))document.querySelector('#transcript').scrollTop=top
    if(m.feedback==='wrong'&&onWrong){onWrong(index);return}
    notice(!m.feedback?'Оценка снята.':s.prefs.history?'Спасибо за обратную связь.':'История отключена. Оценка останется в текущем чате.')
  }
}

// Один сигнал на ответ. Явная оценка имеет приоритет. Отказ сети не является пробелом в знаниях.
export function problemRows(s){
  const t=s.thread
  const threads=[t,...(s.prefs?.history===false?[]:s.state?.threads||[]).filter(row=>row.id!==t.id&&profileKey(row)===profileKey(t))]
  const groups=new Map()
  for(const thread of threads){
    if(thread.branch)continue
    const counted=new Set()
    for(const m of thread.messages||[]){
      if(m.role!=='assistant'||m.branchCell||m.note||m.feedback==='helpful')continue
      const reason=choices.includes(m.feedback)?m.feedback:m.issue==='output'?'blocked':
        m.fallback?'':m.missing&&!m.choices&&!m.privateSource?'absent':!m.curious&&m.context?.trouble>=3?'stuck':''
      if(!reason)continue
      const topic=knowledge.find(k=>k.id===m.source?.id&&(k.dept===t.dept||k.dept==='all'))
      const code=topic?.id||'manual',id=reason+'|'+code
      const row=groups.get(id)||{code,reason,title:topic?.title||'Без подтверждённой темы',count:0}
      if(counted.has(id))continue
      counted.add(id)
      row.count++
      groups.set(id,row)
    }
  }
  return [...groups.values()].sort((a,b)=>b.count-a.count)
}
export function problemPanel(s,available){
  const rows=problemRows(s)
  if(!rows.length)return ''
  return `<section class="problems"><div class="between"><h2>Где не хватило помощи</h2><small>Только у вас</small></div>
    <p>Оценки и затруднения в диалогах по должности «${e(s.thread.role)}». Правки попадут в память отдела после проверки экспертом.</p>
    ${rows.map(r=>`<article>${i('MessageCirclePlus',20)}<div><b>${e(reasons[r.reason][0])} · ${r.count}</b>
      <small>${r.reason==='wrong'?'Подбор материала · нужно уточнение':e(r.title)}</small><p>${e(reasons[r.reason][1])}</p></div>
      ${s.thread.mode==='pro'?btn('idea-edit','Подготовить совет','PenLine','button',r.reason!=='wrong'&&available(s,r.code)?r.code:'manual'):''}</article>`).join('')}</section>`
}
