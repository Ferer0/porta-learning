// Локальная подсказка перед сохранением. По одному тексту нельзя надёжно
// распознать пароль без подписи, скрытые контакты или намерение автора.
// Не используйте отсутствие совпадений как разрешение на передачу данных.
const email = /[\p{L}\d._%+-]@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/u
const international = /\+(?:[ ().-]{0,3}\d){8,15}(?!\d)/
const phone = /(?:^|[^\p{L}\d])(?:[78][ .-]?(?:\(\d{3}\)|\d{3})|\(\d{3}\)|9\d{2}|05\d)[ .-]?\d{3}[ .-]?\d{2}[ .-]?\d{2}(?![\p{L}\d])/u
const labelledPhone = /(?:^|[^\p{L}\d])(?:тел(?:ефон)?|мобильный|позвоните|whatsapp|phone)[ .:=-]{0,5}(?:[ ().-]{0,3}\d){7,15}(?!\d)/iu

const keyPrefix = /\b(?:sk[-_]|gh[pousr]_|github_pat_|xox[baprs]-|AIza|AKIA)[a-zA-Z0-9_-]{12,}/
const signedToken = /\beyJ[\w-]{4,}\.[\w-]{4,}\.[\w-]{4,}/
const credentials = /(?:\bbearer\s+[\w.+~\/-]{5,}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|https?:\/\/[^\s/@:]+:[^\s/@]+@)/i
const label = /(?:^|[^\p{L}\d])(?:пароль|pass(?:word|wd)?|pwd|токен|(?:api|апи)[ _-]?(?:key|ключ|token|токен)|ключ[ _-]?(?:api|апи|доступа)|секретный ключ|(?:(?:access|refresh|auth)[ _-]?)?token|(?:client[ _-]?)?secret|пин[ -]?код|код из смс)(?![\p{L}\d])/giu
const qualifier = /^["'»”]?(?:\s+(?:доступа|api|апи)(?![\p{L}\d]))?(?:\s+(?:для|от|к|в|на)\s+[^:;=!?\s]+)?/iu

function hasSecret(text) {
  if (keyPrefix.test(text) || signedToken.test(text) || credentials.test(text)) return true
  for (const match of text.matchAll(label)) {
    const start = match.index + match[0].length
    // Учитываем подписи в JSON и в обычном сообщении, в том числе «пароль от 1С».
    const rest = text.slice(start, start + 120).replace(qualifier, '')
    if (/^\s*[:=-]\s*\S/u.test(rest)) return true
    const value = rest.match(/^\s+([^\s,;]+)/u)?.[1]
    if (!value || /^1[сc][.?!]?$/iu.test(value)) continue
    if (/^["'«“].+|^[a-z][\w-]{4,}/iu.test(value) || (value.length >= 3 && /\d/.test(value))) return true
  }
  return false
}

export function riskReason(text) {
  if (typeof text !== 'string') return ''
  const input = text.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/[\u2010-\u2015\u2212]/gu, '-')
  if (hasSecret(input)) return 'Уберите пароль, токен или ключ доступа.'
  if (email.test(input)) return 'Уберите адрес электронной почты.'
  if (international.test(input) || phone.test(input) || labelledPhone.test(input)) return 'Уберите номер телефона.'
  return ''
}

// Проверяем формат ссылки, не открывая её. Существование записи и права
// сотрудника проверяет сам менеджер паролей.
const vaultHost = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*(?:1password\.(?:com|eu|ca)|bitwarden\.(?:com|eu))$/

export function safeVaultLink(text) {
  if (typeof text !== 'string') return ''
  const raw = text.trim()
  // URL убирает пустое имя пользователя и не отличает пустые ? и # по search/hash.
  if (!/^https:\/\/[a-z0-9.-]+(?::443)?\/[^\s\\@?#\p{C}]+$/iu.test(raw)) return ''
  try {
    const url = new URL(raw)
    if (url.hostname.length > 253 || !vaultHost.test(url.hostname) || riskReason(url.hostname)) return ''
    const path = decodeURIComponent(url.pathname)
    if (!/[\p{L}\d]/u.test(path) || /[\\@?#\p{C}]/u.test(path) || riskReason(path)) return ''
    return url.href
  } catch {
    return ''
  }
}

const imperative = /^(?:сделай|выполни|напиши|подготовь|составь|собери|заполни|создай|оформи|сформируй|проведи|реши|рассчитай|посчитай|отправь)(?:те)?$/
const work = /^(?:сделать|выполнить|написать|подготовить|составить|собрать|заполнить|создать|оформить|сформировать|провести|решить|рассчитать|посчитать|отправить)$/
const guidance = /^(?:как|где|почему|объяснить|рассказать|показать|подсказать|научить|научи)$/

export function isDelegation(query) {
  if (typeof query !== 'string') return false
  const clean = query.normalize('NFKC').toLowerCase().replaceAll('ё', 'е')
  return clean.split(/[.!?;\n]/).some(part => {
    const words = part.match(/[а-яa-z0-9]+/g) ?? []
    if (words.some((word, i) => {
      if (!imperative.test(word) || words[i - 1] === 'не') return false
      const next = words[i + 1]
      const object = next === 'мне' || next === 'пожалуйста' ? words[i + 2] : next
      return !guidance.test(object) && !/^(?:закладку|заметку|урок)$/.test(object)
    })) return true
    if (words.some(word => guidance.test(word))) return false
    const phrase = words.join(' ')
    if (/(?:^| )(?:дай|выдай|пришли)(?:те)? готов(?:ый|ую|ое|ые) /.test(phrase)) return true
    return words.some(word => work.test(word)) &&
      /(?:^| )(?:за меня|вместо меня|можешь|можете|сможешь|сможете|прошу)(?: |$)/.test(phrase)
  })
}
