import { grade } from './core.mjs'
import { icon } from './icons.mjs'
import { meta, escapeText as e, bookmark, action } from './ui.mjs'
import { transfer } from './transfer.mjs'
import { sampleRows, labels } from './rules.mjs'

const pages = ['Метод', 'Пример', 'Практика', 'Самопроверка']
const back = () => action('back','Назад',null,'secondary')
const next = text => action('next',text)
const heading = (title, text, tone='') => `<div class="block ${tone}"><h3>${title}</h3><p class="preserve">${e(text)}</p></div>`

function method(l) {
  return `<h2>Чему вы научитесь</h2><p>${e(l.goal)}</p>
    <h3>Порядок действий</h3><ol class="method">${l.steps.map(s => `<li>${e(s)}</li>`).join('')}</ol>
    <div class="block blue"><h3>${icon('Sparkles')} Запрос к ИИ</h3><p>Замените текст в квадратных скобках своими учебными данными.</p>
    <blockquote>${e(l.prompt)}</blockquote>${action('copy','Скопировать запрос','Copy','secondary compact')}</div>
    <div class="actions">${next('Разобрать пример')}</div>`
}

function example(l) {
  const x = l.example
  return `<h2>Разбор на примере</h2>
    ${heading('Исходные данные', x.input)}
    ${heading('Пример ответа ИИ', x.output, 'blue')}
    ${heading('Как проверить ответ', x.explanation, 'green')}
    ${heading('Типичная ошибка',x.mistake,'warn')}
    <div class="actions">${back()}${next('Перейти к практике')}</div>`
}

function practice(l, row) {
  const review = row.reviewed ? grade(l, row.answers) : null
  return `<h2>Проверьте себя</h2>${heading('Ваша задача',l.exercise.brief,'blue')}
    <form id="sc-quiz">
      ${l.exercise.questions.map((q,i) => {
        const correct = review?.results[i]
        return `<fieldset><legend>${i + 1}. ${e(q.text)}</legend>
          ${q.options.map((o,j) => `<label class="choice"><input type="radio" name="q${i}" value="${j}" required ${row.answers[i] === j ? 'checked' : ''} ${review ? 'disabled' : ''}><span>${e(o)}</span></label>`).join('')}
          ${!review ? `<button type="button" class="under" data-act="sc-hint" data-value="${i}">${icon('Lightbulb',17)}Попросить подсказку</button><div class="hint" aria-live="polite"></div>` :
            heading(correct ? 'Верно' : 'Нужно исправить',q.explanation,correct ? 'green' : 'warn')}
        </fieldset>`
      }).join('')}
      ${review ? `<h3 id="sc-score" tabindex="-1">Верно ${review.score} из ${review.total}. ${review.passed ? 'Теперь попробуйте без подсказок.' : 'Сверьтесь с разбором и попробуйте ещё раз.'}</h3>` : ''}
      <div class="actions">${back()}${review ? (review.passed ? next('Самостоятельное задание') : action('retry','Исправить ответы','RotateCcw')) :
        '<button class="btn primary" type="submit">Проверить ответы</button>'}</div>
    </form>`
}

function simulator() {
  const options = labels.map((label,i) => `<option value="${i}">${label}</option>`).join('')
  return `<form id="sc-sim">
    <h3>Ваша разметка в штуках</h3>
    <table class="stock" aria-label="Метки для семи товаров"><thead><tr><th>Товар</th><th>Остаток</th><th>Мин.</th><th>Метка</th></tr></thead>
    <tbody>${sampleRows.map(([id,n,min],i) =>
      `<tr><th scope="row">${id}</th><td>${n}</td><td>${min === '' ? 'пусто' : min}</td><td><select name="s${i}" aria-label="Метка ${id}" required><option value="">Выбрать</option>${options}</select></td></tr>`).join('')}</tbody></table>
    <h3>Ваше правило</h3>
    <label>Когда ставить «Пополнить»?<select name="op" required><option value="">Выберите условие</option>
      <option value="lte">Остаток ≤ минимума</option>
      <option value="lt">Остаток &lt; минимума</option>
      <option value="gt">Остаток &gt; минимума</option></select></label>
    <p>Остальные корректные строки получат метку «В норме».</p>
    <label>Если поле пустое, неверное или отрицательное<select name="bad" required><option value="">Выберите метку</option>${options}</select></label>
    <button class="btn primary" type="submit">${icon('Play',17)}Пробный запуск</button>
    <div id="sc-sim-result" aria-live="polite"></div>
  </form>`
}

