import { conditionChecks } from './work-conditions.mjs'
// Сопоставляем только явно связанные величины. В отчёт идут исходные
// цитаты и способ перепроверки, вычисленное за сотрудника значение не отдаём.
const normalized = text => text.toLowerCase().replaceAll('ё', 'е').replaceAll('−', '-')
  .replace(/\s+/gu, ' ').trim().replace(/[.!]$/u, '').replace(/(?<!\p{L})(руб|шт|тыс|млн|ед)\. /gu, '$1 ')
const uncertain = /\?|(?:^|[ ,])(?:если|пример|например|допустим|возможно|ожидаем|планируется|запланировано|прогноз|около|примерно|будет|будут|может|должно|предположим|вероятно)(?!\p{L})/u
const negated = /(?:^|[ ,])(?:не|нет|нельзя|вместо|ошибочно)(?!\p{L})/u
const lines = text => text.split(/[\r\n;]+|(?<=[.!?])\s+(?=[А-ЯЁA-Z])|(?<=[.!?])(?<!тыс\.|млн\.|руб\.|шт\.|ед\.|г\.)\s+/u)
  .map(raw => raw.trim().replace(/^(?:[-*•▪]|\d{1,2}[.)])\s+/u, ''))
  .filter(Boolean)
  .map(raw => raw.length <= 220 ? raw : '')
  .map(raw => ({raw, text: normalized(raw)}))

const measures = /(?<![\p{L}\d])([+-]?(?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d+)?)(?: *(тыс(?:яч[аи]?)?|млн)\.?)?(?: *(процентн[а-я]+ пункт[а-я]*|п\. ?п\.?|процент[а-я]*|[%₽$€]|руб[а-я]*|доллар[а-я]*|евро|шт(?:ук[аи]?)?|ед(?:иниц[а-я]*)?|пар[ыау]?|упаков[а-я]*|короб[а-я]*|кг|килограмм[а-я]*|грамм[а-я]*|г|литр[а-я]*|л|метр[а-я]*|м|заказ[а-я]*|строк[а-я]*|позиц[а-я]*))?(?![\p{L}\d])/gu
const units = [
  [/^(?:процентн|п\. ?п)/u, 'п.п.'], [/^(?:%|процент)/u, '%'], [/^(?:₽|руб)/u, '₽'],
  [/^(?:\$|доллар)/u, '$'], [/^(?:€|евро)/u, '€'], [/^шт/u, 'шт'], [/^ед/u, 'ед'],
  [/^пар/u, 'пары'], [/^упаков/u, 'упаковки'], [/^короб/u, 'коробки'], [/^(?:кг|килограмм)/u, 'кг'],
  [/^г/u, 'г'], [/^л/u, 'л'], [/^м/u, 'м'], [/^заказ/u, 'заказы'], [/^строк/u, 'строки'], [/^позиц/u, 'позиции']
]
const unitName = word => units.find(([pattern]) => pattern.test(word))?.[1] || ''

function readNumbers(text) {
  const values = []
  for (const match of text.matchAll(measures)) {
    const [, n, scale, unit] = match
    const digits = n.replaceAll(' ', '').replace(',', '.')
    const number = Number(digits) * (scale === 'млн' ? 1000000 : scale ? 1000 : 1)
    if (Math.abs(number) > 1e12 || digits.length > 16) return []
    values.push({number, unit: unitName(unit), from: match.index, to: match.index + match[0].length,
      precision: digits.split('.')[1]?.length || 0, signed: /^[+-]/u.test(digits)})
  }
  return values
}

const topics = [
  [/продаж/u, 'продажи'], [/выручк/u, 'выручка'], [/прибыл/u, 'прибыль'], [/расход/u, 'расходы'],
  [/скидк/u, 'скидка'], [/цен[ауыое]/u, 'цена'], [/бюджет/u, 'бюджет'], [/сумм/u, 'сумма'],
  [/(?<!\p{L})вес(?!\p{L})|масс[ауые]/u, 'масса'], [/объем/u, 'объём'], [/остат[ко]/u, 'остаток'], [/количеств/u, 'количество'],
  [/заказ[ыаов]*/u, 'заказы'], [/дол[яию]/u, 'доля']
]
const subjects = text => topics.filter(([pattern]) => pattern.test(text)).map(([, name]) => name)
const same = (x, y) => Math.abs(x - y) <= Number.EPSILON * 8 * Math.max(1, Math.abs(x), Math.abs(y))
const roundsTo = (x, y) => Math.abs(x - y.number) <= 0.5 * 10 ** -y.precision + 1e-10
const finding = (key, state, title, advice, claim, basis = '', fromBrief = false) =>
  ({key, state, title, advice, claim, basis, fromBrief})
