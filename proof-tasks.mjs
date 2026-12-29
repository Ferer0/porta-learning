// Вымышленные рабочие задачи. Одни правила в браузере и при проверке на сервере.
import { guard } from './teacher-logic.mjs'

export const tracks={
 prompt:{title:'Точный запрос',goal:'Сформулируйте задачу так, чтобы ИИ сохранил границу и не пообещал лишнего.'},
 context:{title:'Отбор контекста',goal:'Отберите актуальные факты и отсекайте старые решения перед отправкой в ИИ.'},
 verify:{title:'Сверка ответа',goal:'Пересчитайте вывод модели и исправьте его по исходным данным.'},
 cost:{title:'Расход токенов',goal:'Сравните затраты на один принятый результат с учётом всех попыток.'}
}
export const trackIds=Object.keys(tracks)
const work={
 warehouse:['Приёмка обуви','пар','пар(?:а|ы|у|е|ами|ах)?'],
 sales:['Обработка заказов','заказов','заказ(?:а|ы|ов|ам|ами|ах)?'],
 support:['Ответы клиентам','обращений','обращени[йяею]|обращени(?:ям|ями|ях)'],
 content:['Выпуск карточек','карточек','карточ(?:ек|к[аиу]|ками|ках)'],
 marketing:['Проверка баннеров','баннеров','баннер(?:а|ы|ов|ам|ами|ах)?'],
 hr:['Разбор анкет','анкет','анкет(?:а|ы|у|ами|ах)?'],
 it:['Обработка заявок','заявок','заяв(?:ок|к[аиу]|ками|ках)'],
 finance:['Сверка платежей','платежей','платеж(?:а|и|ей|ами|ах)?'],
 purchasing:['Проверка поставок','поставок','постав(?:ок|к[аиу]|ками|ках)'],
 logistics:['Подготовка отправлений','отправлений','отправлени[йяею]|отправлени(?:ям|ями|ях)'],
 analytics:['Сверка отчётов','отчётов','отчет(?:а|ы|ов|ам|ами|ах)?'],
 management:['Согласование проектов','проектов','проект(?:а|ы|ов|ам|ами|ах)?']
}
const readers=[['руководителя','руководител|начальник'],['коллеги','коллег'],['менеджера','менеджер']]
const norm=s=>s.toLowerCase().replaceAll('ё','е').replace(/\s+/gu,' ').trim()
export const estimate=s=>Math.ceil(Array.from(s.trim()).length/3)
const isInt=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
export function validSpec(x){
 return x&&trackIds.includes(x.skill)&&isInt(x.seed,1,1000000000)&&isInt(x.round,1,1000000)&&typeof x.repeat==='boolean'
}
export function publicSpec({skill,seed,round,repeat}){
 return {skill,seed,round,repeat}
}
function numbers(text){return (text.match(/\d+/gu)||[]).map(Number)}
function required(condition){if(!condition)throw new TypeError('INVALID_PRACTICE')}

