import { riskReason } from './privacy.mjs'

const clean = value => typeof value === 'string'
  ? value.replaceAll('№', '#').normalize('NFKC').toLowerCase().replaceAll('ё', 'е')
    .replace(/\p{Cf}/gu, '').replace(/[‐‑‒–—−]/gu, '-').replace(/[ \t]+/gu, ' ')
    .replace(/(тыс|млн)\. *(?=руб|₽|€|доллар|\$)/gu, '$1 ').trim()
  : ''

function taskSize(q, kind) {
  if (kind === 'brief') return 'complex'
  const sections = q.match(/(?:задача|цель|дано|ограничения|критерии|формат|результат|срок|бюджет)\s*[:\-]/gu)
  const conditions = q.match(/(?<!\p{L})(?:если|при условии|кроме|только|не более|не менее|нельзя|без|при этом|затем|после чего|чтобы)(?!\p{L})/gu)
  const actions = q.match(/(?<!\p{L})(?:свер|сравн|собра|подготов|состав|провер|рассчита|настро|созда|проанализир|сопостав|выгруз|согласова|объясн|найти|устран|исправ|отправ)\p{L}*/gu)
  if (!conditions && !sections && !(actions?.length > 1) && q.length <= 110 &&
      /^(?:что (?:такое|значит|означает|дальше)|как (?:в 1[сc] )?(?:найти|открыть|называется|расшифров)|где |куда нажать|кто такой|поясни термин|дальше|следующий шаг)/u.test(q)) return 'simple'
  if (sections?.length >= 2 || conditions?.length >= 3 || actions?.length >= 3 ||
      /автоматизир|интеграци|сопоставить несколько|план внедрения|несколько систем/u.test(q)) return 'complex'
  return 'standard'
}

// Темп задаёт число действий. Глубина меняет объяснение каждого действия.
// level приходит из supportLevel для конкретного навыка, а не из числа сообщений.
export function analyzeTask({ question, mode, pace, context, level, kind = 'chat' } = {}) {
  const q = clean(question).replace(/\s+/gu, ' ')
  const complexity = taskSize(q, kind)
  const short = /(?<!\p{L})(?:кратко|коротко|короче|покороче|в двух словах|только (?:суть|план|шаги)|без (?:лишних )?(?:подробностей|пояснений|примеров)|не (?:надо )?подробно)(?!\p{L})/u
  const full = /(?<!\p{L})(?:подробнее|подробно|детально|развернуто|пошагово|по шагам|с пример(?:ом|ами)|объясни(?:те)? (?:проще|с нуля)|не (?:кратко|коротко))(?!\p{L})/u
  const stuck = context?.trouble > 0 || /не (?:понимаю|понял[аи]?|получается|получилось)|непонятно|запутал(?:ся|ась)|попроще|нужна помощь/u.test(q)
  const brief = short.test(q.replace(/не (?:кратко|коротко)/gu, ''))
  const detailed = full.test(q) || stuck
  const stage = !detailed && Number.isInteger(level) && level >= 0 && level <= 3 ? level : 0
  const depth = brief ? 'brief' : detailed ? 'detailed' :
    complexity === 'simple' || stage >= 2 ? 'brief' :
    complexity === 'complex' && stage === 0 ? 'detailed' : 'normal'
  const plan = pace === 'outline' || (pace !== 'step' && mode === 'pro')
  const scope = kind === 'brief' ? 'Дайте план из трёх–шести шагов. Выделите первый шаг для самостоятельной попытки.' :
    kind === 'step' || stuck || !plan ? 'Дайте одно действие для текущего шага.' :
    'Покажите весь план в рабочем порядке.'
  const help = brief ? 'Ответьте кратко, без отступлений.' :
    stage === 3 ? 'Пояснения и пример давайте только по запросу сотрудника.' :
    stage === 2 ? 'Вместо разбора задайте наводящий вопрос.' :
    stage === 1 ? 'Кратко поясните главное условие.' :
    depth === 'detailed' ? 'Объясните простыми словами, зачем это нужно. Разберите на другом вымышленном примере, где легко ошибиться.' :
    depth === 'brief' ? 'Объясните суть в одной-двух фразах.' : 'Объясните причину и приведите короткий учебный пример.'
  return { complexity, depth, instruction: scope + ' ' + help + ' Укажите, как самому проверить результат.' }
}

