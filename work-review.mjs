import { riskReason } from './privacy.mjs'
import { withEvidence } from './work-evidence.mjs'

// Сопоставляем только видимые фрагменты двух текстов. «Найдено» означает,
// что в работе есть пример по этому пункту. Достоверность проверяет человек.
export const reviewExample = Object.freeze({
  brief: 'Показать продажи за май. Сравнить с апрелем. Учесть возвраты. Сформулировать вывод. Формат — Excel.',
  work: 'Продажи за май составили 132 000 ₽. По сравнению с апрелем продажи выросли со 120 000 ₽ до 132 000 ₽. Вывод — основной прирост дали повторные заказы.'
})
export const calculationExample = Object.freeze({
  brief: 'Показать выручку за июнь. Сравнить с маем. Сформулировать вывод.',
  work: 'Выручка за июнь составила 42 000 ₽. По сравнению с маем выручка выросла с 48 000 ₽ до 42 000 ₽. Вывод — выручка увеличилась на 15 %.'
})

const norm = v => v.toLowerCase().replaceAll('ё', 'е').replace(/\s+/gu, ' ').trim()
const clip = (v, max) => v.length <= max ? v : v.slice(0, max - 1).replace(/[\ud800-\udbff]$/, '') + '…'
const valid = (v, max) => typeof v === 'string' && v.length <= max && !!v.trim() &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(v) && !riskReason(v)

const headings = /^(?:задач[аи]|тз|цель|задание|критерии(?: приемки)?|результат|требования|проверка|план|предложенные дополнения|уточнения руководителя)\s*[:.—–-]?$/u
const bullets = /^\s*(?:[-*•▪]|\d{1,2}[.)])\s+/u
const negative = /(?:^|[^\p{L}])(?:не|нет|без|нельзя|кроме|никогда|запрещено|исключая)(?!\p{L})|отсутств|неизвест|недостает|неясн|запрет|пропущ|неверн|неучтен|непроверен|неуказан/u
const splitAction = /(?:,\s*|(?<!\s)\s+и\s+|,\s*а также\s+)(?=(?:[а-яё]{2,18}[аеиоуыюя]ть|учесть|сравни(?:те)?|укажите|покажите|опишите|проверьте|добавьте|учтите|сделайте|приведите)(?!\p{L}))/iu
const shortList = /^(?:укажи(?:те)?|указать|показать|перечислить|добавить|покажи(?:те)?)\s+([\p{L} ,-]+)$/iu
const separate = /(?:,\s*|(?<!\s)\s+)(?=(?:в (?:формате|excel|pdf|csv|xlsx?|pptx?)|(?:к|до) (?:понедельни|вторни|сред[еы]|четверг|пятниц|суббот|воскресен)|(?:формат|срок|ограничения)\s*[:—]))/iu
const splitExtras = value => /^(?:срок|формат|сдать|дедлайн|дано|проверяющий|исходные данные)(?!\p{L})/iu.test(value) ? [value] : value.split(separate)

function requirements(text) {
  const rows = new Map()
  for (const raw of text.split(/[\r\n;]+|(?<=[.!?])[ \t]+/u)) {
    const line = raw.trim().replace(bullets, '').trim()
    if (!line || /^\d{1,2}\.$/u.test(line) || headings.test(norm(line))) continue
    // Условие «не менять цены и скидки» нельзя разбить на два положительных.
    const values = shortList.exec(line.replace(/[.!]$/, ''))?.[1].split(/,\s*| и /u)
    const list = values?.length > 1 && values.every(v => /^[\p{L}-]+$/u.test(v) && !v.endsWith('ть'))
    const parts = negative.test(norm(line)) ? [line] : list ? values :
      line.split(splitAction).flatMap(splitExtras)
    for (const part of parts) {
      const req = part.trim(), key = norm(req).replace(/[.,!?]+$/u, '')
      if (/[\p{L}\d]/u.test(key) && !rows.has(key)) rows.set(key, req)
    }
  }
  return rows.size ? [...rows.values()] : [text.trim()]
}

// Небольшой словарь объединяет формы слов, но не подменяет один показатель
// другим. Например, продажи, прибыль и выручку сопоставляем раздельно.
const stop = new Set(('все его необходимо требуется задача задачи результат задание пункт критерии приемки отчет ' +
  'был было была были для или при что как это показать').split(' '))