const manualUnits = 'Приведите обе величины к одной единице по исходному документу. Если нужен пересчёт упаковок, уточните их состав.'

// Берём одну операцию между двумя числами. Никакого исполнения формул
// из документов. Величины в разных единицах нельзя просто вычитать.
function equation({raw, text, values}) {
  if (!text.includes('=') || values.length !== 3 || uncertain.test(text) || negated.test(text)) return
  const [a, b, result] = values
  const operation = text.slice(a.to, b.from).trim()
  if (!/^(?:[+×хx*÷/–-]|от)$/u.test(operation) || text.slice(b.to, result.from).trim() !== '=' ||
      text.slice(result.to).trim() || (operation === 'от' && a.unit !== '%')) return
  const key = ['equation', a.number, a.unit, operation, b.number, b.unit].join(':')
  const named = [a.unit,b.unit].filter(Boolean)
  const mixed = named.length && result.unit && !named.includes(result.unit) ||
    named.length === 2 && !named.includes('%') && !named.some(u=>['шт','ед','пары','упаковки','коробки'].includes(u))
  let expected
  if (['+', '-', '–'].includes(operation)) {
    if (new Set(values.map(v => v.unit).filter(Boolean)).size > 1)
      return finding('units', 'manual', 'В равенстве разные единицы', manualUnits, raw)
    expected = operation === '+' ? a.number + b.number : a.number - b.number
  } else if (['/', '÷'].includes(operation)) {
    if (b.number === 0) return finding(key, 'conflict', 'В знаменателе ноль',
      'Проверьте, почему делитель равен нулю. Деление здесь не определено.', raw)
    if (a.unit === '%' || b.unit === '%' || result.unit === '%' || mixed) return
    expected = a.number / b.number
  } else {
    if (a.unit === '%' && b.unit === '%' || result.unit === '%' || mixed) return
    expected = a.number * b.number / (a.unit === '%' || b.unit === '%' ? 100 : 1)
  }
  if (Math.abs(expected) > 1e12) return
  const roundedDivision = result.precision > 0 && ['/', '÷'].includes(operation)
  const agrees = roundedDivision ? roundsTo(expected, result) : same(expected, result.number)
  return finding(key, agrees ? 'agrees' : 'conflict',
    agrees ? 'Равенство сходится' : 'Равенство не сходится',
    'Закройте правую часть равенства, повторите действие с исходными числами и сравните результат. Проверьте единицы.', raw)
}

const up = /(?<!\p{L})(?:вырос|рост|прирост|увелич|возрос|поднял|повыс|выше|больше)/u
const down = /(?<!\p{L})(?:сниз|сниж|сократ|уменьш|сокращ|падени|упал|спад|ниже|меньше)/u
function direction(text) {
  if (/не изменил|остал[а-я]+ (?:на том же уровне|прежн)|без изменений/u.test(text)) return 0
  if (negated.test(text) || up.test(text) === down.test(text)) return
  return up.test(text) ? 1 : -1
}
const percent = n => ['%', 'п.п.'].includes(n?.unit)
const signTip = 'Из конечного значения вычтите начальное. Совпадает ли знак разности со словами о росте или снижении?'
const percentTip = 'Вычтите начальное значение из конечного. Разделите разность на начальное значение и умножьте на 100 %. Сверьте знак и округление.'
const period = /(?:январ|феврал|март|апрел|ма[йеяю](?!\p{L})|июн|июл|август|сентябр|октябр|ноябр|декабр|час|минут|дня|дней|год)/u
function endpoints(row) {
  const {text, values} = row
  if (uncertain.test(text) || /(?:^| )не (?!изменил)|\d:\d/u.test(text) || values.length < 2 || values.length > 3) return
  for (let j = 1; j < values.length; j++) {
    const a = values[j-1], b = values[j]
    if (!/(?:^| )со? $/u.test(text.slice(0, a.from)) || text.slice(a.to, b.from).trim() !== 'до') continue
    // У периода «с 12 до 15 мая» такая же связка. Не принимаем даты за значения.
    if (!a.unit && !b.unit && (period.test(text.slice(b.to)) || /\d{1,2}\.\d{1,2}(?!\d)/u.test(text))) continue
    const others = values.filter(v => v !== a && v !== b)
    if (others.some(v => !percent(v))) continue
    return {start:a, end:b, rate:others[0], row}
  }
}

