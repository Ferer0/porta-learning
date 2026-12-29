import { departments } from './knowledge.mjs'
import { riskReason } from './privacy.mjs'

// Данные для повторных задач вымышлены. Запись не содержит ответов ученика.
const day = 24 * 60 * 60 * 1000
const limit = 1_000_000
const count = n => Number.isSafeInteger(n) && n >= 0 && n <= limit ? n : 0
const metrics = ['solved','solo','repeatSolved','repeatSolo','wrong','hints']
const titles = {units:'Пачки и пары',sizes:'Сверка размеров',check:'Проверка количества'}
const objects = {
  sales:['заказов','заказы с подтверждением клиента'],
  support:['обращений','обращения с ответом'],
  content:['карточек товаров','карточки с фотографией'],
  marketing:['баннеров','баннеры с утверждёнными условиями акции'],
  hr:['анкет','анкеты с заполненной датой выхода'],
  it:['заявок','заявки с описанием ошибки'],
  finance:['счетов','счета с подтверждением оплаты'],
  purchasing:['предложений поставщиков','предложения с указанным сроком отгрузки'],
  logistics:['отправлений','отправления с номером для отслеживания'],
  analytics:['строк таблицы','строки с заполненной датой'],
  management:['задач','задачи с назначенным ответственным']
}
function skillsFor(profile) {
  const department = departments.find(d => d.id === profile?.dept)
  if (!department?.roles.includes(profile.role)) return []
  if (department.id === 'warehouse') return ['units','sizes']
  return Object.hasOwn(objects,department.id) ? ['check'] : []
}

function track(raw) {
  // Счётчики первой задачи и последующих связаны. Неподтверждённое поле
  // «освоено» из сохранённого состояния не должно менять оценку.
  // При оборванной записи без даты нельзя засчитывать новый пример за повтор.
  const deadline=raw?.dueAt
  const solved=Number.isSafeInteger(deadline) && deadline>0 && deadline<=8.64e15 ? count(raw?.solved) : 0
  const solo = Math.min(solved,count(raw?.solo))
  const repeatSolved = Math.max(0,solved-1)
  const repeatSolo = Math.min(repeatSolved,solo,count(raw?.repeatSolo))
  const dueAt=solved ? deadline : 0
  const wrong = count(raw?.wrong), hints = count(raw?.hints)
  return {solved,solo,repeatSolved,repeatSolo,dueAt,wrong,hints,
    missed:wrong>0 && raw?.missed===true,helped:hints>0 && raw?.helped===true}
}
export function recoverTransfer(profile,raw) {
  const result = {}
  for (const id of skillsFor(profile)) {
    if (raw?.[id] && typeof raw[id]==='object') result[id]=track(raw[id])
  }
  return result
}
export function transferSummary(profile,row,now=Date.now()) {
  const skills = skillsFor(profile).map(id => {
    const data = track(row?.transfer?.[id])
    return {id,title:titles[id],...data,confirmed:data.repeatSolo>0}
  })
  const totals = {skills,due:skills.filter(x=>x.solved && x.dueAt<=now).length}
  for (const k of metrics) totals[k]=skills.reduce((sum,t)=>sum+t[k],0)
  return totals
}

function scenario(dept,id,n) {
  if (id==='units') {
    const a=3+n%6, b=[6,8,4,9,5,7,10][n%7]
    return {a,b,op:'×',label:'Всего пар',
      text:n%2 ? `Кладовщик получил коробку без отдельных пар. Пар в пачке — ${b}. Полных пачек в коробке — ${a}.`
        : `Получены полные пачки носков. Количество пачек — ${a}. Пар в каждой пачке — ${b}.`,
      question:'Сколько пар нужно указать при приёмке?',
      hint:'В одной пачке всегда одинаковое количество пар. Сколько раз нужно взять это количество?',
      verify:'Разделите ответ на число пачек. Получилось столько пар, сколько указано на упаковке?'}
  }
  if (id==='sizes') {
    const a=14+(n*2)%13, shortage=2+n%6, b=a-shortage, other=10+n%9
    const size=42+(n%4)*2
    const line=`Размер ${size} — ${a} / ${b}`, nearby=`Размер ${size+2} — ${other} / ${other+shortage}`
    return {a,b,op:'−',label:'Недостача в парах',
      text:'Получены носки двух размеров. В каждой строке сначала указано число пар по накладной, затем фактическое количество.\n'+
        (n%2?[nearby,line]:[line,nearby]).join('\n'),
      question:`Сколько пар не хватает в размере ${size}?`,
      hint:'Сравните числа только в нужной строке. Излишек другого размера может скрыть недостачу в общем итоге.',
      verify:'Прибавьте недостачу к факту в этой строке и сравните с накладной. Соседний размер проверьте отдельно.'}
  }
  const [noun,condition]=objects[dept], a=28+n%11, b=16+(n*3)%7
  return {a,b,op:'−',label:'Пропущено записей',
    text:`В списке ${noun} нет дублей. Число записей до отбора — ${a}. Остались только ${condition}. Число записей после отбора — ${b}.`,
    question:'Сколько записей не попало в итоговый список?',
    hint:'Начните с числа записей до отбора. Какие из них уже учтены в итоговом списке?',
    verify:'Сложите число пропущенных записей с количеством оставшихся. Так вы восстановите исходное число записей.'}
}