const actions = /^(?:долж|нуж|кратк|указа|укажи|покажи|привес|подготов|сдела|состави|сформ|напиш|напис|описат|опиш|учест|учит|учт|добав|отраз|перечисл|готов)/u
const month = /^(?:январ|феврал|март|апрел|ма[йеяю]$|маем$|июн|июл|август|сентябр|октябр|ноябр|декабр)/u
function token(word) {
  if (word.length < 3 || stop.has(word) || actions.test(word)) return ''
  if (/^(сравн|сопостав|динамик|вырос|снизил|увеличил|сократил|прирост|рост$|больше$|меньше$|упал|уменьшил|снижени|падени)/u.test(word)) return 'сравнение'
  if (/^(вывод|заключени|резюм[еий])/u.test(word)) return 'вывод'
  if (/^(возврат|вернул|возвращ)/u.test(word)) return 'возврат'
  if (/^(продаж|продан)/u.test(word)) return 'продажи'
  const m = word.match(month)?.[0]
  if (m) return m.startsWith('ма') && m !== 'март' ? 'май' : m
  const stem = word.replace(/(?:иями|ами|ями|ому|ого|ыми|его|ий|ый|ое|ая|ые|ом|ем|ым|ов|ах|ам|[аеиоуыюя])$/u, '')
  return stem.length > 2 ? stem : word
}

const numeric = /\d+(?:[.,]\d+)?/u
function describe(raw) {
  const text = norm(raw)
  const terms = new Set((text.match(/\p{L}+/gu) || []).map(token).filter(Boolean))
  return { raw, text, terms }
}

const manual = [
  [/срок|дедлайн|сда[тч]|передать|отправ|понедельни|вторни|(?:к|до|в) сред[еуы]|четверг|пятниц|суббот|воскресен|завтра|сегодня|не позднее/u,
    'Сверьте время и адресата с подтверждением отправки. Текст сам по себе не подтверждает сдачу.'],
  [/формат|файл|\b(?:xlsx?|excel|csv|docx?|pptx?|pdf|json|png|jpe?g)\b/u,
    'Откройте сам файл и проверьте его формат и содержимое. Здесь доступен только текст.'],
  [/^(?:дано|исходные данные|проверяющий|получатель|аудитория|открытый вопрос)\s*[:—–-]/u,
    'Сопоставьте результат с этим условием и согласованной версией исходных данных.'],
  [/проверить|сверить|утвердить|запустить|внедрить|загрузить|настроить|реализовать|протестировать/u,
    'Повторите действие на учебном примере. Сравните ожидаемый и фактический результат.'],
  [negative, 'Проверьте ограничение на всём материале, включая приложения. По одному фрагменту его соблюдение не определить.'],
  [numeric, 'Сверьте числа, единицы измерения и способ подсчёта с оригиналом. Проверьте одну позицию вручную.']
]

const tips = [
  [/сравн|сопостав|динамик/u, 'Поставьте рядом оба значения за сопоставимые периоды. Проверьте единицы и покажите, как изменился показатель.'],
  [/возврат/u, 'Проверьте на одной операции, как возврат меняет итог. Укажите сумму возвратов и правило расчёта.'],
  [/вывод|заключени/u, 'Сформулируйте наблюдение своими словами. Какой факт из работы его подтверждает?'],
  [/продаж|выручк|прибыл|период/u, 'Подпишите период, показатель и единицы измерения. Сверьте число с тем же отбором в источнике.'],
  [/накладн|поставк|количеств|остатк/u, 'Выберите одну позицию. Сопоставьте количество в документе и по факту в одинаковых единицах.'],
  [/артикул|размер|цвет|материал|состав(?!и)/u, 'Сопоставьте значение с маркировкой именно этого варианта товара.'],
  [/ошибк|поведени|сценари/u, 'Опишите исходное состояние, одно действие и наблюдаемый результат. Повторите на учебных данных.'],
  [/источник/u, 'Укажите документ или систему и дату версии, по которой можно повторить проверку.']
]
const uncertain = /\?|позже|в планах|по плану|запланир|(?:^| )(?:буд[уе]|состав[ия]т|должн|нужно|требуется|необходимо|надо|предстоит|собираюсь|уточн|ожида|возможно|пока |планиру|прогноз|следует|укажи|сделай|добавь|[а-я]{2,18}[аеиоуыюя]ть(?: |[,.!]|$))/u
const measure = /\d\s*(?:₽|руб|%|шт|ед\.|пар|заказ|товар|упаков|тыс|млн)|(?:составил|продан|учтено|по факту)[^\d]{0,20}\d/u