function trend(pair, row, headline = false) {
  const {start, end} = pair
  const topic = pair.row.subjects[0] || ''
  const basis = headline ? pair.row.raw : ''
  const rate = headline ? row.values[0] : pair.rate
  const key = [headline ? 'conclusion' : 'comparison',topic,start.number,start.unit,end.number,end.unit,rate?.unit].join(':')
  const change = direction(row.text)
  const make = (state, title, advice) => finding(key, state, title, advice, row.raw, basis)
  if (start.unit && end.unit && start.unit !== end.unit)
    return make('manual', 'Начальное и конечное значения в разных единицах', manualUnits)
  if (change === undefined && !rate?.signed) return
  const delta = end.number - start.number
  const opposite = change !== undefined && Math.sign(delta) !== change
  if (opposite) {
    const relative = rate?.unit === '%' && start.number > 0 && !percent(start) && !percent(end)
    if (relative && !roundsTo(Math.abs(delta / start.number * 100), {...rate,number:Math.abs(rate.number)}))
      return make('conflict', headline ? 'В выводе расходятся направление и процент' : 'Направление и процент расходятся с числами', percentTip)
    return make('conflict', headline ? 'Вывод противоречит направлению изменения' : 'Направление изменения противоречит числам',
      relative ? percentTip : signTip)
  }
  if (rate) {
    const shares = start.unit === '%' || end.unit === '%'
    if (shares && rate.unit !== 'п.п.' || !shares && rate.unit === 'п.п.')
      return make('manual', 'Уточните способ сравнения', 'Процентные пункты показывают разность долей. Для относительного изменения нужна исходная доля. Уточните, что требовалось в ТЗ.')
    if (!shares && start.number <= 0)
      return make('manual', 'Проверьте базу для процента', 'При нулевом начале делить на него нельзя. При отрицательном уточните метод расчёта у автора ТЗ.')
    const expected = shares ? delta : delta / start.number * 100
    const signed = rate.signed || change === undefined
    if (!roundsTo(signed ? expected : Math.abs(expected), rate))
      return make('conflict', shares ? 'Разность долей не сходится' : 'Процент не сходится с указанными числами',
        shares ? 'Вычтите начальную долю из конечной и сравните разность в процентных пунктах.' : percentTip)
  }
  return make('agrees', headline ? 'Вывод согласуется с числами' : rate ? 'Изменение согласуется с числами' : 'Направление согласуется с числами',
    'Сверьте оба значения, периоды и единицы с исходным отчётом.')
}

// Для двух отдельных строк порядок величин задаёт само ТЗ. По расположению
// строк или календарному порядку месяцев начальное значение не угадываем.
const monthWord = /(?<!\p{L})(январ|феврал|март|апрел|ма(?=й|[еюя])|июн|июл|август|сентябр|октябр|ноябр|декабр)(?:ь|й|а|е|я|ю|ем|ом|у)?(?!\p{L})/gu
function monthlyPair(tasks, rows) {
  const mentions = row => [...row.text.matchAll(monthWord)]
  const target = [], base = []
  for (const task of tasks) for (const month of mentions(task)) {
    const left = task.text.slice(0, month.index)
    if (/за $/u.test(left) && task.subjects.length === 1 && !task.values.length)
      target.push({metric:task.subjects[0], month:month[1]})
    if (/(?:сравн|сопостав)[а-я]* (?:со?|к) $/u.test(left) && !task.values.length) base.push(month[1])
  }
  if (target.length !== 1 || base.length !== 1 || target[0].month === base[0]) return
  const {metric, month} = target[0]
  const identified = rows.filter(r => r.subjects.length === 1 && r.subjects[0] === metric &&
    r.values.length === 1 && !percent(r.values[0]) && !uncertain.test(r.text) && !negated.test(r.text) &&
    !/план|проект|без |после |включая |для |кроме |из |уже |только |с учетом|по отделу|склад/u.test(r.text) &&
    mentions(r).length === 1)
  const start = identified.find(r => mentions(r)[0][1] === base[0])
  const end = identified.find(r => mentions(r)[0][1] === month)
  if (identified.length !== 2 || !start || !end || start.values[0].unit !== end.values[0].unit) return
  return {start:start.values[0], end:end.values[0], row:{subjects:[metric],
    raw:start.raw+'\n'+end.raw, index:Math.max(start.index, end.index)}}
}