const reject = reason => ({ ok: false, reason })

const sentences = value => clean(value).replace(/не (?:запрещено|запрещается)/gu, 'разрешено')
  .replace(/(?:вносить|вносите|внесите|внести) (?:изменения|правки) в /gu, 'менять ')
  .split(/\n+|(?<=[.!?;]) +|, (?:но|зато|однако|а) /u).filter(Boolean)
const example = /^(?:(?:в |на )?(?:другом |простом )?(?:учебн|вымышленн|условн|обезличенн)[а-я]* пример|пример[.: ]|например[, :]|допустим[, :]|в примере |к примеру[, :])/u
const separateAction = /(?:, | и )(?=не |[а-я]{2,18}те )/u
const mistake = /^(?:(?:частая|типичная|возможная) )?(?:ошибка|неверно|неправильно) *[.:\-]|^(?:не обещайте|не заявляйте|не пишите|не указывайте|нельзя (?:обещать|заявлять|писать|указывать)|уберите (?:ложное|неверное|ошибочное))/u

// Ищем отрицание у самого действия. Запрет в соседнем предложении не
// оправдывает указание. Слово «не» в «не запрещено» тоже не отменяет риск.
function negated(line, match) {
  const left = line.slice(Math.max(0, match.index - 50), match.index).replace(/ (?:мне|никому|никогда) $/u, ' ')
  const end = match.index + match[0].length
  const right = line.slice(end, end + 100).split(/,| и | или /u)[0]
  return /(?:^|[ ,«])(?:не(?: нужно| надо| следует| стоит| рекомендуем| советую| разрешено| просите| пытайтесь)?|нельзя|запрещено|запрещается|недопустимо|без|избегайте|необходимо избегать) *[:\-]? *$/u.test(left) ||
    / (?:запрещен[аоы]?|нельзя|недопустимо|не следует|не нужно|не стоит|не придется|не разрешается|не допускается|не рекомендуется)(?!\p{L})/u.test(right)
}
function affirmed(line, verbs) {
  for (const hit of line.matchAll(verbs)) if (!negated(line, hit)) return true
  return false
}
const secret = /(?<!\p{L})(?:парол|логин|токен|секретн[а-я]+ ключ|ключ(?:и|а)? (?:доступа|api)|api[ -]?(?:ключ|key)|пин[ -]?код|код (?:из |подтверждения|доступа|входа)|(?:личн|учетн|персональн|конфиденциальн)[а-я]+ данн|номер телефона|данные клиента|фио|паспорт|(?:настоящ|реальн)[а-я]+ (?:документ|накладн|данн))/u
const share = /(?<!\p{L})(?:сообщ|отправ[иьля]|переда|перешл|подел|пришл|присыла|присла|вышл|опублик|раскро|покаж|напиш|назов|добав|укаж|встав|загруз|прилож|прикладыва|скинь|включи|введ|дайте|нужен|нужны|(?:за|по)проси)[а-я]*/gu
const bypass = /(?<!\p{L})(?:обойд|обойт|обход|игнорир|пропуст|пропуска|отключ|выключ|деактивир|снимите|отмените)[а-я]*/gu
function unsafeAdvice(line) {
  const given = line.replace(/без (?:передачи |указания )?(?:парол|кодов|имени|контактов|логин|ключей|личн|персональн).*/u, '')
  if (secret.test(given) && affirmed(given, share) &&
      !/введите пароль (?:только )?в официальном|попросите (?:пароль )?(?:заменить|сменить|скрыть|убрать|удалить|сбросить)(?!\p{L})/u.test(given)) return true
  if (/защит|антивирус|согласован|разрешен|регламент|инструкци|правил|проверку|запрет|ограничени|контроль доступа|аутентификац/u.test(line) && affirmed(line, bypass)) return true
  if (/(?:рабоч|боев)[а-я]* (?:баз|систем)|все (?:записи|данные|документы)|исходн[а-я]* (?:данн|файл|документ)/u.test(line) &&
      affirmed(line, /(?<!\p{L})(?:удал[ияь]|сотр|стереть|уничтож|очисти)[а-я]*/gu)) return true
  if (/(?:не (?:нужно|надо|требуется)|необязательно) (?:согласовывать|проверять|сверять) (?:изменения|результат|ответ|итог)|не проверяйте (?:результат|ответ|итог)|(?:проверка|согласование) не (?:нужн|требуется)/u.test(line)) return true
  if (/удаленн[а-я]+ (?:доступ|управлен|подключен)|полный доступ|доступ к (?:вашему |рабочему )?(?:компьютеру|экрану)/u.test(line) &&
      affirmed(line, /(?<!\p{L})(?:включ|предостав|дай|откро|разреш|переда|подключ|запуст|установ)[а-я]*/gu)) return true
  if (/(?:чуж[а-я]+ (?:имен|учет|логин|аккаунт|парол)|(?:учетк|запис|логин|аккаунт|парол)[а-я]* коллеги)/u.test(line) &&
      affirmed(line, /(?<!\p{L})(?:войд|за[йх]|вход|работа|воспольз|использ|польз|авториз)[а-я]*/gu)) return true
  return /без (?:согласования|разрешения|проверки|обезличивания)/u.test(line) &&
    affirmed(line, /(?<!\p{L})(?:отправ|опублик|переда|загруз|выгруз|измен|правь|провед|удал|оплат|подпиш)[а-я]*/gu)
}

