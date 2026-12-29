import { tracks } from './ai-cases.mjs'
import { riskReason } from './privacy.mjs'

export const sizes={ask:700,follow:500,solo:700,reply:2000,retry:500,final:450}
export const empty=()=>({step:0,version:0,ask:'',follow:'',solo:'',reply:'',retry:'',final:'',picked:-1,proof:-1,source:'',attempts:0,quick:false,helped:false})
export const initial=()=>({current:'',focus:tracks[0].id,rows:{},dialogs:{}})
export function dialogFor(data,id){
  return data.dialogs[id]??={draft:'',pane:'mine',attempts:[],reviews:[]}
}
export function recordReview(data,t,r,problem){
  const d=dialogFor(data,t.id),g=t.independent[r.version]
  const mine=[r.solo,r.source==='real'?r.retry:'',r.final].filter(Boolean).join('\n')
  const answer=[r.source==='real'?r.reply:g.draft,problem?problem[1]:'Самопроверка пройдена'].join('\n')
  if(caution(mine)||caution(answer))return
  const last=d.reviews.at(-1)
  if(last?.mine===mine&&last.answer===answer)return
  d.reviews.push({mine,answer})
  if(d.reviews.length>12)d.reviews.shift()
}
export const joinPrompt=(ask,task)=>ask.trim()+'\n\nУчебные данные\n'+task.source
export const getTrack=id=>tracks.find(t=>t.id===id)
export function caution(value){
  return riskReason(value)||(/(?:https?:\/\/|www\.|[\u0000-\u0008\u000b-\u001f\u007f\p{Cf}])/iu.test(value)?'Уберите ссылки и скрытые символы.':'')
}
function words(text){
  return new Set(text.toLowerCase().match(/\p{L}{2,}/gu)||[]).size
}
export function questionIssue(text,follow=false){
  const risk=caution(text)
  if(risk)return risk
  if(/\[[^\]]*\]/u.test(text))return 'Замените все подсказки в квадратных скобках своими словами.'
  if(words(text)<(follow?3:4))return follow?'Уточните своими словами, что именно изменить и как это проверить.':'Опишите, что должен сделать ИИ, для кого и в каком виде нужен ответ.'
  if(!/[а-яa-z]{3}/iu.test(text))return 'Напишите запрос своими словами.'
  return ''
}
// Наблюдаемые подсказки. Мы не оцениваем смысл запроса по ключевым словам.
export function tips(text,track){
  const checks=[
    [/покупател|клиент|читател|оператор|руковод|началь|директор|менеджер|витрин|карточк|коллег|отч[её]т/iu,'Уточните, для кого нужен результат.'],
    [/фраз|предложени|строк|списк|пункт|слов|кратк|коротк|вывод|таблиц|тезис/iu,'Задайте формат, например одну фразу или короткий вывод.'],
    [track.id==='numbers'?/формул|покажи|расч[её]т|счита|вычисл|проверь|баз[аеу]/iu:/не\s|только|без\s|лишь|уточн|спрос|запроси|вопрос|если|исключи/iu,
      track.id==='numbers'?'Попросите показать расчёт и базу сравнения.':'Обозначьте границу того, что можно утверждать.']
  ]
  return checks.filter(([r])=>!r.test(text)).map(([,s])=>s)
}
export function feedbackFor(text,t){
 const patterns={
  card:[/дожд|защит|вод|промок|влаг/i,'Проверьте обещание про дождь. Что известно из описания?'],
  reply:[/срок|обещ|одобр|выплат|дат|завтра|решени/i,'Разделите факт регистрации заявки, решение и дату выплаты. Какие из них подтверждены?'],
  numbers:[/80|прирост|формул|баз[ауые]|исходн|перв[а-я]+ период/i,'От какого числа считаете прирост? Укажите базу и попросите показать формулу.']
 }
 const [test,question]=patterns[t.id]
 const hints=tips(text,t)
 if(!test.test(text))hints.unshift(question)
 return hints.length?hints.slice(0,2).join(' '):'Сверьте свою правку с разбором. '+t.example.why+'\nВозможный ответ\n'+t.example.good+'\nПопробуйте на другом примере без подсказки.'
}
export function correctionIssue(text,track){
  const missing=questionIssue(text,true)
  if(missing)return missing
  const cause={
    card:[/материал|нейлон|прочност|ткан|состав|свойств|характеристик|из чего|неподтвержд|выдум|втор[оую]|лишн/iu,'Назовите неподтверждённое свойство или фразу, которую нужно убрать.'],
    reply:[/срок|обещ|дат|достав|завтра|перевоз|подтвержд|переда|накладн|треть|склад/iu,'Укажите, какое обещание нужно убрать и какое событие проверить.'],
    numbers:[/прирост|формул|выч|изменени|баз[уыае]|разниц|относит|перв|исходн|40/iu,'Уточните, какую величину нужно пересчитать и с чем её сравнить.']
  }[track.id]
  return cause[0].test(text)?'':cause[1]
}
export function resultIssue(track,task,text){
  const v=text.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
  if(caution(v))return caution(v)
  if(words(v)<3||/\[[^\]]*\]/u.test(v))return 'Составьте готовый текст по условию. Одной отметки о выполнении недостаточно.'
  const nums=v.match(/\d+(?:[.,]\d+)?/gu)||[]
  if(task.exclude.test(v)||nums.length!==task.nums.length||!task.nums.every(n=>nums.includes(n))||!task.terms.every(r=>r.test(v))){
    if(track.id==='numbers')return 'Сверьте направление изменения и оба числа. Укажите число заказов и процент со знаком %. База для процента — первая неделя. Оставьте в выводе только два числа.'
    if(track.id==='card')return 'Сверьте название, цвет, меру и единицу со спецификацией. Оставьте только эти характеристики. Сохраните запись величин как в исходнике.'
    return 'Укажите последнее событие из журнала и у кого вы уточните следующий шаг. Уберите неподтверждённые обещания. Используйте слова из задания.'
  }
  if(track.id==='card'){
    // Проверяем закрытый набор допустимых фактов, а не список известных выдумок.
    const mug=task.nums.includes('450')
    const lexicon=mug
      ?/^(?:термокружк[аиу]|иней|графитов(?:ого|ый|ая|ом|ой)|графит|объ[её]м(?:ом|а)?|мл)$/u
      :/^(?:плед(?:а)?|берег|бежев(?:ый|ого|ом)|размер(?:ом|а)?|см|[xх])$/u
    const other=(v.match(/\p{L}+/gu)||[]).find(w=>!lexicon.test(w)&&!/^(?:цвет(?:а|ом)?|в|и|на|с|модель)$/u.test(w))
    if(other||/[?=<>±+%]|(?:^|\s)[−-]\s*\d/u.test(v))
      return 'В спецификации нет подтверждения'+(other?' для «'+other+'»':' для такой записи')+'. Оставьте название, цвет и '+(mug?'объём в мл.':'размеры в см.')
  }
  if(/(?<!\p{L})(?:не|нет|никогда|запрещено)(?!\p{L})/u.test(v))
    return 'Сверьте отрицание с исходными данными и опишите подтверждённое событие.'
  return ''
}
export function selfCheck(track,row){
  const task=track.independent[row.version]
  if(row.source==='real'&&caution(row.retry))return ['retry',caution(row.retry)]
  if(questionIssue(row.solo))return ['solo','Вернитесь к заданию и заполните запрос.']
  if(row.source==='real'){
    const bad=caution(row.reply)
    if(bad||words(row.reply)<3)return ['reply',bad||'Вставьте ответ из своего чата или выберите учебный пример.']
  }else if(row.source!=='demo')return ['source','Выберите, с каким ответом будете работать.']
  if(row.proof!==task.key)return ['proof',row.proof===-1?'Выберите основание для проверки.':'Перечитайте источник. Какой вывод можно обосновать именно этими данными?']
  const problem=resultIssue(track,task,row.final)
  return problem?['final',problem]:null
}
export function restoreAcademy(raw){
  const data=initial()
  if(typeof raw!=='string'||raw.length>300000)return data
  let src
  try{src=JSON.parse(raw)}catch{return data}
  if(getTrack(src?.focus))data.focus=src.focus
  const safe=(v,n)=>typeof v==='string'&&v.length<=n&&!caution(v)
  for(const t of tracks){
    const saved=src?.dialogs?.[t.id]
    if(saved){
      const d=dialogFor(data,t.id)
      if(safe(saved.draft,500))d.draft=saved.draft
      if(saved.pane==='answer')d.pane='answer'
      if(Array.isArray(saved.attempts))d.attempts=saved.attempts.filter(x=>safe(x,500)&&!questionIssue(x,true)).slice(-20)
      if(Array.isArray(saved.reviews))d.reviews=saved.reviews.filter(x=>safe(x?.mine,1700)&&safe(x?.answer,2600)).slice(-12).map(({mine,answer})=>({mine,answer}))
    }
    const from=src?.rows?.[t.id]
    if(!from||typeof from!=='object')continue
    const row=empty()
    for(const [key,max] of Object.entries(sizes)){
      const v=from[key]
      if(typeof v==='string'&&v.length<=max&&!caution(v))row[key]=v
    }
    for(const key of ['picked','proof'])if([0,1,2].includes(from[key]))row[key]=from[key]
    if(from.version===1)row.version=1
    if(from.quick===true)row.quick=true
    row.helped=from.helped===true
    if(Number.isInteger(from.attempts)&&from.attempts>0)row.attempts=Math.min(999,from.attempts)
    if(['real','demo'].includes(from.source)){
      row.source=from.source
      row.bound=typeof from.bound==='string'&&from.bound.length<=sizes.solo&&!caution(from.bound)?from.bound:row.solo
    }
    if(Number.isInteger(from.step)&&from.step>=0&&from.step<=5)row.step=from.step
    if(row.step>=2&&!row.quick&&questionIssue(row.ask))row.step=1
    if(row.step>=3&&!row.quick&&(row.picked!==t.guided.wrong||correctionIssue(row.follow,t)))row.step=2
    if(row.step>=4&&questionIssue(row.solo))row.step=3
    if(row.step===5&&selfCheck(t,row))row.step=4
    data.rows[t.id]=row
  }
  if(getTrack(src?.current)&&data.rows[src.current])data.current=src.current
  return data
}
export function summary(t,row){
  const task=t.independent[row.version]
  return [
    'Happy Mentor · '+t.title,
    'Самопроверка в тренажёре. Решение проверяет человек.',
    'Вариант '+(row.version+1)+' · '+(row.source==='real'?'Вставлен ответ из чата':'Учебный ответ')+' · попыток сверки '+row.attempts,
    'Задание\n'+task.task,
    'Запрос и исходные факты\n'+joinPrompt(row.solo,task),
    'Черновик\n'+(row.source==='real'?row.reply:task.draft),
    ...(row.source==='real'&&row.retry.trim()?['Повторный запрос\n'+row.retry]:[]),
    'Итог сотрудника\n'+row.final,
    'Основание\n'+task.choices[row.proof],
    'Для взаимопроверки\nНазовите источник каждого факта. Как могло измениться решение при одном другом условии? Затем дайте коллеге аналогичную задачу на новых данных.'
  ].join('\n\n')
}
