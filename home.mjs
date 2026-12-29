import { lessons } from './core.mjs'
import { profile } from './config.mjs'
import { icon } from './icons.mjs'
import { escapeText as e, meta, art, bookmark, action, empty } from './ui.mjs'
import { getLesson } from './state.mjs'

const navigation = [
  ['home', 'House', 'Мой план'],
  ['catalog', 'LayoutGrid', 'Все уроки'],
  ['progress', 'ChartNoAxesColumn', 'Мой прогресс'],
  ['saved', 'Bookmark', 'Сохранённые уроки'],
  ['share', 'NotebookPen', 'Обмен опытом'],
  ['integrations', 'Plug', 'Интеграции']
]

export function sidebar(page,state) {
  return `<div class="sc-nav" role="navigation" aria-label="Разделы обучения">${navigation.map(([key,glyph,name])=>{
    const current=page===key||(page==='lesson'&&key==='catalog')
    return `<a href="${key==='home'?'#school':'#school/'+key}" ${current?'aria-current="page"':''}>
      ${icon(glyph,17)}${name}${key==='saved'&&state.saved.length?`<small>${state.saved.length}</small>`:''}</a>`
  }).join('')}</div>`
}

export function header(){
  return `<div class="sc-tools">
    <button class="sc-find" type="button" data-act="sc-search">${icon('Search',18)}Поиск по урокам <kbd>Ctrl K</kbd></button>
    ${action('mentor','Наставник','Sparkles','secondary compact')}
    <button type="button" class="icon-button" data-act="sc-profile" aria-label="Профиль ученика" title="Профиль ученика">${icon('UserRound',19)}</button>
    <button type="button" class="icon-button" data-act="sc-help" aria-label="Помощь по урокам" title="Помощь по урокам">${icon('CircleHelp',19)}</button>
  </div>`
}

function cards(items, state) {
  return `<div class="cards">${items.map(l => {
    const row = state.progress[l.id]
    const { src,theme } = art(l)
    return `<article class="card">
      <a href="#school/lesson/${l.id}" class="card-link">
        <div class="card-img ${theme}"><img src="${src}" alt=""></div>
        <div class="card-text"><div class="card-meta"><span>${row.completed ? 'Урок пройден' : row.started ? 'В процессе' : e(l.topic)}</span>${meta(l)}</div>
          <h3>${e(l.title)}</h3>
        </div>
      </a>${bookmark(l,state)}</article>`
  }).join('')}</div>`
}

export function home(state, track) {
  const newcomer = track === 'first-day', ai = track === 'prompt-writing'
  const lesson = getLesson(track)
  const row = state.progress[track]
  const order = ai ? ['data-privacy','product-check','product-data'] : newcomer ? ['prompt-writing', 'data-privacy', 'product-data'] : ['product-data', 'prompt-writing', 'product-check']
  const description = ai ? e(lesson.goal) : newcomer ? 'Узнайте, как получить доступ, уточнить первую задачу и передать результат наставнику.' :
    'Настройте правило пополнения запасов и проверьте его на учебных данных без доступа к ERP.'
  const tag = row.completed ? 'Урок пройден' : row.started ? 'Шаг ' + (row.page + 1) + ' из 4' : newcomer ? 'Стартовый урок' : 'Практикум'
  const resume = lessons.find(x => x.id === state.recent && x.id !== track && state.progress[x.id].started && !state.progress[x.id].completed)
  return `<div class="headline"><h1>Каталог уроков</h1>
    <div class="switch" role="group" aria-label="Выбор маршрута">
      <button data-act="sc-track" data-value="prompt-writing" aria-pressed="${ai}">Запрос к ИИ</button>
      <button data-act="sc-track" data-value="first-day" aria-pressed="${newcomer}">Новичку</button>
      <button data-act="sc-track" data-value="automation" aria-pressed="${track==='automation'}">Автоматизация</button>
    </div></div>
    <section class="hero sky" aria-label="Рекомендуемый маршрут">
      <div class="hero-copy">
        <div class="pill">${icon(row.completed ? 'CircleCheck' : 'GraduationCap',18)} ${tag}</div>
        <h2>${ai ? e(lesson.title) : newcomer ? 'Первый день <br>в ' + e(profile.organization) : 'Автоматизация <br>рутины'}</h2>
        <p>${description}</p>
        <div class="hero-actions"><a class="btn primary" href="#school/lesson/${lesson.id}">${icon(row.completed ? 'BookOpen' : 'Play',17)}${row.completed ? 'Открыть итог' : row.started ? 'Продолжить' : 'Начать урок'}</a>${meta(lesson)} <span class="steps-meta">4 шага</span></div>
      </div>
      <img class="hero-art" src="${art(lesson).src}" alt="">
    </section>
    ${resume ? `<a href="#school/lesson/${resume.id}" class="resume">${icon('BookOpen')}Продолжить урок «${e(resume.title)}»</a>` : ''}
    <div class="section-head"><h2>Уроки для вас</h2><a href="#school/catalog">Весь каталог ${icon('LayoutGrid',17)}</a></div>
    ${cards(order.map(getLesson),state)}
    <div class="sc-invite"><span>Продолжить обучение с ИИ</span><a href="#teacher">Уроки по ИИ ${icon('ArrowRight',16)}</a></div>`
}