function comparisons(tasks, rows, add) {
  const pairs = rows.map(endpoints).filter(Boolean)
  for (const pair of pairs) {
    const {row} = pair
    if (row.subjects.length > 1) continue
    add(trend(pair, row))
  }
  if (!pairs.length) {
    const monthly = monthlyPair(tasks, rows)
    if (monthly) pairs.push(monthly)
  }
  for (const row of rows) {
    const headline = /^(?:вывод|итог|заключение|резюме)(?!\p{L})/u.test(row.text)
    if (!headline && !percent(row.values[0]) || uncertain.test(row.text) || row.subjects.length > 1 ||
        direction(row.text) === undefined || row.values.length > 1 ||
        row.values.length === 1 && !percent(row.values[0])) continue
    const candidates = pairs.filter(p => p.row.subjects.length === 1 && p.row.subjects[0] === row.subjects[0])
    // Сходные фразы о выручке и продажах не означают, что это один показатель.
    const pair = candidates[0]
    if (candidates.length === 1 && row.index === pair.row.index + 1 &&
        !/за (?:день|недел|месяц|квартал|год)|по сравнению|год к году|относительно/u.test(row.text) &&
        !period.test(row.text))
      add(trend(pair, row, true))
    else if (row.values.length) add(finding('conclusion', 'manual', 'Неясно, какие числа подтверждают процент',
      'Запишите рядом начальное и конечное значения одного показателя с периодами и единицами.', row.raw))
  }
}

// Сопоставляем подписанные поля, а не произвольные числа из двух текстов.
// Например, сумму скидки нельзя принять за размер скидки в процентах.
const fieldLabel = /^(?:(?:укажи(?:те)?|указать|привести|показать|отразить|итоговая|общая) )?(скидк[ауи]|бюджет|сумм[ау]|цен[ау]|вес|масс[ау]|объем|количество|остаток|единиц[ауы] измерения|принято|получено|отгружено|указано)(?!\p{L})/u
function field(row, requested) {
  const {text, values} = row
  const name = text.match(fieldLabel)
  if (!name || uncertain.test(text) || values.length > 1 || text.includes('=')) return
  const subject = subjects(name[1])[0] || 'количество'
  const value = values[0]
  const rest = text.slice(name[0].length).replace(/^ *[:—–] */u, '').trim()
  if (!value) {
    const word = rest.replace(/^(?:(?:указать|укажите) )?в /u, '')
    if (!/^(?:парах|пары|шт|штуках|штуки|упаковках|упаковки|коробках|коробки|рублях|рубли|руб|₽|%|процентах|кг|килограммах|граммах|г|литрах|л|метрах|м)$/u.test(word)) return
    return {row, subject, unit: unitName(word)}
  }
  const prefix = text.slice(name[0].length, value.from).replace(/^ *[:—–-] */u, '').trim()
  if (text.slice(value.to).trim() || !value.unit || value.number < 0 ||
      !/^(?:ровно|составил[аио]?|равна?|до|от|максимум|минимум|не более|не менее)?$/u.test(prefix)) return
  const bound = /^(?:до|максимум|не более)$/u.test(prefix) ? 'max' :
    /^(?:от|минимум|не менее)$/u.test(prefix) ? 'min' : ''
  if (!requested && bound) return
  return {row, subject, unit: value.unit, number: value.number, bound}
}

function fields(tasks, rows, add) {
  const wanted = tasks.map(t => field(t, true)).filter(Boolean)
  const given = rows.map(r => field(r, false)).filter(Boolean)
  for (const goal of wanted) {
    const relevant = f => f.subject === goal.subject
    const hits = given.filter(relevant)
    if (hits.length !== 1 || wanted.filter(relevant).length !== 1) continue
    const hit = hits[0]
    const make = (state, title, advice) => finding('field:' + goal.subject, state, title, advice, hit.row.raw, goal.row.raw, true)
    if (goal.unit !== hit.unit) {
      add(make('conflict', 'Единица в работе отличается от указанной в ТЗ', manualUnits))
    } else if (goal.number !== undefined && hit.number !== undefined) {
      const agrees = same(goal.number, hit.number) || goal.bound === 'max' && hit.number < goal.number ||
        goal.bound === 'min' && hit.number > goal.number
      add(make(agrees ? 'agrees' : 'conflict', agrees ? 'Значение согласуется с условием' : 'Значение расходится с условием',
        'Сопоставьте подпись поля и число с ТЗ. Уточните, задано точное значение или граница.'))
    } else if (goal.number === undefined) {
      add(make('agrees', 'Единица совпадает с заданной', 'Сверьте количество и способ подсчёта с оригиналом.'))
    }
  }
}

