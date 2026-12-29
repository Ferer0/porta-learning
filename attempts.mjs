// Короткие ответы вроде «18» имеют смысл только внутри конкретной попытки.
// В контексте оставляем её условия, без текста сотрудника и готового результата.
const count = n => Number.isInteger(n) && n > 0 && n <= 9999
const unitOf = word => !word ? '' : word.startsWith('пар') ? 'pairs' : word.startsWith('единиц') ? 'units' : 'items'
const terms = {
  pairs:{one:'пара',few:'пары',many:'пар'},
  items:{one:'штука',few:'штуки',many:'штук'},
  units:{one:'единица',few:'единицы',many:'единиц'}
}
const plurals = new Intl.PluralRules('ru')
const label = task => terms[task.unit].many
const amountOf = (task,number) => number+' '+terms[task.unit][plurals.select(number)]

// Контекст может прийти из старой истории или в запросе к серверу. Собираем
// заново только поля, которые удаётся проверить для этой темы.
export function readAttempt(topic, saved) {
  if (!saved) return
  const {kind, unit, groups, size, total, reserved, request} = saved
  if (topic === 'promotion' && kind === 'scope' || topic === 'customer-case' && kind === 'promise') return {kind}
  if (topic === 'receiving' && kind === 'packs' && count(groups) && size === undefined && unit === undefined) return {kind,groups}
  if (typeof unit !== 'string' || !Object.hasOwn(terms,unit)) return
  const exercise = saved.exercise === true ? {exercise:true} : {}
  if (topic === 'receiving' && kind === 'packs' && count(size) && (groups === undefined || count(groups))) {
    return {kind,unit,size,...(groups ? {groups} : {}),...exercise}
  }
  if (topic === 'stock' && kind === 'reserve' && count(total) &&
      Number.isInteger(reserved) && reserved >= 0 && reserved <= total) {
    return {kind,unit,total,reserved,...(count(request) ? {request} : {}),...exercise}
  }
}

const reply = (attempt, text, state) => ({attempt,text,state})
const clarify = (text,state) => reply('clarify',text,state)
const hint = (text,state) => reply('hint',text,state)
const units = String.raw`(?:пар(?:а|ы|у)?|штук(?:а|и|у)?|шт\.?|единиц(?:а|ы|у)?)`
const pack = String.raw`(?:пач(?:к[аиеу]|ек)|(?:короб|упаков)(?:к[аиеу]|ок)|ящик(?:а|е|ов)?)`
const quantity = String.raw`(\d{1,4})(?!\d|[.,]\d| \d{3})`
const packCount = new RegExp(String.raw`(?<![\p{L}\d.,/-])${quantity}\s*(?:полн\p{L}* )?${pack}(?!\p{L})`,'gu')
const reversedCount = new RegExp(String.raw`(?:пачек|коробок|упаковок|ящиков)\s*[:—]?\s*${quantity}`,'u')
const packSize = new RegExp(String.raw`(?:в (?:каждой |одной |одном |каждом )?${pack}(?: по)?|в кажд(?:ой|ом)(?: по)?|(?<!\p{L})по)\s*[:—]?\s*${quantity}\s*(${units})(?!\p{L})`,'gu')
const reversedSize = new RegExp(String.raw`(?<![\p{L}\d.,/-])${quantity}\s*(${units}) в (?:каждой |одной |одном |каждом )?${pack}(?!\p{L})`,'u')
const inventory = String.raw`\s*[:—]?\s*${quantity}(?:\s*(${units})(?!\p{L})|(?=[,?!. ]*$|[,.!?]| (?:в |из |под |и |на |а )))`
const inStock = new RegExp(String.raw`(?:в наличии|на складе|всего)${inventory}`,'u')
const onHold = new RegExp(String.raw`(?:в резерве|резерв|отложено|зарезервировано)${inventory}`,'u')
const requested = new RegExp(String.raw`(?:обещать|продать|отгрузить|просит|нужно)(?: (?:клиенту|покупателю))?${inventory}`,'u')
// Допускаем только однозначную запись в конце ответа. Номер заказа, дата,
// размер, стоимость и произвольная цифра в тексте попыткой не считаются.
const intro = /^(?:а |тогда |теперь |я |у меня |мне )*(?:насчитал[аи]?|посчитал[аи]?|получилось|получается|получится|получил[аи]?|вышло|свободно|доступно|итого|всего|осталось|мой ответ|ответ|итог|значит|думаю)[,: —]*/u
const suffix = /(?:[,.!? ]+(?:это )?(?:правильно|верно|так|все верно|я прав[а]?))?[.!? ]*$/u
const expression = String.raw`(\d{1,4}(?:\s*[*×хx+−-]\s*\d{1,4}){1,20})`
const onlyExpression = new RegExp('^'+expression+'$','u')
const resultPattern = new RegExp(String.raw`^(?:${expression}\s*=\s*)?(\d{1,8})\s*(${units}|${pack})?(?: свободн(?:о|ых)| доступн(?:о|ых))?$`,'u')
const isPack = new RegExp('^'+pack+'$','u')