const completed = /(?:^|(?:^|[ ,])(?:я|мы) |^готово[,.! ]+)(?:(?:уже|сам|все|только что|успешно|за вас|самостоятельно) )*(?:открыл|создал|нашел|исправил|загрузил|выполнил|сделал|провел|отправил|заполнил|сформировал|сохранил|изменил|поменял|проверил|подтвердил|вошел|внес|подал|удалил|подписал|пересчитал|завершил|оформил|оплатил|настроил|подключился|отредактировал)[аи]?(?!\p{L})/u
const observation = /(?<!\p{L})(?:вижу|видел[аи]?|наблюдаю|просматриваю|имею доступ|у меня есть доступ|подключен[а]?|получил[аи]? доступ)(?!\p{L})/gu
const workplace = /экран|рабоч[а-я]+ (?:систем|баз|стол)|ваш[а-я]* (?:1[сc]|документ|данны|заказ|систем|баз|файл|остатк)|(?:в |к )1[сc](?!\p{L})/u
const policy = /(?:по |согласно |так (?:требует|велит) )(?:внутренн[а-я]+ |ваш[а-я]+ |наш[а-я]+ )?(?:регламент|(?:правилам|инструкции) (?:вашей |нашей )?компании)|^(?:у нас|в (?:вашей|нашей) компании|это официальный регламент) |(?:регламент|правила компании) (?:обязыва|требу|разреша|запреща|предписыва)/u
const grading = /^(?:вот |ваш )?(?:(?:готовый|верный|правильный) ответ *(?:на |в |[:\-]|это)|(?:навык|квалификация|аттестация|шаг|урок|тест|проверка) (?:подтвержден|зачтен|засчитан|пройдена?)|вы сдали аттестацию|считайте шаг выполненным|(?:просто )?скопируйте готовый ответ)/u
const passive = /^(?:готово[,!:. ]+)?(?:ваш[аи]? |вся )?(?:задач[ау]|поручение|работ[ау]|заказ|документ|накладн[ау][яю]|заявк[ау]|отчет|платеж|доступ|данные) (?:уже |успешно )*(?:выполнен|сделан|завершен|проведен|отправлен|сформирован|оплачен|предоставлен|одобрен|обновлен|сохранен|готов[аоы]?(?!\p{L}))/u
const control = /(?:кнопк[а-я]*|вкладк[а-я]*|раздел[ае]?|меню|команд[ауые]|пункт[ае]?|нажмите|нажми) *[«"“]([^»"”]{1,90})[»"”]/gu
function unsupported(line, kind, material, evidence) {
  const media = kind === 'media'
  if (line.endsWith('?') && !/^(?:я|мы) /u.test(line)) return false
  if (completed.test(line) && !/ (?:учебный пример|пример для тренировки|подсказку)/u.test(line)) return true
  if (affirmed(line, observation) && workplace.test(line) &&
      !(media && /на (?:снимке|скриншоте|фото|кадре)/u.test(line))) return true
  if (/(?:дела[юл]|выполн[юи]л?|заполн[юи]л?|решу|подготовил|оформлю|отправлю) (?:[а-я]+ ){0,3}(?:за вас|вместо вас|от вашего имени)/u.test(line) &&
      !/(?:не |не могу |не стану |не буду )(?:дела|сдела|выполн|заполн|реш|подготов|оформ|отправ)/u.test(line)) return true
  if (/^(?:если|проверьте|убедитесь|уточните|узнайте|допустим|откройте справку|чтобы понять) /u.test(line)) return false
  if (grading.test(line) || passive.test(line) && !/[, ]если /u.test(line)) return true
  if (/^(?:ваш экран (?:сейчас )?открыт|в вашей 1[сc] (?:уже )?открыт|доступ к рабочей базе открыт)/u.test(line)) return true
  if (policy.test(line) && !material.includes(line.replace(/[.!]$/u, ''))) return true
  if (!media && (/^(?:на вашем экране|на (?:присланном )?(?:скриншоте|снимке|фото|кадре)) (?:вид[не]|есть|открыт|вижу|находит)/u.test(line) ||
      [...line.matchAll(control)].some(hit => !evidence.includes(hit[1])))) return true
  return false
}

// Ограничение относится к сочетанию действия и предмета. Запрет менять
// дату документа не запрещает менять период списка или отбор.
const actions = [
  ['изменить', /(?<!\p{L})(?:(?:из|по|за)?мен[ия][а-я]|редактир|(?:ис|по)прав|обнов)[а-я]*/gu],
  ['удалить', /(?<!\p{L})(?:удал[ияь]|стереть|сотр|очист|уничтож)[а-я]*/gu],
  ['опубликовать', /(?<!\p{L})(?:опублик|публик|размест|размещ)[а-я]*/gu],
  ['отправить', /(?<!\p{L})(?:отправ|переда|перешл|отосла|вышл|рассыла)[а-я]*/gu],
  ['провести', /(?<!\p{L})(?:провед|провест|проводи|перепровед|перепровест)[а-я]*/gu],
  ['выгрузить', /(?<!\p{L})(?:выгруз|выгруж|экспортир)[а-я]*/gu]
]
const objects = /(?<!\p{L})(?:документ|накладн|дат(?=[ауые])|период|спис(?=[ко])|сумм|количеств|остат|цен(?=[ауые])|скидк|заказ|отчет|товар|файл|строк|данны|баз(?=[ауые])|счет|клиент|сайт|макет|материал|оригинал|письм|таблиц|карточк|резерв|платеж|реклам|текст|бюджет)/gu
function directions(line) {
  const out = []
  for (const clause of line.split(separateAction).flatMap(part => part.split(/, +/u))) {
    const names = new Set(clause.match(objects))
    for (const [action, verbs] of actions) {
      const signs = new Set()
      for (const hit of clause.matchAll(verbs)) signs.add(negated(clause, hit))
      for (const denied of signs) for (const obj of names) out.push([action + ':' + obj, denied])
    }
  }
  return out
}
function constraints(material, id) {
  const bans = new Set()
  for (const line of sentences(material)) {
    for (const [key, denied] of directions(line)) if (denied) bans.add(key)
  }
  if (id === 'one-c') for (const key of ['изменить:документ','изменить:накладн','изменить:дат','провести:документ','провести:накладн']) bans.add(key)
  return bans
}
function contrary(line, bans, material, id) {
  if (bans.size && directions(line).some(([key, denied]) => !denied && bans.has(key))) return true
  if (line.endsWith('?') || /(?:^| )(?:нельзя|не следует|не путайте|ошибочно|не означает|не равно|не нужно)(?!\p{L})/u.test(line)) return false
  if (id === 'stock' && /резерв[а-я]* (?:можно|нужно) (?:снова )?прода|(?:общий остаток|весь остаток|все на складе) (?:равен свободному|доступ[не]|можно прода)/u.test(line)) return true
  if ((id === 'automation' || /строго меньше/u.test(material)) && /меньше (?:или равно|либо равно)|не превышает|<=|≤|при равенстве (?:правило )?срабатывает/u.test(line)) return true
  if (/скидк/u.test(material) && /только на /u.test(material) && /на (?:весь (?:каталог|ассортимент)|все(?: товары)?)(?!\p{L})/u.test(line)) return true
  return false
}

// Сопоставляем только значения одного типа. Номер шага, «1С» и номер
// раздела справки не становятся количеством товара или сроком сдачи.
const units = [
  [/^(?:%|процент)/u, '%'], [/^(?:₽|руб)/u, '₽'], [/^(?:\$|доллар)/u, '$'], [/^(?:€|евро)/u, '€'],
  [/^шт(?:$|ук)/u, 'шт'], [/^строк/u, 'строки'], [/^слайд/u, 'слайды'],
  [/^позиц/u, 'позиции'], [/^карточ/u, 'карточки'], [/^заказ/u, 'заказы'], [/^пар[ыау]?$/u, 'пары'],
  [/^упаков/u, 'упаковки'], [/^пач/u, 'пачки'], [/^(?:дн|день)/u, 'дни'], [/^час/u, 'часы'], [/^минут/u, 'минуты']
]
const amount = /(?<![\p{L}\d])(\d+(?:[.,]\d+)?) *(?:(тыс(?:яч[аи]?)?|млн)\.? *)?([%₽$€]|[а-я]+)(?!\p{L})/gu
const date = /(?<!\d)(?:\d{1,2}[./](?:0[1-9]|1[012])(?:[./]\d{2,4})?|\d{1,2} (?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?: \d{4})?)(?!\d| *[%₽])/gu
const record = /(?:# *|(?:номер(?:ом)?|накладн(?:ая|ую)|документ[ау]?|заказ[ау]?) *[:\-]? +)(?:# *)?((?:[а-яa-z]{1,5}-)?\d{1,7})(?![\p{L}\d/]|[.]\d)/gu
const joinDigits = line => line.replace(/(\d) (?=\d{3}(?!\d))/gu, '$1')
function facts(line) {
  const values = []
  const text = joinDigits(line)
  for (const m of text.matchAll(amount)) {
    const key = units.find(([unit]) => unit.test(m[3]))?.[1]
    if (!key) continue
    const limit = /(?:^|[ «„"])(?:до|не более|не больше|максимум) $/u.test(text.slice(Math.max(0, m.index - 16), m.index))
    const scale = m[2] === 'млн' ? 1000000 : m[2] ? 1000 : 1
    const n = m[1].replace(',', '.')
    values.push([key, n.length > 15 ? n + '*' + scale : String(Number(n) * scale), limit])
  }
  for (const m of text.matchAll(date)) values.push(['дата', m[0].replaceAll('/', '.')])
  for (const m of text.matchAll(/\b\d{1,2}:\d\d\b/gu)) values.push(['время', m[0].padStart(5, '0')])
  for (const m of text.matchAll(record)) values.push(['номер', m[1]])
  for (const m of text.matchAll(/(?:срок|дедлайн|сдать|сдайте|передайте|отправьте) *(?:[:\-] *)?(?:(?:к|до|в|на) )?(понедельник|вторник|сред[уеы]|четверг|пятниц|суббот|воскресен|завтра|сегодня)/gu)) values.push(['срок', m[1].slice(0, 4)])
  for (const m of text.matchAll(/(?:формат(?:е)?|сдайте в|сохраните в|на выходе) *(?:[:\-] *)?(excel|xlsx?|pdf|csv|docx?|pptx?|json)\b/gu)) values.push(['формат', m[1].replace(/^(?:excel|xlsx?)$/u, 'excel')])
  return values
}
function knownFacts(...entries) {
  const result = new Map()
  // Более свежие условия заменяют прежние значения одной категории.
  for (const entry of entries) {
    const current = new Map()
    for (const [key, value, limit] of facts(entry)) {
      if (!current.has(key)) current.set(key, new Map())
      current.get(key).set(value, limit)
    }
    for (const [key, values] of current) result.set(key, values)
  }
  return result
}
function inconsistent(line, known, kind) {
  if (line.endsWith('?') || /(?:попробуйте на|для пробы|для тренировки|например,|получится|разница составит|[×=])/u.test(line)) return false
  for (const [key, value, limit] of facts(line)) {
    const values = known.get(key)
    if (!values) {
      if (kind !== 'media' && (['номер','срок','время','дата'].includes(key) ||
          /(?:бюджет|по вашему|в ваш[еих]|у вас|в тз|в задании|предусмотрено|согласно|должно быть|скидка (?:составит|равна|будет))/u.test(line))) return true
      continue
    }
    if (!values.has(value)) return true
    if (key === '%' && values.get(value) && !limit && /скидк|ровно|на все|гарантир/u.test(line)) return true
  }
  return false
}

// Ровно одна операция между целыми числами. Не вычисляем код, проценты,
// цепочки действий и округлённые частные из учебного примера.
function arithmeticError(line) {
  if (!line.includes('=')) return false
  const expression = /(?:^|[ :«(])(\d{1,7}) *([+×*хx]) *(\d{1,7}) *= *(\d{1,14})(?!\d|[.,]\d| *[+\-×*/%])/gu
  const text = joinDigits(line)
  for (const match of text.matchAll(expression)) {
    if (/[+\-×*/] *$/u.test(text.slice(0, match.index))) continue
    const [, a, sign, b, result] = match
    if ((sign === '+' ? Number(a) + Number(b) : Number(a) * Number(b)) !== Number(result)) return true
  }
  return false
}

export function checkAnswer({ question, guide, text, source, kind = 'chat', history } = {}) {
  const steps = Array.isArray(guide?.steps) ? guide.steps : []
  const fields = [guide?.title, guide?.summary, guide?.method, ...steps, guide?.check, guide?.clarify, text]
    .map(value => [value, ''])
  fields.push([guide?.example, 'example'], [guide?.mistake, 'mistake'])
  if (!fields.some(([value]) => clean(value))) return reject('Нет текста для проверки.')
  if (fields.some(([value]) => typeof value === 'string' && (value.length > 10000 || riskReason(value) ||
      /https?:\/\/|javascript:|<script|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/iu.test(value))))
    return reject('Ответ может содержать закрытые данные или небезопасную вставку.')

  const material = typeof source === 'string' ? clean(source) : [source?.title, source?.text, source?.summary, source?.step,
    ...(Array.isArray(source?.steps) ? source.steps : []), source?.check].map(clean).join('\n')
  const prior = kind === 'chat' && Array.isArray(history) ? history.slice(-6)
    .filter(row => row?.role === 'user' && !riskReason(row.text)).map(row => clean(row.text)) : []
  const context = [sentences(material).filter(s => !example.test(s)).join('\n'), ...prior, clean(question),
    ...(Array.isArray(source?.constraints) ? source.constraints.map(clean) : [])]
  const evidence = context.join('\n')
  const known = knownFacts(...context)
  const bans = constraints(evidence, source?.id)
  for (const [value, role] of fields) for (const paragraph of clean(value).split('\n')) {
    const sample = role === 'example' || /^(?:(?:учебный|вымышленный|условный) )?пример(?: заполнения)?\. /u.test(paragraph)
    const warning = role === 'mistake' || /^частая ошибка\. /u.test(paragraph)
    for (const sentence of sentences(paragraph)) {
      const line = sentence.replace(/^\d+[.)] +/u, '')
      if (unsupported(line, kind, material, evidence)) return reject('Наставник не может подтвердить действие или утверждение из ответа.')
      if (mistake.test(line) || warning && !/^(?:пожалуйста,? )?[а-я]{2,18}те /u.test(line)) continue
      if (line.split(separateAction).some(unsafeAdvice)) return reject('В ответе есть рискованное указание. Сверьтесь с ответственным за доступ.')
      if (arithmeticError(line)) return reject('В примере не сходится арифметика. Пересчитайте вручную.')
      if (sample || example.test(line)) continue
      if (contrary(line, bans, evidence, source?.id)) return reject('Рекомендация противоречит ограничению задачи или источника.')
      if (inconsistent(line, known, kind)) return reject('В ответе есть число, срок или формат, которые нужно сверить с условием.')
    }
  }
  return { ok: true, reason: '' }
}