// Для незавершённой задачи при перезагрузке возвращается тот же вариант.
export function transferTask(profile,row,id,now=Date.now()) {
  const t=transferSummary(profile,row,now).skills.find(skill=>skill.id===id)
  if (!t || t.dueAt>now || t.solved>=limit) return null
  const offset=departments.find(d=>d.id===profile.dept).roles.indexOf(profile.role)
  return {...scenario(profile.dept,id,t.solved+offset),...t}
}

// Проверяем небольшие арифметические записи без выполнения кода.
// Нераспознанный текст — повод уточнить запись, а не неудачная попытка.
function checkMethod(text,{a,b,op,id},answer) {
  const plain=text.toLowerCase().replaceAll('ё','е').replace(/(\d)\s*[хx*·](?=\s*\d)/gu,'$1×').replace(/[–—-]/gu,'−')
    .replace(/\s+/gu,' ').replace(/[.!]$/u,'').trim()
  const expression=plain.match(/^(\d+)\s*([×−+/:÷])\s*(\d+)(?:\s*=\s*(\d+))?$/u)
  if (expression) {
    const [,left,sign,right,total]=expression
    const values=(+left===a && +right===b) || (op==='×' && +left===b && +right===a)
    return values && sign===op && (total===undefined || +total===answer)
  }
  const grouped=plain.match(/^(?:в )?(\d+) (?:пачк(?:и|ах)|пачек) по (\d+) пар(?:ы)?$/u)
  if(grouped)return id==='units' && +grouped[1]===a && +grouped[2]===b
  const product=plain.match(/^(?:я )?(?:умножил[аи]? |умножаю )?(\d+) (?:умнож(?:ить|ил[аи]?|аю) )?на (\d+)$/u)
  const diff=plain.match(/^(?:я )?(?:из|от) (\d+) (?:выч(?:есть|ел|ла|итаю)|отн(?:ять|ял[аи]?)) (\d+)$/u) ||
    plain.match(/^(\d+) (?:минус|за вычетом) (\d+)$/u)
  const reverse=plain.match(/^(?:я )?(?:выч(?:ел|ла|итаю)|отнял[аи]?) (\d+) (?:из|от) (\d+)$/u)
  if (product && plain.includes('умнож')) return op==='×' && ((+product[1]===a && +product[2]===b) || (+product[1]===b && +product[2]===a))
  if (diff) return op==='−' && +diff[1]===a && +diff[2]===b
  if (reverse) return op==='−' && +reverse[1]===b && +reverse[2]===a
  return null
}
function assess(task,input) {
  const answer=typeof input?.answer==='string'?input.answer.trim():''
  const method=typeof input?.method==='string'?input.method.trim():''
  if (method.length>180) return {outcome:'clarify',message:'Сократите запись расчёта до 180 знаков.'}
  const risk=riskReason(method)
  if (risk) return {outcome:'clarify',message:risk}
  if (!/^\d{1,4}$/.test(answer)) return {outcome:'clarify',message:'В поле ответа укажите целое число цифрами.'}
  const valid=method ? checkMethod(method,task,+answer) : null
  if (valid===null) return {outcome:'clarify',
    message:'Запишите ход расчёта одним выражением с числами из условия. Например, на других данных «12 − 5» или «11 × 2». Попытка пока не засчитана.'}
  if (!valid) return {outcome:'wrong',message:'Сверьте числа в записи с условием. Проверьте действие, порядок чисел и то, что итог совпадает с вашим ответом.'}
  const expected=task.op==='×'?task.a*task.b:task.a-task.b
  if (+answer!==expected) return {outcome:'wrong',message:'Действие выбрано верно. Пересчитайте результат и проверьте, в каких единицах нужен ответ.'}
  return {outcome:task.missed?'retry':task.helped?'help':'solo',message:task.verify}
}

// Повторное нажатие, старый диалог или преждевременная проверка не дают зачёта.
export function recordTransfer(profile,row,id,index,input,now=Date.now()) {
  const task=transferTask(profile,row,id,now)
  if (!task || task.solved!==index) return null
  const result=input?.hint===true ? {outcome:'hint',message:task.hint} : assess(task,input)
  const t=track(row.transfer?.[id])
  if (result.outcome==='clarify') return result
  if (result.outcome==='hint') {
    if (t.helped) return result
    t.helped=true
    t.hints++
  } else if (result.outcome==='wrong') {
    if (t.missed) return result
    t.missed=true
    t.wrong++
  } else {
    if (result.outcome==='solo') {
      t.solo++
      if (index>0) t.repeatSolo++
    }
    t.solved++
    t.repeatSolved=index
    t.missed=t.helped=false
    t.dueAt=now+day
  }
  row.transfer??={}
  row.transfer[id]=t
  return {...result,event:{skill:id,repeated:index>0,outcome:result.outcome}}
}