function reported(q, after) {
  const text = q.slice(after).replace(/^[.!?, ]+/u,'').replace(intro,'').replace(suffix,'')
  if (onlyExpression.test(text)) return {formula:text.replace(/\s/g,'')}
  const m = text.match(resultPattern)
  if (!m) return
  const [,formula,result,word] = m
  return {value:Number(result),formula:formula?.replace(/\s/g,''),unit:word && isPack.test(word) ? 'packs' : unitOf(word)}
}

function validMethod(task, formula) {
  if (!formula) return true
  const [a,b,...rest] = formula.split(/\D/).map(Number)
  if (task.kind === 'reserve') return !rest.length && /[-−]/.test(formula) && a === task.total && b === task.reserved
  if (formula.includes('+')) return !/[^+\d]/.test(formula) &&
    rest.length + 2 === task.groups && [a,b,...rest].every(n=>n === task.size)
  return !rest.length && /[*×хx]/.test(formula) &&
    (a === task.groups && b === task.size || b === task.groups && a === task.size)
}

function nudge(task) {
  if (task.kind === 'packs') {
    if (!task.size) return 'Сколько в каждой из этих упаковок? Укажите количество и единицу, например «5 пар».'
    if (!task.groups) return 'Сколько одинаковых полных упаковок пришло? Напишите число упаковок. Неполные пересчитайте отдельно.'
    return 'В каждой полной упаковке '+amountOf(task,task.size)+'. Таких упаковок '+task.groups+
      '. Сколько раз нужно взять по '+task.size+'? Напишите расчёт или общее количество '+label(task)+'.'
  }
  const deal = task.request ? ' Затем сравните результат с заявкой на '+task.request+'.' : ''
  return 'В наличии '+task.total+', под заказы отложено '+task.reserved+'. Если других ограничений нет, вычтите резерв из наличия. '+
    'Сколько '+label(task)+' остаётся свободно?'+deal+' Пришлите свободное количество, и я проверю расчёт.'
}

function newExample(task) {
  if (task.kind === 'packs') {
    const groups = task.groups === 4 ? 3 : 4
    const size = [5,7,8].find(n=>n!==task.size && n*groups!==task.size*task.groups)
    return {...task,groups,size,exercise:true}
  }
  const total = task.total === 24 ? 30 : 24
  const reserved = [7,9,10].find(n=>n!==task.reserved && total-n!==task.total-task.reserved)
  return {kind:'reserve',unit:task.unit,total,reserved,exercise:true}
}