export function comparison(l) {
  return `${heading(l.id === 'automation' ? 'Проверка пройдена' : 'Вариант для сверки',transfer[l.id].sample,'green')}
    <form id="sc-confirm"><h3>Проверьте свой результат</h3>
      ${l.checklist.map((line,i) => `<label class="choice"><input type="checkbox" name="check${i}" required>${e(line)}</label>`).join('')}
      <p>Отметьте только то, что вы действительно проверили. Если что-то пропустили, исправьте работу.</p>
      <button class="btn primary" type="submit">${icon('Check')}Завершить урок</button>
    </form>`
}

function finish(l, state) {
  const other = l.id === 'first-day' ? 'automation' : 'first-day'
  const followup = state.progress[other].completed ? '' :
    `<a class="btn primary" href="#school/lesson/${other}">${other === 'automation' ? 'Перейти к автоматизации' : 'Пройти первый день'}</a>`
  return `<div class="finish">${icon('Trophy',45)}<h2>Урок пройден</h2><p>Все три ответа верны. Вы отметили, что самостоятельно сверили результат с образцом.</p></div>
    <h3>Что пригодится в работе</h3><ul>${l.checklist.map(c=>`<li>${e(c)}</li>`).join('')}</ul>
    <div class="actions">${followup}<a href="#school/progress" class="btn secondary">Мой прогресс</a></div>
    ${action('restart','Пройти заново','RotateCcw','text')}`
}

function independent(l, row, state) {
  if (row.completed) return finish(l,state)
  return `<h2>Задание без подсказок</h2><p>${e(transfer[l.id].task)}</p>
    ${l.id === 'automation' ? simulator() :
      `<form id="sc-independent">
        <label>Ваш вариант<textarea required rows="5" maxlength="1600" name="work" placeholder="Напишите свой ответ по учебному примеру"></textarea></label>
        <p>Ответ останется на этой странице до выхода из задания. Проверяйте смысл, формулировка может отличаться от образца.</p>
        <button type="submit" class="btn primary">Сверить с образцом</button>
      </form>`}
    <div id="sc-comparison" tabindex="-1"></div><div class="actions">${back()}</div>`
}

export function study(l,state) {
  const row = state.progress[l.id]
  const last = row.page === 3
  return `<div class="crumb"><a href="#school/catalog">Каталог уроков</a> / ${e(l.topic)} ${bookmark(l,state)}</div>
  <h1>${e(l.title)}</h1>
  <div class="study-meta">${meta(l)}<span>Учебная ситуация</span></div>
  <ol class="stepper">${pages.map((title,i) =>
    `<li class="${i < row.page ? 'past' : ''}" ${i === row.page ? 'aria-current="step"' : ''}><span>${i < row.page ? icon('Check',16) : i + 1}</span>${title}</li>`).join('')}</ol>
  <div class="work-grid"><article class="panel lesson">${[method, example, practice, independent][row.page](l,row,state)}</article>
  <aside class="resources">
    <div class="notice"><h3>${icon('BookOpen')}Источник</h3><p>${e(l.source)}. Версия ${l.version}.</p>
      <small>Все данные вымышлены. Сверяйте рабочие действия с актуальными инструкциями своей команды.</small></div>
    ${!last ? `<div class="notice blue"><h3>${icon('Sparkles')}Наставник</h3><p>Найдите нужный пункт инструкции или разберите шаг по подсказке.</p>${action('mentor','Открыть наставника',null,'secondary compact')}</div>` : ''}
  </aside></div>`
}
