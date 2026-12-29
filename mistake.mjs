import { e, btn } from './views.mjs'
import { icon as i } from './icons.mjs'
import { riskReason } from './privacy.mjs'
import { diagnoseMistake, mistakeExercise } from './mistake-drills.mjs'

// Каждый разбор привязан к одному наблюдению в текущем отчёте. Передаём
// через кнопки только вид и индекс строки, даже когда в цитате есть разметка.
function available(row) {
  if (row?.state) return ['conflict','manual'].includes(row.state)
  return ['missing','check'].includes(row?.status) && !['manual','conflict'].includes(row.verification)
}

export function mistakeButton(row, index) {
  const ref = (row.state ? 'check-' : 'item-')+index
  return available(row) ? btn('wk-mistake','Научиться больше не допускать эту ошибку',
    'GraduationCap','button mk-start',ref,`aria-describedby="wk-${ref}"`) : ''
}

export function startMistake(d, value, renew = false) {
  const match = /^(check|item)-([0-9])$/u.exec(value)
  if (!match || !d.report) return
  const row = d.report[match[1]+'s']?.[match[2]]
  if (!available(row)) return
  if (!renew && d.training?.value === value) {
    d.training.open = true
    return d.training
  }
  const topic = diagnoseMistake(row)
  const exercise = mistakeExercise(topic,d.brief+'\n'+d.work,d.nextSeed)
  d.nextSeed = exercise.seed+1
  d.training = {value, row, topic, exercise, open:true, solo:true}
  return d.training
}

const numeric = /^\d{1,9}(?:[.,]\d{1,2})?$/u
const option = (x, v) => /^[0-2]$/u.test(v) && !!x.options?.[Number(v)]

export function mistakeInput(t, name, value) {
  if (!t?.open || t.passed) return
  if (name === 'amount') t.amount = /^\d{0,9}(?:[.,]\d{0,2})?$/u.test(value) && !riskReason(value) ? value : ''
  if (name === 'choice' && option(t.exercise,value)) t.choice = value
}

export function checkMistake(t, data) {
  if (!t?.open || t.passed) return
  const x = t.exercise
  const answer = typeof data.amount === 'string' ? data.amount.trim() : ''
  const chosen = typeof data.choice === 'string' ? data.choice : ''
  if (x.amount !== undefined) {
    mistakeInput(t, 'amount', answer)
    if (!numeric.test(answer) || !t.amount) {
      t.feedback = riskReason(answer) || 'Введите одно число без знака и единицы измерения. Дробную часть можно отделить запятой.'
      return
    }
  }
  if (x.options) {
    if (!option(x,chosen)) {
      t.feedback = 'Выберите один вариант для проверки.'
      return
    }
    t.choice = chosen
  }
  const wrongAmount = x.amount !== undefined && Number(answer.replace(',','.')) !== x.amount
  const wrongChoice = x.options && Number(chosen) !== x.correct
  if (wrongAmount || wrongChoice) {
    t.solo = false
    t.hinted = true
    t.feedback = (wrongAmount ? 'Число пока не сходится. ' : 'Перепроверьте выбранное утверждение. ') + x.hint
    return
  }
  t.feedback = ''
  t.passed = true
}

const quote = (row, work) => row.claim || (row.evidence && work.includes(row.evidence) ? row.evidence : '')
const citation = (label, text) => text ? `<div class="mk-quote"><small>${e(label)}</small><blockquote>${e(text)}</blockquote></div>` : ''
const actionBar = (primary, more) => `<div class="mk-actions">${primary}${more}</div>`

function practiceForm(t) {
  const x = t.exercise
  const amount = x.amount === undefined ? '' : `<label class="mk-number">${e(x.label)}
    <input name="amount" inputmode="decimal" maxlength="12" type="text" required value="${e(t.amount)}" placeholder="Ваш ответ">
  </label>`
  const choices = !x.options ? '' : `<fieldset class="mk-options"><legend>${e(x.ask)}</legend>
    ${x.options.map((text,k) => `<label><input type="radio" name="choice" value="${k}" required ${String(k)===t.choice?'checked':''}><span>${e(text)}</span></label>`).join('')}
  </fieldset>`
  const feedback = t.feedback || (t.hinted ? x.hint : '')
  return `<form id="wk-form" autocomplete="off" class="mk-form">
    ${amount}${choices}
    ${feedback ? `<p class="mk-feedback ${t.feedback?'again':''}" id="mk-feedback" tabindex="-1" role="status">${e(feedback)}</p>` : ''}
    ${actionBar(`<button class="primary" type="submit">${i('Check',18)}${t.feedback?'Проверить ещё раз':'Проверить ответ'}</button>`,
      (t.hinted ? '' : btn('wk-mistake-hint','Подсказка','Lightbulb','plain')) + btn('wk-mistake-next','Другой пример','RefreshCw','plain'))}
  </form>`
}

function nextStep(t) {
  const x = t.exercise
  const answer = [x.amount?.toLocaleString('ru-RU'), x.options?.[x.correct]].filter(Boolean).join(' · ')
  return `<div class="mk-success" id="mk-success" tabindex="-1" role="status">
    <b>${i('CircleCheck',18)} Верно${t.solo?' с первой попытки':''}</b>
    <p>${e(answer)}</p><p>${e(x.explain)}</p>
  </div>
  <div class="mk-back"><h2>Теперь ваша работа</h2><p>${e(t.topic.back)}</p>
    ${actionBar(btn('wk-mistake-edit','Вернуться к своей работе','PencilLine','primary'),
      btn('wk-mistake-next','Другой пример','RefreshCw','plain'))}
  </div>`
}