function evaluate(task, input, practice) {
  if (!input) return hint(nudge(task),task)
  if (input.unit && input.unit !== task.unit && !(task.unit === 'units' && input.unit !== 'packs')) {
    return clarify('Сверьте единицы измерения. В этой задаче нужно назвать количество '+label(task)+'. Что получится в этих единицах?',task)
  }
  const packs = task.kind === 'packs'
  const expected = packs ? task.groups * task.size : task.total - task.reserved
  const rightMethod = validMethod(task,input.formula)
  if (input.value === undefined && rightMethod) return hint('Действие выбрано верно. Какое число получится? Укажите единицу измерения.',task)
  if (!rightMethod || input.value !== expected) {
    const reason = packs && (input.value === task.groups + task.size || input.formula?.includes('+') && !rightMethod)
      ? 'Похоже, вы сложили упаковки с их содержимым. Это разные единицы.'
      : 'Пока не сходится. Проверьте числа и действие.'
    return reply('retry',reason+'\n\n'+nudge(task),task)
  }
  const check = packs
    ? 'Разделите итог на число упаковок. Должно получиться количество в одной упаковке. Сравните итог со строкой накладной для того же артикула и размера.'
    : 'Прибавьте резерв к свободному количеству и сверьте сумму с наличием.'+
      (task.request ? ' Теперь сопоставьте свободное количество с запросом на '+task.request+'.' : '')+
      ' Перед обещанием клиенту сверьте доступность по отчёту на нужную дату и склад.'
  const next = practice && !task.exercise ? newExample(task) : undefined
  const example = !next ? '' : '\n\nПопробуйте на другом примере. '+(packs
    ? 'В другой поставке '+next.groups+' упаковки по '+amountOf(next,next.size)+'. Сколько всего '+label(next)+'?'
    : 'В наличии '+next.total+', в резерве '+next.reserved+'. Других ограничений нет. Сколько '+label(next)+' свободно?')
  return reply('correct','Верно для этих условий. '+check+example,next)
}

const endOf = m => m ? m.index + m[0].length : 0
function packages(q, previous, practice) {
  const input = previous && reported(q,0)
  if (input) {
    if (previous.groups && previous.size) return evaluate(previous,input,practice)
    if (!input.formula && count(input.value)) {
      if (!previous.groups && (!input.unit || input.unit === 'packs')) {
        return evaluate({...previous,groups:input.value},undefined,practice)
      }
      if (!previous.size && input.unit && input.unit !== 'packs') {
        return evaluate({...previous,size:input.value,unit:input.unit},undefined,practice)
      }
    }
    return clarify(nudge(previous),previous)
  }
  if (previous?.groups && previous.size && !/\d/.test(q) && /сложи|сложу|прибав|умнож/u.test(q) && /пач|короб|упаков/u.test(q)) {
    return hint('Число упаковок говорит, сколько раз повторяется одно и то же количество. Сложите содержимое одинаковых упаковок или воспользуйтесь умножением. Как запишете действие?',previous)
  }
  const counts = [...q.matchAll(packCount)]
  const sizes = [...q.matchAll(packSize)]
  const batch = counts[0] || q.match(reversedCount)
  const amount = sizes[0] || q.match(reversedSize)
  if (!batch && !amount && !(previous && /пач|короб|упаков/u.test(q))) return
  if (counts.length > 1 || sizes.length > 1 || /неполн|вскрыт|разн(?:ое|ые|ых)|в другой|в остальных|частичн|поврежден|еще \d/u.test(q)) {
    return clarify('Упаковки могут различаться. Пересчитайте каждую отдельно. Для проверки пришлите одну группу одинаковых полных упаковок и количество в каждой.')
  }
  if (!batch && !amount) return
  if (!previous && !batch && amount[0].startsWith('по ')) return
  if (!amount && (!previous || previous.groups) && !/^(?:привезли |пришл[ои] |получил[аи]? |всего |вижу )?\d+ [а-я]+[.!? ]*$/u.test(q)) return
  // Дополняем только пропущенное условие. Из старой решённой задачи
  // количество или размер упаковки для новой поставки не переносим.
  const partial = previous && !(previous.groups && previous.size) ? previous : undefined
  const task = readAttempt('receiving',{kind:'packs',unit:amount ? unitOf(amount[2]) : partial?.unit,
    size:amount ? Number(amount[1]) : partial?.size, groups:batch ? Number(batch[1]) : partial?.groups})
  if (!task) return clarify('Проверьте, сколько полных упаковок пришло и сколько единиц в каждой. Для пересчёта нужны положительные целые числа.')
  if (!task.groups || !task.size) return clarify(nudge(task),task)
  return evaluate(task,reported(q,Math.max(endOf(batch),endOf(amount))),practice)
}

