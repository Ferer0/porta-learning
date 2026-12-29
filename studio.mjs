import { icon } from './icons.mjs'
import { btn, e, tool } from './views.mjs'

export function studioTools(n) {
  if (!Number.isSafeInteger(n) || n < 0) return ''
  const attrs = `aria-controls="studio-slot-${n}" aria-expanded="false"`
  return btn('studio-chart', 'Схема', 'Network', 'studio-tool', n, attrs + ' title="Показать схему и скачать её бесплатно"') +
    btn('studio-video', 'Видео', 'CirclePlay', 'studio-tool', n, attrs + ' title="Создать видео с подписями на этом устройстве"')
}

// SVG допускает меньше управляющих символов, чем HTML. Разметку экранируем при выводе.
const clean = value => typeof value === 'string'
  ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu, '�').replace(/\s+/gu, ' ').trim() : ''

function extract(data) {
  const steps = Array.isArray(data?.steps) && data.steps.map(clean).filter(Boolean)
  if (!steps?.length) return null
  const items = steps.map((text, i) => {
    // Только законченное предложение можно вынести в заголовок без пересказа смысла.
    const first = /^(.{8,60}?[.!?]) (?=[А-ЯЁA-Z«])/u.exec(text)
    const label = `Шаг ${i + 1} из ${steps.length}`
    return {text, label, title: first?.[1] || label, body: text.slice(first?.[0].length || 0)}
  })
  const check = clean(data.check)
  if (check) items.push({text: check, title: 'Как себя проверить', label: 'Самопроверка', body: check, check: true})
  return {title: clean(data.title) || 'Подсказка наставника', items}
}

function wrap(text, width, measure) {
  const lines = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word
    if (measure(next) <= width) { line = next; continue }
    if (line) lines.push(line)
    if (measure(word) <= width) { line = word; continue }
    line = ''
    for (const char of word) {
      if (line && measure(line + char) > width) { lines.push(line); line = '' }
      line += char
    }
  }
  if (line) lines.push(line)
  return lines
}