export function mistakeView(d) {
  const t = d.training, {row,topic,exercise} = t
  const basis = row.basis || row.requirement
  const title = row.state === 'conflict' ? 'Где расхождение' : row.status === 'missing' ? 'Возможный пропуск' : 'Что требует сверки'
  return `<div class="mk-lesson">
    ${btn('wk-mistake-back','К сверке с ТЗ','ArrowLeft','plain mk-return')}
    <h1 id="mk-title" tabindex="-1">${e(topic.title)}</h1>
    <div class="mk-grid">
      <section class="mk-source">
        <h2>${i('FileSearch',19)}${title}</h2>
        ${citation(row.basis && !row.fromBrief ? 'Данные из работы' : 'Требование ТЗ',basis)}
        ${citation('Ваш фрагмент',quote(row,d.work))}
        <div><b>${row.state==='conflict'?'Возможная причина':'Почему стоит перепроверить'}</b><p>${e(topic.why)}</p></div>
      </section>
      <section class="mk-task">
        <h2 id="mk-task" tabindex="-1">${i('GraduationCap',20)}Практика на других данных</h2>
        <p class="mk-story">${e(exercise.task)}</p>
        ${t.passed ? nextStep(t) : practiceForm(t)}
      </section>
    </div>
    <small class="mk-note">${i('Lock',15)}Учебный пример проверяется в этой вкладке. Ваш черновик остаётся без изменений.</small>
  </div>`
}

// Для сравнения достаточно исходного фрагмента, прежнего текста и ключа
// наблюдения. Ответ на тренировку и его ключ в черновик не переносим.
export function beginCorrection(d) {
  const t = d.training
  if (!t?.open || !t.passed) return
  const {row, topic, solo} = t
  const single = row.state
    ? !d.report.unchecked && d.report.checks.filter(r => r.key === row.key).length === 1
    : d.report.items.filter(r => r.requirement === row.requirement).length === 1
  d.correction = {row, topic, solo, single, brief:d.brief, work:d.work, original:quote(row,d.work)}
  return {claim:d.correction.original, advice:topic.back}
}

export function correctionAdvice(d) {
  const c = d.correction
  if (!c || d.brief !== c.brief) return ''
  const details = c.row.requirement || c.original
  return `<section class="mk-correction"><h2>${i('PencilLine',18)}Повторная попытка · ${e(c.topic.title)}</h2>
    ${details ? `<blockquote>${e(details)}</blockquote>` : ''}
    <p>${e(c.topic.back)}</p>
    <small>Исправьте черновик своими словами. Чтобы сравнить попытки, оставьте ТЗ прежним.</small>
  </section>`
}

const clean = v => v.trim().replace(/\s+/gu,' ').toLowerCase()

function compare(c, work, report) {
  const row = c.row
  if (clean(c.work) === clean(work)) return {note:'Текст работы не изменился. Вернитесь к черновику, когда сверите данные.'}
  const matches = row.state ? (report.checks || []).filter(r => r.key === row.key)
    : report.items.filter(r => r.requirement === row.requirement)
  if (!c.single || matches.length !== 1 || row.state && report.unchecked)
    return {note:'Сопоставить тот же пункт однозначно не удалось. Удаление строки или замена исходных чисел не подтверждает исправление.'}
  const current = matches[0], after = quote(current,work)
  if (current.state === 'conflict' || current.verification === 'conflict')
    return {after, note:'В этом пункте осталось противоречие. Перепроверьте расчёт или условие.'}
  if (after && clean(after) === clean(c.original))
    return {after, note:'Выбранный фрагмент остался прежним. Проверьте его по источнику.'}
  if (row.state) {
    if (row.state === 'conflict' && current.state === 'agrees' && after &&
        ['mistake-trend','mistake-percent','mistake-equation','mistake-bound'].includes(c.topic.id))
      return {after, verified:true, note:'Теперь этот фрагмент согласуется с числами или условием ТЗ. Остальные пункты и исходные данные проверьте отдельно.'}
    return {after, verified:false, note:'Сверьте этот фрагмент с исходным документом. По тексту нельзя подтвердить фактическое значение или действие.'}
  }
  if (current.status === 'missing') return {note:'Для этого требования по-прежнему не найден явный ответ. Проверьте текст или приложение.'}
  if (current.status === 'found' && after && !c.work.includes(after))
    return {after, verified:false, note:'Для требования появился новый фрагмент. Сопоставьте его с источником и решите, полностью ли он отвечает на вопрос.'}
  return {after, verified:false, note:'Пункт остаётся на самопроверке. Проверьте именно тот файл, запись или результат, о котором сказано в ТЗ.'}
}

export function finishCorrection(d, onSkill) {
  const c = d.correction
  if (!c) return
  if (c.brief !== d.brief) {
    delete d.correction
    return
  }
  c.result = compare(c,d.work,d.report)
  if (c.recorded || c.result.verified === undefined) {
    c.solo = false
    return
  }
  c.recorded = true
  const {id,title} = c.topic
  onSkill?.({id,title,solo:c.solo,verified:c.result.verified})
}

export function correctionResult(d) {
  const c = d.correction, result = c?.result
  if (!result) return ''
  return `<section class="mk-correction" role="status">
    <h2>${i(result.verified?'CircleCheck':'FileSearch',18)}После тренировки · ${e(c.topic.title)}</h2>
    ${c.row.requirement ? `<p>${e(c.row.requirement)}</p>` : ''}
    ${c.original ? citation('Было',c.original) : `<small>Было · ${c.row.status==='missing'?'фрагмент не найден':'нужна ручная сверка'}</small>`}
    ${citation('Стало',result.after)}
    <p>${e(result.note)}</p>
    ${result.verified ? '' : btn('wk-mistake-retry','К этому пункту','PencilLine','plain')}
  </section>`
}