function stock(q, previous, practice) {
  const total = q.match(inStock), held = q.match(onHold), request = q.match(requested)
  if (total && held) {
    const stated = [total,held,request].map(m=>unitOf(m?.[2])).filter(Boolean)
    if (new Set(stated).size>1 || /упаков|короб|пачк|брака|заблокир|на удержании|в пути|на проверке/u.test(q)) {
      return clarify('Уточните единицу измерения и другие ограничения. Сравнивать можно только одну позицию на одном складе в одинаковых единицах.')
    }
    const task = readAttempt('stock',{kind:'reserve',unit:stated[0] || 'units',total:Number(total[1]),reserved:Number(held[1]),request:Number(request?.[1])})
    if (!task) return clarify('Проверьте дату, склад, единицы и строку товара. Если резерв превышает наличие, сначала уточните причину у ответственного.')
    return evaluate(task,reported(q,Math.max(endOf(total),endOf(held))),practice)
  }
  if (previous && request && !total && !held && /обещать|продать|отгрузить|покупател|клиент/u.test(q)) {
    const unit = unitOf(request[2])
    if (previous.exercise || (unit && previous.unit!=='units' && unit!==previous.unit)) {
      return clarify('Чтобы проверить заявку, назовите заново наличие, резерв и запрос покупателя в одной единице измерения.')
    }
    const task = {...previous,request:Number(request[1])}
    return hint(nudge(task),task)
  }
  if (/резерв|отложенн/u.test(q) && /продать|пообещать|отгрузить/u.test(q)) {
    return hint('Действующий резерв уже занят под заказ. Для другого покупателя ориентируйтесь на свободный остаток. Не снимайте резерв самостоятельно.'+
      (previous ? '\n\n'+nudge(previous) : ' Сопоставьте в отчёте наличие, резерв и доступное количество.'),previous)
  }
  const input = previous && reported(q,0)
  if (input) return evaluate(previous,input,practice)
}

const promotionHint = 'Покупатель может решить, что скидка распространяется на любую покупку. Какой товар участвует по условиям акции? Перепишите заголовок с этим ограничением и проверьте его на товаре, который в акцию не входит.'
const promiseHint = 'Кто подтвердил возможность замены и дату отправки? Если подтверждения нет, уточните их у ответственного и согласуйте, как исправить уже данное обещание. Составьте черновик ответа, где клиент видит проверенный факт и следующий шаг.'

export function attemptFeedback(query, topic, previous, {practice, help}) {
  const q = query.replace(/\s+/gu,' ')
  if (previous && help) {
    if (previous.kind === 'scope') return hint(promotionHint,previous)
    if (previous.kind === 'promise') return hint(promiseHint,previous)
    const why = /почему|зачем/u.test(q)
    if (previous.kind === 'packs' && previous.size && previous.groups) {
      const step = why
        ? 'Число упаковок показывает, сколько раз повторяется одно и то же количество. Если прибавить упаковки к содержимому, получатся разные единицы.'
        : 'Нарисуйте по клетке на каждую полную упаковку. Впишите в каждую количество внутри неё. Сложите только числа в клетках.'
      return hint(step+'\n\n'+nudge(previous),previous)
    }
    return hint((previous.kind === 'reserve' ? 'Часть наличия может быть уже обещана другим покупателям. ' : '')+nudge(previous),previous)
  }
  if (topic === 'receiving') return packages(q,previous,practice)
  if (topic === 'stock') return stock(q,previous,practice)
  if (topic === 'promotion') {
    if (/(?:скидк|выгод|акци)/u.test(q) && /(?<!не )(?:всем|на все|на любую)/u.test(q) && /(?:только|лишь|кроме|исключен)/u.test(q)) {
      return hint(promotionHint,{kind:'scope'})
    }
    if (previous && /(?:скидк|акци|выгод)/u.test(q) && /только|кроме|исключ|на часть/u.test(q)) {
      return hint('Вижу ограничение. Сверьте его с утверждёнными условиями. Откройте один товар из акции и один без скидки. Что увидит покупатель по ссылке?')
    }
  }
  if (topic === 'customer-case') {
    if (/(?<!не )(?<!\p{L})(?:обещал|гарантировал|пообеща[лю]|гарантирую)/u.test(q) && /замен|отправ|вернут|возврат|покупател|клиент/u.test(q)) {
      return hint(promiseHint,{kind:'promise'})
    }
    if (previous && /уточн|провер|согласу|подтвер/u.test(q) && /срок|дат[ауые]|замен|отправ|услови/u.test(q)) {
      return hint('Вы предусмотрели проверку. Сверьте, понятно ли из ответа, что уже известно и что вы ещё уточняете. Как покупатель узнает подтверждённый срок?')
    }
  }
}
