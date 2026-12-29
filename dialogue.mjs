import { riskReason } from './privacy.mjs'

// Из текущего диалога восстанавливаем не более трёх пар по одной задаче.
// В локальном режиме можно перечитать слова самого сотрудника. Наружу —
// лишь полные пары, уже обработанные моделью. Никакого отдельного хранилища.
export function topicHistory(thread, forModel = true) {
  const { messages, context, branch } = thread
  const topic = context?.topic
  if (branch || !topic || topic.startsWith('e-')) return []
  const result = []
  for (let i=messages.length-1; i>0 && result.length<6; i-=2) {
    const reply = messages[i], user = messages[i-1]
    if (reply.role !== 'assistant' || user.role !== 'user') break
    const pair = [user,reply]
    if (pair.some(m => m.general || m.privateSource || m.media || m.brief || m.branchCell || m.stepReply)) break
    if (reply.note || reply.definition) continue
    if (reply.source?.id !== topic || reply.source.kind === 'team') break
    if (forModel && pair.some(m => m.provider !== 'openai')) continue
    if (pair.some(m => typeof m.text !== 'string' || riskReason(m.text))) break
    result.unshift(...pair.map(({role,text}) => ({role,text:text.slice(0,1500)})))
  }
  return result
}

const months = /^(?:январ|феврал|март|апрел|ма[йеяю]|июн|июл|август|сентябр|октябр|ноябр|декабр)(?:ь|а|е|я|ю|ем|ом|ский|скую|ские|ских)?$/
const period = /^(?:период|месяц|квартал|год|дат[ауые]|отбор|фильтр)/
const timeWords = /^(?:а|у|в|во|к|с|по|за|до|на|от|ли|или|и|но|тогда|там|тут|уже|мне|меня|я|что|как|где|если|это|указан|какой|какую|только|сейчас|все|еще|нужен|нужно|теперь|другой|другую|не|вместо|вижу|видно|виден|видны|доступен|открыт|пусто|нет|текущий|прошлый|предыдущий|следующий|этот|тот|его|ее|можно|он|при|из|пустой|здесь|могу|найти|\d{1,4})$/
const navigation = /^(?:спис[ко]|журнал|отчет|выб[ри]|сменит|поменя|изменит|сменя|переключ|откры|постав|показа|показыв|отобража|снят|убра|расшир|настро|верну|включ|провери|добави|очист|установ|задат|оста[ел])/
// Даже короткое уточнение должно относиться к предмету обсуждения.
// «Виден только март» подходит. «Будет ли премия за март?» — новая тема.
export function periodQuestion(query, topic) {
  if (!['one-c','stock'].includes(topic) || query.length > 150) return false
  const words = query.toLowerCase().replaceAll('ё','е').match(/[\p{L}\d]+/gu) || []
  const time = word => months.test(word) || period.test(word)
  return words.some(time) && words.every(word => time(word) || timeWords.test(word) || navigation.test(word))
}

const reminder = /^(?:а |и )?(?:напомни(?:те)?[ ,]*)?(?:мне )?(?:как(?:ой|ое|ую|ая) )?(?:был[аи]? )?(?:номер|дат[ау]|число)(?: и (?:номер|дат[ау]|число))?(?: (?:накладной|документа|заказа))?(?: я)?(?: (?:раньше|уже|до этого|только что|выше))?(?: (?:называл|писал|указал|говорил|давал|назвал|был)[аи]?| мы искали| искали)?[?!. ]*$/u
export function asksForDocument(question, topic) {
  return topic === 'one-c' && reminder.test(question.trim().toLowerCase())
}

// Возвращаем только явно названные реквизиты. Примеры самого наставника,
// номер телефона, произвольный текст и данные соседних диалогов не цитируем.
const documentId = /(?:№|номер(?:ом)?\s*[:–-]?|накладн[а-яё]+|приходн[а-яё]+|заказ(?:а|у|ом)?|документ(?:а|у|ом)?)\s*№?\s*((?:[а-яёa-z]{1,5}[-–])?\d{1,7})(?![\p{L}\d/-]|\.\d)/giu
const documentDate = /(?:^|[\s,])(?:от\s+|дата\s*[:–-]?\s*)((?:0?[1-9]|[12]\d|3[01])(?:\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?:\s+20\d\d)?|[./](?:0?[1-9]|1[012])(?:[./]20\d\d)?))(?![\p{L}\d/]|\.\d)/giu
export function documentReminder(question, history) {
  const numbers = new Set(), dates = new Set()
  for (const {role,text} of history.slice(-6)) {
    if (role !== 'user' || riskReason(text)) continue
    for (const match of text.matchAll(documentId)) numbers.add(match[1])
    for (const match of text.matchAll(documentDate)) dates.add(match[1])
  }
  const lines = []
  function add(label, values) {
    if (values.size === 1) lines.push('В ваших сообщениях указан' + (label==='дата'?'а ':' ') + label + ' ' + [...values][0] + '.')
    else if (values.size) lines.push('Вы упомянули несколько вариантов. Уточните, какой документ ищем.')
    else lines.push('В последних репликах не вижу однозначного значения поля «'+label+'». Повторите его на учебном примере.')
  }
  if (/номер/iu.test(question)) add('номер', numbers)
  if (/дат[ау]|число/iu.test(question)) add('дата', dates)
  return [...new Set(lines)].join(' ')
}
