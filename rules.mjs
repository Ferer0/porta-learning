// Количество задано в целых штуках. Неверный ввод не превращаем в ноль.
export function units(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  const raw = String(value).trim()
  if (!/^[0-9]+$/.test(raw)) return null
  const n = Number(raw)
  return Number.isSafeInteger(n) ? n : null
}

export const labels = ['Пополнить', 'В норме', 'Проверить']
export const sampleRows = [
  ['T-01', 6, 6, 1], ['T-02', 3, 5, 0], ['T-03', 4, '', 2], ['T-04', 9, 6, 1],
  ['T-05', 0, 3, 0], ['T-06', 'нет', 8, 2], ['T-07', 1, -2, 2]
]

export function evaluateRule(rule, left, right) {
  const count = units(left)
  const min = units(right)
  if (count === null || min === null) return rule.bad
  if (rule.op === 'lt') return count < min ? 0 : 1
  if (rule.op === 'lte') return count <= min ? 0 : 1
  if (rule.op === 'gt') return count > min ? 0 : 1
  throw new TypeError('Unknown rule')
}

export function simulate(rule, manual) {
  const results = sampleRows.map(([,left,right,expected], index) => {
    const actual = evaluateRule(rule,left,right)
    return { actual, manualOK: manual[index] === expected, ruleOK: actual === expected }
  })
  return { results, passed: results.every(r => r.manualOK && r.ruleOK) }
}