const months = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ')
const datePattern = /(?<!\d)(\d{1,2})(?:[./](\d{1,2})[./]| ([а-я]+) )(\d{4})(?!\d)/gu
const timePattern = /(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/gu
function stamp({text}) {
  if (uncertain.test(text) || /часов[а-я]* пояс|местн|мск|по москве|московск|utc|gmt|[+-]\d\d?:/u.test(text)) return
  const dates = [...text.matchAll(datePattern)], times = [...text.matchAll(timePattern)]
  if (dates.length > 1 || times.length > 1) return
  const result = {}
  if (dates.length) {
    const [,d,m,label,y] = dates[0]
    const month = m ? Number(m) - 1 : months.indexOf(label)
    const date = new Date(Date.UTC(Number(y), month, Number(d)))
    if (month < 0 || date.getUTCMonth() !== month || date.getUTCDate() !== Number(d)) return
    result.date = date.getTime()
  } else if (/(?:^| )сегодня(?!\p{L})/u.test(text)) result.date = 'today'
  if (times.length) result.minutes = Number(times[0][1]) * 60 + Number(times[0][2])
  return result
}

function deadline(tasks, rows, add) {
  const due = tasks.filter(r => /(?:^| )(?:срок|дедлайн|сдать|передать до|отправить до|не позднее)(?!\p{L})/u.test(r.text))
  const done = rows.filter(r => /^(?:(?:отчет|файл|работа|результат) )?(?:сдан[аоы]?|отправлен[аоы]?|передан[аоы]?|отправил[аи]?|сдал[аи]?|фактическ[а-я]+ (?:срок|дата сдачи))(?!\p{L})/u.test(r.text))
  if (due.length !== 1 || done.length !== 1 || !/\d/u.test(due[0].text) || !/\d/u.test(done[0].text) || negated.test(done[0].text)) return
  if (negated.test(due[0].text.replace(/не позднее/gu, 'до')) ||
      /(?:срок (?:начал|доставк|действи|годност|оплат|поставк)|раньше|после |начиная с )/u.test(due[0].text)) return
  const expected = stamp(due[0]), actual = stamp(done[0])
  let state = 'manual'
  const a = actual?.date, b = expected?.date
  if (typeof a === 'number' && typeof b === 'number' && a !== b) state = a > b ? 'conflict' : 'agrees'
  if (a !== undefined && a === b && actual.minutes !== undefined && expected.minutes !== undefined) {
    if (actual.minutes > expected.minutes) state = 'conflict'
    if (actual.minutes < expected.minutes || /не позднее/u.test(due[0].text) && actual.minutes === expected.minutes) state = 'agrees'
  }
  add(finding('deadline', state, state === 'conflict' ? 'Указанное время сдачи позже срока' :
    state === 'agrees' ? 'Указанное время укладывается в срок' : 'Уточните дату и время сдачи',
    'Сверьте дату, часовой пояс и отметку о передаче. Текст не подтверждает фактическую отправку.',
    done[0].raw, due[0].raw, true))
}

function inspect(brief, work) {
  const prepare = (row, index) => ({...row, index, subjects: subjects(row.text), values: readNumbers(row.text)})
  const tasks = lines(brief).map(prepare)
  const rows = lines(work).map(prepare)
  const checks = conditionChecks(brief, work)
  const add = v => { if (v) checks.push(v) }
  for (const row of rows) add(equation(row))
  comparisons(tasks, rows, add)
  fields(tasks, rows, v=>{
    if(!checks.some(x=>x.key.startsWith('condition:')&&x.basis===v.basis&&x.claim===v.claim))add(v)
  })
  deadline(tasks, rows, add)
  const priority = {conflict:0, manual:1, agrees:2}
  return checks.sort((a, b) => priority[a.state] - priority[b.state])
}

function related(item, check) {
  const equal = (a, b) => normalized(a) === normalized(b)
  if (equal(item.evidence, check.claim) || check.fromBrief && equal(item.requirement, check.basis)) return true
  if (item.status !== 'found') return false
  const text = normalized(item.evidence)
  return text.length > 6 && normalized(check.claim).includes(text)
}

// Одинаковая независимая сверка после местного поиска и после ответа модели.
// Даже если модель пропустила требование, наблюдение останется в общем блоке.
export function withEvidence({brief, work}, report) {
  const all = inspect(brief, work)
  if (!all.length) {
    if(report.items.length && report.items.some(x=>x.status!=='check'))return report
    return {...report,manualReview:true}
  }
  const checks = all.slice(0, 10)
  const items = report.items.map(item => {
    const check = all.find(v => related(item, v))
    if (!check) return item
    if (check.state === 'conflict') return {...item, status:'check', verification:'conflict',
      evidence:check.claim, advice:check.advice}
    if(check.state==='manual'&&check.key.startsWith('condition:'))
      return {...item,status:'check',verification:'manual',evidence:check.claim,advice:check.advice}
    return {...item, verification:check.state}
  })
  return {...report, items, checks, unchecked:all.length - checks.length}
}