// Автономный SVG с текстом и геометрией. Все строки включаются целиком.
function diagram({title, items}) {
  const ctx = document.createElement('canvas').getContext?.('2d')
  let y = 44
  function block(text, x, size, weight, color) {
    if (ctx) ctx.font = `${weight} ${size}px Arial, sans-serif`
    const measure = t => ctx ? ctx.measureText(t).width : [...t].length * size
    return wrap(text, 786 - x, measure).map(row => {
      const start = y
      y += Math.ceil(size * 1.4)
      return `<text x="${x}" y="${start + size}" font-size="${size}" font-weight="${weight}" fill="${color}">${e(row)}</text>`
    }).join('')
  }
  let content = block('ХЕППИ   /   СХЕМА ОТВЕТА', 44, 16, 700, '#91bdff')
  y += 14
  content += block(title, 44, 34, 700, '#f3f7ff')
  y += 30
  items.forEach(({title, body, check}, i) => {
    const start = y
    const tone = check ? '#70e0c3' : '#93bdff'
    y += 18
    const heading = block(title, 140, 23, 700, check ? tone : '#f3f7ff')
    y += 6
    const caption = block(body, 140, 21, 400, '#cfdef6')
    y += 22
    content += `<rect x="106" y="${start}" width="702" height="${y - start}" rx="16" fill="${check ? '#123139' : '#132746'}"/>
      <circle cx="65" cy="${start + 36}" r="22" fill="${tone}"/>
      <text x="65" y="${start + 44}" text-anchor="middle" fill="#081729" font-size="23" font-weight="700">${check ? '✓' : i+1}</text>
      ${heading}${caption}`
    if (i < items.length - 1) content += `<path d="M65 ${start + 65} V${y + 22} m-7 -7 7 7 7 -7" stroke="#7199d8" stroke-linecap="round" fill="none" stroke-width="3"/>`
    y += 20
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="852" height="${y+24}" viewBox="0 0 852 ${y+24}" font-family="Arial, sans-serif" lang="ru">
    <title>${e(title)}</title><rect width="100%" height="100%" fill="#09162a"/>${content}</svg>`
}

function chart({title, items}) {
  return `<strong class="studio-title">${e(title)}</strong>
    <ol class="studio-path" role="list" aria-label="Последовательность действий">${items.map(({title, body, check}, i) =>
    `<li class="${check ? 'studio-check' : ''}"><span class="studio-node" aria-hidden="true">${check ? icon('Check', 19) : i + 1}</span>
      <div><b>${e(title)}</b><p>${e(body)}</p></div></li>`).join('')}</ol>`
}

const width = 960, height = 720, fps = 20
const font = (size, weight = 500) => `${weight} ${size}px "Segoe UI", Arial, sans-serif`
function fit(ctx, text, sizes, room) {
  for (const size of sizes) {
    ctx.font = font(size)
    const measure = t => ctx.measureText(t).width
    const lines = wrap(text, 842, measure)
    const count = Math.floor(room / (size * 1.24))
    if (lines.length <= count) return {size, lines}
    if (size === sizes.at(-1)) {
      lines.length = count
      const last = [...lines.at(-1)]
      while (last.length && measure(last.join('') + '…') > 842) last.pop()
      lines[count-1] = last.join('').trimEnd() + '…'
      return {size, lines, brief: true}
    }
  }
}

// Измеряем текст один раз до записи. В каждом кадре меняются только переход и ход показа.
function storyboard(ctx, {title, items}) {
  const heading = fit(ctx, title, [33, 28], 44)
  const slides = items.map(item => ({...item, ...fit(ctx, item.text, [50, 44, 39, 35], 360)}))
  const seconds = Math.max(12, Math.min(28, 6 * slides.length))
  const brief = heading.brief || slides.some(s => s.brief)
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const bg = ctx.createLinearGradient(0, 0, width, height)
  bg.addColorStop(0, '#162f59')
  bg.addColorStop(0.65, '#0c1a32')
  bg.addColorStop(1, '#081222')
  function dot(x, y, radius, color) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
  }
  function frame(progress) {
    const at = progress * slides.length
    const index = Math.min(slides.length - 1, Math.floor(at))
    const slide = slides[index]
    const color = slide.check ? '#71e2c4' : '#99c4ff'
    const shift = still || !index ? 0 : Math.max(0, 1 - (at - index) * seconds / slides.length * 3) ** 2
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = font(heading.size)
    ctx.fillStyle = '#c4d9fa'
    ctx.fillText(heading.lines[0], 58, 60)
    ctx.font = font(29, 700)
    ctx.fillStyle = color
    ctx.fillText(slide.label.toUpperCase(), 58, 137)
    ctx.globalAlpha = 1 - shift
    ctx.font = font(slide.size)
    ctx.fillStyle = '#f6f9ff'
    slide.lines.forEach((text, i) => ctx.fillText(text, 58, 346 + 17 * shift + (i - (slide.lines.length - 1)/2) * slide.size * 1.24))
    ctx.globalAlpha = 1
    ctx.fillStyle = '#375277'
    ctx.fillRect(74, 594, 812, 6)
    ctx.fillStyle = color
    ctx.fillRect(74, 594, progress * 812, 6)
    dot(74 + 812 * progress, 597, 7, color)
    ctx.textAlign = 'center'
    ctx.font = font(26, 700)
    slides.forEach((item, i) => {
      const x = 74 + 812 * i / slides.length
      if (i === index) dot(x, 597, 37, color + '35')
      dot(x, 597, 26, i <= index ? color : '#324f76')
      ctx.fillStyle = i <= index ? '#081529' : '#d0dff5'
      ctx.fillText(item.check || i < index ? '✓' : String(i+1), x, 597)
    })
    dot(886, 597, 10, progress === 1 ? color : '#6080ae')
    ctx.font = font(22)
    ctx.fillStyle = '#a4bfeb'
    ctx.fillText(brief ? 'Сокращено. Полный текст в ответе наставника.' : 'Хеппи  ·  Наследство', 480, 672)
  }
  return {frame, seconds, brief}
}

const shortened = 'Часть подписей сокращена. Полный текст в ответе выше.'
const slot = n => document.getElementById('studio-slot-' + n)
const buttons = n => document.querySelectorAll(`[aria-controls="studio-slot-${n}"]`)
const download = (url, name, label) => `<a class="studio-tool" href="${e(url)}" download="${name}">${icon('Download', 16)}${label}</a>`

export function installStudio({s, getSlides, notice, stopVoice}) {
  let active
  function release(run) {
    clearTimeout(run.timer)
    const {recorder, stream, player, url} = run
    run.recorder = run.stream = run.player = run.url = null
    if (recorder) {
      recorder.ondataavailable = recorder.onstop = recorder.onerror = null
      try { if (recorder.state !== 'inactive') recorder.stop() } catch { /* Уже остановлен браузером. */ }
    }
    for (const track of stream?.getTracks() || []) track.stop()
    if (player) {
      player.onerror = null
      player.pause()
      player.removeAttribute('src')
      player.load()
    }
    if (url) URL.revokeObjectURL(url)
  }
  function stop() {
    const run = active
    if (!run) return
    active = null
    release(run)
    run.card.remove()
    for (const button of buttons(run.n)) button.setAttribute('aria-expanded', 'false')
  }
  // Индексы могут сдвинуться, если из истории удалены первые сообщения.
  function current(run) {
    if (active !== run) return false
    if (s.page === 'chat' && run.thread === s.thread && run.message === s.thread.messages[run.n] && slot(run.n)) return true
    stop()
    return false
  }
  function mount(run) {
    const target = slot(run.n)
    if (run.card.parentElement !== target) target.replaceChildren(run.card)
    for (const button of buttons(run.n)) button.setAttribute('aria-expanded', String(button.dataset.act === run.act))
  }
  function sync() {
    const run = active
    if (!run || !current(run)) return
    if (JSON.stringify(run.data) !== JSON.stringify(extract(getSlides(run.n)))) return stop()
    mount(run)
  }
  function panel(run, title, body) {
    run.card.innerHTML = `<figcaption>${icon(run.act === 'studio-chart' ? 'Network' : 'CirclePlay', 19)}${title}
      ${tool('studio-close', 'Закрыть материал', 'X', run.n)}</figcaption>${body}`
  }
  function showSlide(run, play = false) {
    clearTimeout(run.timer)
    const {items} = run.data
    const slide = items[run.index]
    const area = run.card.querySelector('.studio-slide')
    area.innerHTML = `<b>${e(slide.label)}</b><p>${e(slide.text)}</p>`
    if (items.length < 2) return
    run.card.querySelector('[data-act="studio-prev"]').disabled = !run.index
    run.card.querySelector('[data-act="studio-next"]').disabled = run.index === items.length - 1
    run.playing = play && run.index < items.length - 1
    const toggle = run.card.querySelector('[data-act="studio-play"]')
    toggle.title = run.playing ? 'Остановить показ слайдов' : 'Запустить показ слайдов'
    toggle.setAttribute('aria-label', toggle.title)
    toggle.innerHTML = icon(run.playing ? 'Square' : 'Play', 18)
    if (run.playing) run.timer = setTimeout(() => {
      if (!current(run)) return
      run.index++
      showSlide(run, true)
    }, 6000)
  }
  function fallback(run, why = 'Здесь не удалось создать видео. Шаги можно посмотреть на слайдах.') {
    if (!current(run)) return
    release(run)
    run.index = 0
    const controls = run.data.items.length > 1 ? `<div class="studio-foot">
      ${btn('studio-prev','Назад','ArrowLeft','studio-tool',run.n)}
      ${tool('studio-play','Запустить показ слайдов','Play',run.n)}
      ${btn('studio-next','Дальше','ArrowRight','studio-tool',run.n)}</div>` : ''
    panel(run, 'Слайды', `<small role="status">${why}</small><strong class="studio-title">${e(run.data.title)}</strong>
      <div class="studio-slide" aria-live="polite" aria-atomic="true"></div>${controls}`)
    showSlide(run)
  }
  function play(run, blob, movie) {
    release(run)
    run.url = URL.createObjectURL(blob)
    panel(run, `Видео · ${movie.seconds} с · без звука`, `<video controls playsinline preload="auto" aria-label="${e(run.data.title)}"></video>
      <div class="studio-foot"><small role="status">Видео готово. ${movie.brief ? shortened : 'Полный текст в ответе выше.'}</small>
      ${download(run.url, 'Подсказка.webm', 'Скачать WebM')}</div>`)
    const player = run.player = run.card.querySelector('video')
    player.onerror = () => { if (run.player === player) fallback(run, 'Браузер не открыл видео. Ниже те же шаги на слайдах.') }
    player.src = run.url
  }
  function record(run) {
    try {
      const Recorder = window.MediaRecorder
      const mimeType = ['video/webm;codecs=vp8', 'video/webm'].find(t => Recorder && Recorder.isTypeSupported?.(t) !== false)
      if (!mimeType) return fallback(run)
      const canvas = document.createElement('canvas')
      if (!canvas.captureStream) return fallback(run)
      canvas.width = width
      canvas.height = height
      canvas.setAttribute('aria-hidden', 'true')
      const movie = storyboard(canvas.getContext('2d', {alpha: false}), run.data)
      panel(run, `Создаю видео · ${movie.seconds} с`, `<small role="status">Оставьте вкладку открытой. Ролик с подписями, без звука. ${movie.brief ? shortened : ''}</small>
        <div class="studio-foot">${btn('studio-close', 'Отменить запись', 'Square', 'studio-tool', run.n)}</div>`)
      run.card.querySelector('.studio-foot').before(canvas)
      const stream = run.stream = canvas.captureStream(fps)
      const recorder = run.recorder = new Recorder(stream, {mimeType, videoBitsPerSecond: 1_500_000})
      const chunks = []
      const live = () => run.recorder === recorder && current(run)
      let complete = false
      recorder.ondataavailable = ({data}) => { if (live() && data?.size) chunks.push(data) }
      recorder.onerror = () => { if (live()) fallback(run) }
      recorder.onstop = () => {
        if (!live()) return
        if (!complete || !chunks.length) return fallback(run)
        try { play(run, new Blob(chunks, {type: 'video/webm'}), movie) }
        catch { fallback(run) }
      }
      recorder.start()
      const start = performance.now()
      function tick() {
        if (!live()) return
        try {
          const elapsed = performance.now() - start
          movie.frame(Math.min(1, elapsed / (movie.seconds * 1000 - 200)))
          if (elapsed < movie.seconds * 1000) run.timer = setTimeout(tick, 1000 / fps)
          else {
            complete = true
            run.timer = setTimeout(() => { if (live()) fallback(run) }, 4000)
            recorder.stop()
          }
        } catch { fallback(run) }
      }
      tick()
    } catch { fallback(run) }
  }
  function action(act, val) {
    const n = Number(val)
    if (!Number.isSafeInteger(n) || n < 0 || String(n) !== String(val) || s.page !== 'chat') return
    const message = s.thread.messages[n]
    if (message?.role !== 'assistant' || !slot(n)) return
    const run = active
    if (run?.n === n && current(run)) {
      if (act === 'studio-close' || act === run.act) {
        stop()
        for (const button of buttons(n)) if (button.dataset.act === run.act) button.focus()
        return
      }
      if (run.index !== undefined && run.data.items.length > 1 && act === 'studio-play') {
        if (run.index === run.data.items.length - 1) run.index = 0
        return showSlide(run, !run.playing)
      }
      if (run.index !== undefined && (act === 'studio-prev' || act === 'studio-next')) {
        const index = run.index + (act === 'studio-prev' ? -1 : 1)
        if (run.data.items[index]) { run.index = index; showSlide(run) }
        return
      }
    }
    if (act !== 'studio-chart' && act !== 'studio-video') return
    const data = extract(getSlides(n))
    if (!data) return notice('В этом ответе нет шагов для разбора.')
    stop()
    const card = document.createElement('figure')
    card.className = 'studio-card'
    active = {act, n, card, thread: s.thread, message, data}
    mount(active)
    if (act === 'studio-chart') {
      let link = ''
      try {
        active.url = URL.createObjectURL(new Blob([diagram(data)], {type: 'image/svg+xml;charset=utf-8'}))
        link = download(active.url, 'Схема.svg', 'Скачать SVG')
      } catch { notice('Скачивание схемы недоступно в этом браузере.') }
      panel(active, 'Схема', chart(data) + `<div class="studio-foot"><small>Бесплатно на этом устройстве</small>${link}</div>`)
    } else {
      stopVoice?.()
      record(active)
    }
    card.scrollIntoView({block: 'nearest'})
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    if (active?.recorder) fallback(active, 'Запись прервалась при смене вкладки. Шаги доступны на слайдах.')
    else if (active?.playing) showSlide(active)
    else active?.player?.pause()
  })
  window.addEventListener('pagehide', stop)
  return {action, stop, sync}
}