// Из одного номера восстанавливается задание без записи черновика и ключа ответа.
export function exercise(dept,spec){
 required(Object.hasOwn(work,dept)&&validSpec(spec))
 const {seed,round,skill,repeat}=spec
 const [title,unit,rx]=work[dept]
 const [audience,stem]=readers[(seed+round)%3]
 let state=(seed+round*7919)%2147483647
 const rnd=n=>{state=state*48271%2147483647;return state%n}
 const common={title,audience,stem,skill,repeat}
 if(skill==='cost'){
  const input=230+rnd(28)*10,output=45+rnd(14)*5,runs=repeat?3:2
  const alt=150+rnd(12)*10,reply=40+rnd(10)*5
  const a=[input,output,1],b=[alt,reply,runs],swap=rnd(2)
  if(swap||input+output===(alt+reply)*runs)a[0]+=15
  if(a[0]+a[1]===(alt+reply)*runs)a[0]+=10
  const [left,right]=swap?[b,a]:[a,b]
  const label=(t,[i,o,r])=>`${t} · вход ${i}, выход ${o} токенов за вызов. Вызовов — ${r}.`
  const facts=[label('А',left),label('Б',right),'Оба результата приняты. Других вызовов не было. Цены не сравниваем.']
  const total=([i,o,n])=>(i+o)*n
  const l=total(left),r=total(right),answer=Math.min(l,r)
  const next=swap?left:right
  return {...common,facts,keep:[0,1,2],unit:'токенов',rx:'токен(?:ы|а|ов|ами|ах)?',values:[...left,...right],
   ask:'Попросите сравнить А и Б по общему числу токенов. Укажите вход, выход и число вызовов для каждого. Попросите показать расчёт в одной строке.',
   sample:`«Для варианта ${swap?'А':'Б'} всего ${next[0]+next[1]} токенов. По одному вызову можно выбрать лучший вариант».`,
   fix:'Сколько токенов у более экономного варианта после всех вызовов? Введите число с единицей.',
   answer,transfer:`Если варианту ${swap?'А':'Б'} понадобится ещё один такой же вызов, сколько токенов он потратит суммарно? Введите число.`,
   changed:total(next)+next[0]+next[1],
   reason:`А — (${left[0]} + ${left[1]}) × ${left[2]} = ${l}. Б — (${right[0]} + ${right[1]}) × ${right[2]} = ${r}. Меньше токенов у ${l<r?'А':'Б'}. Модель пропустила повторы.`,
   delta:`(${next[0]} + ${next[1]}) × ${next[2]+1}`,budget:95}
 }
 if(skill==='verify'){
  const packs=3+rnd(2),size=15+rnd(5),single=6+rnd(4),excluded=repeat?1+rnd(3):0
  const answer=packs*size+single-excluded,changed=answer+size
  const facts=[`В реестре ${packs} группы по ${size} ${unit} в каждой.`,`Вне групп учтено ещё ${single} ${unit}.`]
  if(excluded)facts.push(`При сверке нашли дубли. Исключите из общего итога ${excluded} ед.`)
  const formula=`${packs} × ${size} + ${single}${excluded?' − '+excluded:''}`
  return {...common,facts,keep:facts.map((_,k)=>k),unit,rx,packs,size,single,excluded,values:[packs,size,single,...(repeat?[excluded]:[])],
   ask:`Попросите сверить итог в одной строке с формулой. Укажите число групп, сколько в каждой и сколько отдельно. ${repeat?'Укажите количество дублей и исключите их. ':''}Попросите не смешивать группы и отдельные единицы.`,
   sample:`«Сложил все количества. Итого ${packs+size+single-excluded} ед.»`,
   fix:`Запишите исправленное вычисление и итог с единицей. Образец записи на других данных — 2 × 3 + 1 = 7 ${unit}. Можно использовать *.`,
   answer,changed,transfer:`Поступила ещё одна полная группа того же размера. Остальное без изменений. Каков новый итог? Введите число.`,
   reason:`${formula} = ${answer}. Число групп нужно умножить на размер одной группы, затем добавить отдельные позиции${excluded?' и вычесть дубли':''}.`,
   delta:`${answer} + ${size}`,budget:repeat?106:90}
 }
 const period=['смену','неделю','день'][rnd(3)]
 const max=55+rnd(5)+rnd(4)*10,done=15+rnd(5)+rnd(2)*10
 const hold=repeat?5+rnd(5):0,extra=2+rnd(5)
 const answer=max-done-hold,changed=answer-extra
 const entries=[
  [`Утверждено на ${period} — до ${max} ${unit}. Срок завершения не согласован.`,true],
  [`Учтено за этот период — ${done} ${unit}.`,true],
  ...(hold?[[`Отдельно в резерве ${hold} ${unit}. Они входят в лимит, ещё не учтены и недоступны для новых задач.`,true]]:[])
 ]
 if(skill==='context'){
  entries.push([`Устаревший черновик — до ${max+10} ${unit}. Планировали закончить завтра.`,false],['При оформлении презентации выбрали синий фон.',false])
  for(let i=entries.length-1;i>0;i--){const j=rnd(i+1);[entries[i],entries[j]]=[entries[j],entries[i]]}
 }
 const keep=entries.flatMap(([,yes],k)=>yes?[k]:[])
 const wrong=answer+(hold||extra)
 const formula=`${max} − ${done}${hold?' − '+hold:''}`
 return {...common,unit,rx,period,max,done,hold,keep,values:[max,done,...(hold?[hold]:[])],
  facts:entries.map(([v])=>v),
  ask:`Попросите посчитать свободный остаток в одной строке и показать расчёт. Передайте лимит со словом «до», учтённое количество${hold?' и резерв':''} с единицами. Уточните, как поступить со сроком.`,
  sample:`«Остаток — ${wrong} ед. Точно закончим завтра».`,
  fix:'Каков максимально доступный остаток? Введите только число с единицей из сводки.',
  answer,changed,transfer:`После сводки учли ещё ${extra} ед. Лимит${hold?' и резерв':''} без изменений. Сколько останется? Введите число.`,
  reason:`${formula} = ${answer}. Это верхняя граница. Срок не согласован, поэтому обещание «завтра» нужно убрать.`,
  delta:`${answer} − ${extra}`,budget:repeat?90:78}
}