function concrete(req, hit) {
  if (!req.terms.size || hit.raw.length > 220 || hit.text.replace(/[.!]+$/u, '') === req.text.replace(/[.!]+$/u, '') ||
      negative.test(hit.text) || uncertain.test(hit.text)) return false
  if (![...req.terms].every(key => hit.terms.has(key))) return false
  const comparison = req.terms.has('сравнение')
  if (comparison) {
    // В «132 000 ₽» одно число. Само упоминание второго месяца не доказывает сравнения.
    const numbers = hit.text.replace(/(\d) (?=\d{3}(?!\d))/gu, '$1').match(/\d+(?:[.,]\d+)?/gu) || []
    if (numbers.length < 2 && !/\d\s*%/u.test(hit.text)) return false
  }
  if (req.terms.has('возврат') && /учесть|учтите|учетом|вычет/u.test(req.text) &&
      !/учтен|учел|учла|учли|учетом|вычел|вычли|вычетом|вычтена? из (?:продаж|выручк|сумм|итог)/u.test(hit.text)) return false
  if (req.terms.has('вывод')) return /^(?:выводы?|заключение|резюме)\s*[:—–-]/u.test(hit.text) &&
    [...hit.terms].filter(t => !req.terms.has(t)).length >= 2
  if (comparison) return measure.test(hit.text)
  if (/продаж|выручк|прибыл|возврат|количеств|сумм|остатк/u.test(req.text)) {
    // Сумма расходов в следующей части предложения не подтверждает продажи.
    return hit.text.split(/[,;](?!\d)/u).some(part => {
      if (!measure.test(part)) return false
      const {terms} = part === hit.text ? hit : describe(part)
      return [...req.terms].every(key => terms.has(key))
    })
  }
  // Одного совпавшего слова недостаточно. Для кратких полей нужен явно
  // указанный ответ, например «Размер — M», для прочих условий нужна сверка.
  const field = hit.text.match(/^([^:—–]{1,48})\s*[:—–]\s*([\p{L}\d][^:]{0,70})[.!]?$/u)
  if (!field || /^(?:новый|дан|есть|сделан|готов|указан|учтен|извест|провер|заполнен|добавлен|верн|ок$)/u.test(field[2])) return false
  if (norm(field[1]) === norm(field[2]).replace(/[.!]+$/u, '')) return false
  const label = describe(field[1]).terms
  return label.size === req.terms.size && [...req.terms].every(t => label.has(t)) &&
    /артикул|размер|цвет|материал|источник|адрес|название|состав|доставк|аудитори|ошибк|канал|причин|симптом|последовательност/u.test(req.text)
}

function compare(requirement, rows) {
  const req = describe(requirement)
  const forced = requirement.length > 240 ? 'Прочитайте условие полностью в ТЗ. Для точной сверки разделите его на отдельные пункты.' :
    manual.find(([p]) => p.test(req.text))?.[1]
  const found = []
  const terms = [...req.terms]
  for (const row of rows) {
    const score = terms.reduce((n, key) => n + Number(row.terms.has(key)), 0)
    if (score || req.text === row.text) found.push({ row, score, direct: !forced && concrete(req, row) })
  }
  const best = found.sort((a, b) => b.score - a.score || Number(b.direct) - Number(a.direct))[0]
  const objection = best?.direct && found.find(({row, score}) => score === terms.length && negative.test(row.text))
  const ambiguous = best?.direct && found.some(({row, direct}) => direct && row.text !== best.row.text)
  const status = forced || !terms.length || objection || ambiguous ? 'check' : !best ? 'missing' : best.direct ? 'found' : 'check'
  const witness = objection?.row ?? best?.row
  const evidence = witness ? clip(witness.raw, 220) :
    status === 'missing' ? 'В представленном тексте явного фрагмента по этому пункту нет.' : 'Текста недостаточно для проверки этого условия.'
  const advice = forced || (ambiguous && 'Этому условию соответствуют несколько фрагментов. Сопоставьте значения и поясните, к какой позиции относится каждое.') ||
    tips.find(([p]) => p.test(req.text))?.[1] ||
    (status === 'found' ? 'Сверьте приведённое значение с исходным материалом.' :
      'Покажите конкретный фрагмент работы по этому пункту. Что в нём можно проверить по исходным данным?')
  return { requirement: clip(requirement, 240), status, evidence, advice }
}

export function reviewWork({brief, work} = {}) {
  if (!valid(brief, 8000) || !valid(work, 16000)) throw new TypeError('INVALID_MESSAGE')
  const tasks = requirements(brief)
  const rows = work.split(/\r?\n|(?<=[.!?;])\s+/u).map(v => v.trim().replace(bullets, '')).filter(Boolean).map(describe)
  const items = tasks.slice(0, 10).map(task => compare(task, rows))
  return withEvidence({brief, work}, {items, remaining: tasks.length - items.length})
}