export function catalog(state, category) {
  const categories = ['Все', ...new Set(lessons.map(l => l.topic))]
  const matches = lessons.filter(l => category === 'Все' || category === l.topic)
  return `<h1>Каталог уроков</h1><div class="filters">${categories.map(c =>
    `<button data-act="sc-filter" data-value="${e(c)}" aria-pressed="${category === c}">${e(c)}</button>`).join('')}</div>${cards(matches,state)}`
}

export function saved(state) {
  return `<h1>Сохранённые уроки</h1>${state.saved.length ? cards(state.saved.map(getLesson),state) : empty('Bookmark','Сохраните полезный урок','Нажмите на значок закладки в каталоге или в самом уроке.') }`
}

export function progress(state) {
  const done = lessons.filter(x => state.progress[x.id].completed).length
  return `<h1>Мой прогресс</h1><div class="panel"><h2>Пройдено ${done} из ${lessons.length}</h2>
    <progress value="${done}" max="${lessons.length}" aria-label="Пройдено уроков"></progress>
    <p>Учитываются уроки, где вы верно ответили на все вопросы и сверили самостоятельную работу с образцом. Это личная самопроверка.</p>
    ${lessons.map(l => {
      const row = state.progress[l.id]
      return `<a href="#school/lesson/${l.id}" class="progress-row">${icon(row.completed ? 'CircleCheck' : 'BookOpen')} <b>${e(l.title)}</b>
        <span>${row.completed ? 'Пройдено' : row.started ? 'Шаг ' + (row.page + 1) + ' из 4' : 'Начать'}</span></a>`
    }).join('')}</div>`
}

export function sharing(state) {
  const d = state.draft
  return `<h1>Обмен опытом</h1>
  <div class="panel"><h2>Подготовьте памятку для коллеги</h2>
    <p>Опишите вымышленный пример без имён, контактов и внутренних данных. Черновик виден только в этом браузере. Перед выгрузкой проверьте текст.</p>
    <form id="sc-draft" autocomplete="off"><small id="sc-privacy" role="status"></small>
      <label>Чему научится коллега<input name="title" value="${e(d.title)}" maxlength="90" required placeholder="Например, сверять размер в карточке товара"></label>
      <label>Как это сделать<textarea name="steps" maxlength="1800" rows="5" required placeholder="Запишите действия по порядку">${e(d.steps)}</textarea></label>
      <label>Как проверить результат<textarea name="check" maxlength="500" required placeholder="Как понять, что всё получилось?">${e(d.check)}</textarea></label>
      <div class="actions"><button type="submit" class="btn primary">Просмотреть памятку</button>
      ${action('clear-draft','Удалить черновик','Trash2','secondary')}</div>
    </form>
  </div><div class="notice"><b>Памятка для отдела</b><p>Этот черновик остаётся личным. Для проверки экспертом оформите три шага в разделе <a href="#share">«Памятки»</a>. Перед отправкой обязательно проверьте текст.</p></div>`
}

export function integrations() {
  const features = [
    ['Plug', 'ERP и рабочая панель', 'Открытие урока из рабочей задачи и возврат подтверждённого результата.'],
    ['KeyRound','Корпоративный вход','Единая учётная запись, роли и раздельный доступ для разных организаций.'],
    ['BrainCircuit','ИИ-наставник и внешняя память','Подключение модели и вашей базы знаний. В демо работают подсказки и поиск по материалам урока.'],
    ['BookOpenCheck','Редакция и проверка источников','Версии инструкций, назначение эксперта и отзыв устаревших рекомендаций.'],
    ['ClipboardCheck','Запись выбранных действий','Сотрудник сам выбирает этапы, удаляет лишнее и проверяет памятку перед отправкой.'],
    ['ChartNoAxesCombined','Аналитика обучения','Сводные показатели по самостоятельным попыткам и заданиям, которые требуют доработки.']
  ]
  return `<h1>Интеграции</h1><div class="panel"><h2>Подключение систем</h2><p>Для выбора темы, просмотра примера или настройки связи откройте <a href="#apps">интеграции портала</a>. Ниже перечислены возможности из первого учебного плана.</p></div><div class="features">${features.map(([glyph,title,body],index) =>
    `<article class="panel">${icon(glyph,26)}<h3>${title}</h3><span class="status">${index<2?'В разработке':'Доступно частично'}</span><p>${body}</p>${['','','<a href="#apps">Подключения</a>','<a href="#share">Проверка памяток</a>','<a href="#rooms">Рабочие пространства</a>','<a href="#proof">Проверка навыков</a>'][index]}</article>`).join('')}</div>`
}