export const gaps={
 goal:['Задача и адресат','Назовите адресата из задания и конкретное действие. Что нужно посчитать или сравнить?','prompt'],
 groups:['Группы и единицы','Уточните, что группы нужно перевести в единицы. Проверьте, есть ли дубли для исключения.','verify'],
 formula:['Обоснование правки','Покажите умножение и остальные действия до знака равенства, затем число с единицей.','verify'],
 facts:['Факты и единицы','Впишите исходные числа с единицами и их значением. Не подмешивайте старые значения.','context'],
 bound:['Ограничения','Сохраните «до» рядом с лимитом. Попросите уточнить срок или запретите его придумывать.','prompt'],
 calls:['Все вызовы','Укажите вход, выход и число вызовов отдельно для А и Б. Учитывайте повторы.','cost'],
 form:['Форма и проверка','Попросите одну строку с формулой или проверкой расчёта.','prompt'],
 short:['Лаконичность','Удалите повторяющиеся фразы. Сохраните все условия и уложитесь в учебный лимит.','cost'],
 source:['Выбор источников','Сверьте статус и дату каждой записи. Оставьте только обязательные действующие условия.','context'],
 fix:['Правка ответа','Проверьте арифметику сами и напишите итог с исходной единицей измерения.','verify'],
 transfer:['Новое условие','Пересчитайте только изменившуюся часть. Сверьте результат с первым ответом.','verify']
}
export const promptKeys=skill=>['goal','facts',skill==='cost'?'calls':skill==='verify'?'groups':'bound','form','short']
export const checkKeys=skill=>[...promptKeys(skill),...(skill==='context'?['source']:[]),...(skill==='verify'?['formula']:[]),'fix','transfer']
export function validDraft(answer,c){
 const x=answer
 if(!x||Object.keys(x).sort().join()!=='changed,fix,independence,prompt,selected'||!['solo','help'].includes(x.independence))return false
 return !guard(x.prompt,650)&&!guard(x.fix,60)&&typeof x.changed==='string'&&/^[0-9]{1,6}$/u.test(x.changed)
  &&Array.isArray(x.selected)&&x.selected.length<=c.facts.length&&x.selected.every(k=>isInt(k,0,c.facts.length-1))
  &&new Set(x.selected).size===x.selected.length&&(c.skill==='context'||!x.selected.length)
}
const near=(v,unit)=>new RegExp(`(?:^|[^\\d])${v}\\s*(?:${unit})(?![а-яa-z])`,'u')
// Сопоставляем роли чисел внутри варианта, а не позиции в предложении.
function named(q,word,n,unit=''){
 const after=new RegExp(`(?:^|[^а-яa-z])(?:${word})(?![а-яa-z])(?:\\s*(?:токенов|составляет|уже|всего|еще|по|было|за (?:этот )?период|[:=—–-]))*\\s*(\\d+)(?!\\d|[.,]\\d)`,'gu')
 const matches=[...q.matchAll(after)]
 if(matches.length)return matches.every(x=>Number(x[1])===n)
 const before=new RegExp(`(?:^|[^\\d])(\\d+)\\s*(?:${unit||'токен[а-я]*'})?\\s*(?:[—–:-]\\s*)?(?:(?:на|во?|за)\\s+)?(?:${word})(?![а-яa-z])`,'gu')
 const reversed=[...q.matchAll(before)]
 return reversed.length>0&&reversed.every(x=>Number(x[1])===n)
}
function costs(q,c){
 const labels=[...q.matchAll(/(?:^|[^\p{L}\d])([аaбb])(?=[\s.:)\-–—])/gu)]
 // «Сравни А и Б» может стоять до сводки или после неё.
 const tags=labels.map((m,k)=>({left:/[аa]/u.test(m[1]),text:q.slice(m.index+m[0].length,labels[k+1]?.index)}))
  .filter(x=>/\d/u.test(x.text)&&/вход|выход|вызов|попыт|запрос/iu.test(x.text))
 if(tags.length!==2||tags[0].left===tags[1].left)return false
 return tags.every(({left,text})=>{
  const idx=left?0:3
  const [i,o,n]=c.values.slice(idx,idx+3)
  return named(text,'вход(?:а|е|ных|ящие|ящий|ящих)?',i)&&named(text,'выход(?:а|е|ных|ящие|ящий|ящих)?',o)
   &&named(text,'вызов(?:а|ов|ы)?|попыт(?:ка|ок|ки)|запрос(?:а|ов|ы)?',n)
 })
}
function equation(c,part){
 const left=part.replace(/\s/gu,'').replace(/[xх×·]/gu,'*').replace(/[–−—]/gu,'-').replace(/\((\d+\*\d+)\)/gu,'$1')
 if(!/^\d+(?:\*\d+)?(?:[+-]\d+(?:\*\d+)?)*$/u.test(left))return false
 const terms=left.match(/[+-]?\d+(?:\*\d+)?/gu).map(s=>s.replace(/^\+/u,'')).sort()
 return [c.packs+'*'+c.size,c.size+'*'+c.packs].some(t=>[t,String(c.single),...(c.excluded?['-'+c.excluded]:[])].sort().join('|')===terms.join('|'))
}
export function grade(c,x){
 required(validDraft(x,c))
 const q=norm(x.prompt),cost=c.skill==='cost',verify=c.skill==='verify',units=norm(c.rx)
 const count=estimate(x.prompt)
 const values=numbers(q)
 const goal=new RegExp(c.stem,'u').test(q)&&(cost?/сравн|сопостав|эконом|меньше|миним/iu:verify?/итог|всего|сумм|количеств|сколько|результат/iu:/остат|остан|свобод|сколько еще|остал/iu).test(q)
  &&/сравн|подсчит|посчит|рассчит|считай|найди|вычисл|сопостав|определи|покаж|вывед|провер|сколько|укаж|дай |расчет/iu.test(q)
 const only=values.every(v=>c.values.includes(v)||v===1)
 const groups=verify&&near(c.packs,'групп[ыа]?').test(q)&&/не смеш|перевед|умнож|единиц|раздел|групп.{0,30}по |в кажд/iu.test(q)
  &&(!c.excluded||/дубл|повтор/iu.test(q)&&/исключ|выч|убер|отними|не учитыв/iu.test(q)&&near(c.excluded,'ед|дубл[яь]|дубликат[аы]?').test(q))
 const facts=cost?only&&costs(q,c)&&/токен/iu.test(q):verify?only&&near(c.size,units).test(q)&&near(c.single,units).test(q)
  &&named(q,'по|в каждой|размер группы',c.size,units)
  :only&&c.values.every(v=>near(v,units).test(q))
  &&named(q,'учт[её]н[а-я]*|учли|обработан[а-я]*|выполнен[а-я]*|готов[а-я]*|потрачен[а-я]*|принят[а-я]*|занят[а-я]*|использован[а-я]*|сделан[а-я]*',c.done,units)
  &&(!c.hold||named(q,'резерв[ае]?|отложен[а-я]*|забронирован[а-я]*',c.hold,units))
 const bound=!cost&&new RegExp(`(?:^|[^а-я])(?:до|не более|не больше|максимум)\\s*${c.max}(?!\\d)`,'u').test(q)
  &&/срок|дат[ауые]|дедлайн|когда/iu.test(q)&&/не (?:указ|соглас|опред|назван|извест|придум|обещ|добав|выдум|подтверж|зада|сообщ|став|пиш|указыва)|неизвест|без (?:обещ|срок|дат)|уточн|запроси|спроси|нет срок|срок[а]? нет|отсутств/iu.test(q)
  &&!/завтра|гарантируй|обещай (?:к|на) /iu.test(q)
 const calls=cost&&/вход/iu.test(q)&&/выход/iu.test(q)&&/вызов|попыт|повтор|запрос/iu.test(q)
 const form=/(?:одн[уаой]+|1)\s+(?:строк|строч|фраз|предлож)|в строк[уе]|одностроч/iu.test(q)&&/формул|провер|свер|расчет|арифмет|вычислен|покаж.{0,9}как/iu.test(q)
 const source=x.selected.length===c.keep.length&&c.keep.every(k=>x.selected.includes(k))
 const parts=norm(x.fix).split('=')
 const formula=verify&&parts.length===2&&equation(c,parts[0])
 const fix=new RegExp(`^${c.answer}\\s*(?:${units})[.]?$`,'u').test(verify?parts.at(-1).trim():norm(x.fix))
 const transfer=Number(x.changed)===c.changed
 const flags={goal,facts,bound,calls,groups,formula,form,source,fix,transfer,short:count<=c.budget&&!/(.{25,}?)\s*\1/u.test(q)}
 const misses=checkKeys(c.skill).filter(k=>!flags[k])
 return {misses,tokens:count}
}

