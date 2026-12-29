import { icon } from './icons.mjs'
import { riskReason } from './privacy.mjs'

const formats = {
  photo: ['image/jpeg', 'image/png', 'image/webp'],
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  voice: ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav']
}
const aliases = new Map([['audio/x-wav','audio/wav'], ['audio/x-m4a','audio/mp4'], ['audio/m4a','audio/mp4']])
const megabytes = {photo: 12, video: 50, voice: 2}
const labels = {photo: 'Фото', video: 'Видео', voice: 'Голосовое сообщение', screen: 'Снимок окна'}
const questions = {
  photo: 'Что на фото стоит проверить в первую очередь?',
  screen: 'Подскажите следующий шаг по снимку окна. Как проверить результат?',
  video: 'Что проверить на этих кадрах и как продолжить?',
  voice: 'Разберите голосовое сообщение.'
}
const mediaError = 'Не удалось прочитать файл. Проверьте формат или выберите другой файл.'
const shareAllowed = (s,kind) => !s.thread.branch && s.status.online === true && s.status.version >= 4 &&
  (kind !== 'voice' || s.status.sound !== false)
const recording = kind => kind === 'voice' || kind === 'video'
const stopTracks = stream => stream?.getTracks().forEach(track => track.stop())
const button = (action, text, cls = 'button', attrs = '') =>
  `<button type="button" class="${cls}" data-act="capture-${action}" ${attrs}>${text}</button>`
const drawing = paths => `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${paths}</svg>`
const cameraIcon = drawing('<path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11H2V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="12.5" r="4"/>')
const videoIcon = drawing('<rect x="2" y="5" width="13" height="14" rx="3"/><path d="m15 10 7-4v12l-7-4"/>')

export function captureButton(s) {
  return button('open', icon('Paperclip',20), 'capture-button',
    `aria-label="Прикрепить" title="Прикрепить" aria-haspopup="dialog" aria-controls="dialog"${s.busy ? ' disabled' : ''}`)
}

function choices() {
  const option = (source, glyph, name, hint) => button(source,
    `${glyph}<span><b>${name}</b><small>${hint}</small></span>`, 'capture-option')
  const accept = [...Object.values(formats).flat(), ...aliases.keys()].join(',')
  return `<p>Используйте учебный пример без персональных данных, паролей и документов компании.</p>
    <div class="capture-choices">
      ${option('file',icon('Paperclip',21),'Выбрать файл','Фото до 12 МБ, видео до 2 мин и 50 МБ, аудио до 45 с и 2 МБ')}
      ${option('photo',cameraIcon,'Сделать фото','Открыть камеру')}
      ${option('video',videoIcon,'Записать видео','До 45 с, без звука')}
      ${option('voice',icon('Mic',21),'Записать голосовое сообщение','До 45 с')}
      ${option('screen',icon('Monitor',21),'Снимок окна','Выберите одно окно и нажмите «Снять кадр». Без звука и управления.')}
    </div>
    <input id="capture-file" type="file" aria-label="Выберите фото, видео или аудио" hidden accept="${accept}">
    <p class="muted capture-note">Всё можно проверить и удалить перед отправкой. Камера и показ окна отключатся при смене вкладки.</p>`
}

// Ограничение на входной файл проверяется до чтения. Имя файла в чат не попадает.
export function inspectFile(file) {
  const raw = file.type.split(';')[0].trim().toLowerCase()
  const type = aliases.get(raw) || raw
  const kind = Object.keys(formats).find(key => formats[key].includes(type))
  if (!kind) throw new CaptureError('Выберите фото JPEG, PNG или WebP, видео MP4, MOV или WebM либо аудио WebM, M4A, OGG или WAV.')
  if (!Number.isSafeInteger(file.size) || file.size <= 0) throw new CaptureError('Файл пуст. Выберите другой.')
  if (file.size > megabytes[kind] * 1_000_000) throw new CaptureError(`${labels[kind]} занимает больше ${megabytes[kind]} МБ. Уменьшите файл.`)
  return {kind, type}
}

class CaptureError extends Error {}

export function frameTimes(duration) {
  if (!Number.isFinite(duration) || duration <= 0) throw new CaptureError(mediaError)
  if (duration > 120) throw new CaptureError('Выберите видео длиной до 2 минут.')
  const count = duration < 3 ? 3 : 4
  return Array.from({length: count}, (_, i) => duration * (i + 0.5) / count)
}

function frame(source, maxSide = 1600) {
  const width = source.videoWidth ?? source.naturalWidth ?? source.width
  const height = source.videoHeight ?? source.naturalHeight ?? source.height
  if (!width || !height || width * height > 50_000_000) throw new CaptureError('Проверьте размер изображения. Допустимо до 50 мегапикселей.')
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, maxSide / Math.max(width,height))
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(source,0,0,canvas.width,canvas.height)
  return canvas
}

async function jpeg(canvas, signal) {
  for (const quality of [0.86, 0.79, 0.73, 0.64]) {
    signal.throwIfAborted()
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
    signal.throwIfAborted()
    if (blob?.type === 'image/jpeg' && blob.size && blob.size <= 550_000) return blob
    canvas = frame(canvas, Math.max(canvas.width,canvas.height) * 0.77)
  }
  throw new CaptureError('Не удалось сжать снимок. Попробуйте уменьшить изображение.')
}

function dataURL(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new CaptureError(mediaError))
    reader.readAsDataURL(blob)
  })
}

// Метаданные и перемотка зависят от кодека. Повреждённые файлы не должны
// блокировать повторную попытку, а закрытие окна прерывает ожидание.
function waitFor(element, event, signal, start) {
  signal.throwIfAborted()
  return new Promise((resolve,reject) => {
    const ready = () => finish(true)
    const fail = () => finish(false)
    const timer = setTimeout(fail, 12_000)
    function finish(ok) {
      clearTimeout(timer)
      element.removeEventListener(event, ready)
      element.removeEventListener('error', fail)
      signal.removeEventListener('abort', fail)
      if (ok) resolve()
      else reject(new CaptureError(mediaError))
    }
    element.addEventListener(event, ready)
    element.addEventListener('error', fail)
    signal.addEventListener('abort', fail)
    try { start() } catch { fail() }
  })
}

async function readFile(run, file) {
  const {kind, type} = inspectFile(file)
  if (run.kind && kind !== run.kind) throw new CaptureError(mediaError)
  run.kind = kind
  const blob = file.slice(0, file.size, type)
  const url = URL.createObjectURL(blob)
  const media = document.createElement(kind === 'photo' ? 'img' : 'video')
  const {signal} = run.abort
  try {
    if (kind === 'photo') {
      await waitFor(media, 'load', signal, () => { media.src = url })
      run.original = frame(media)
      return
    }
    media.preload = 'auto'
    media.muted = media.playsInline = true
    await waitFor(media, 'loadedmetadata', signal, () => { media.src = url })
    // У некоторых WebM длительность появляется лишь после перемотки.
    // Для звука с собственного микрофона есть и время работы рекордера.
    const timedVoice = kind === 'voice' && run.elapsed > 0
    if (media.duration === Infinity && !timedVoice) {
      await waitFor(media, 'seeked', signal, () => { media.currentTime = 1e6 })
    }
    const duration = media.duration === Infinity && run.elapsed ? run.elapsed : media.duration
    if (kind === 'voice') {
      if (media.videoWidth || !Number.isFinite(duration) || duration <= 0) throw new CaptureError(mediaError)
      if (duration > 45) throw new CaptureError('Выберите голосовое сообщение длиной до 45 секунд.')
    } else {
      if (!media.videoWidth) throw new CaptureError('В файле нет видеодорожки. Выберите другой ролик.')
      if (run.source === 'video' && duration > 45) throw new CaptureError('Запись длиннее 45 секунд. Попробуйте ещё раз.')
      run.frames = []
      for (const time of frameTimes(duration)) {
        await waitFor(media, 'seeked', signal, () => { media.currentTime = time })
        run.frames.push(await jpeg(frame(media), signal))
      }
    }
    run.blob = blob
  } finally {
    media.removeAttribute('src')
    if (kind !== 'photo') media.load()
    URL.revokeObjectURL(url)
  }
}

function recorderFor(stream, kind) {
  const audio = kind === 'voice'
  const options = audio ? {audioBitsPerSecond: 64_000} : {videoBitsPerSecond: 2_000_000}
  const types = audio ? ['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'] : ['video/webm;codecs=vp8','video/mp4','video/webm']
  const mimeType = types.find(type => window.MediaRecorder.isTypeSupported?.(type))
  if (mimeType) options.mimeType = mimeType
  return new window.MediaRecorder(stream, options)
}

function displayOptions() {
  const options = {
    video:{displaySurface:'window'}, audio:false, monitorTypeSurfaces:'exclude',
    selfBrowserSurface:'exclude', surfaceSwitching:'exclude'
  }
  // Сохраняем фокус на кнопке снимка, если браузер поддерживает этот режим.
  if (window.CaptureController?.prototype?.setFocusBehavior) {
    const controller = new window.CaptureController()
    controller.setFocusBehavior('no-focus-change')
    options.controller = controller
  }
  return options
}

function reviewMarkup(run) {
  const {kind, frames} = run
  const image = !recording(kind)
  const content = image ? `
    <button id="capture-target" type="button" aria-label="Отметить место на снимке" aria-describedby="capture-directions"></button>
    <div class="capture-mark"><small id="capture-directions">Нажмите на нужное место или перемещайте метку стрелками.</small>
      ${button('clear','Убрать метку','plain','disabled')}</div>` :
    kind === 'voice' ? '<audio id="capture-play" controls aria-label="Прослушать запись"></audio>' : `
      <video id="capture-play" muted playsinline controls aria-label="Посмотреть видео"></video>
      <small>Нажмите на изображение, чтобы увеличить его. Отметьте только кадры для отправки. Само видео и звук останутся в этой вкладке.</small>
      <div class="capture-frames">${frames.map((_,n) => `<div class="capture-tile">
        ${button('frame',`<img alt="Кадр ${n + 1}">`, 'capture-frame',
          `data-value="${n}" aria-pressed="false" aria-label="Увеличить кадр ${n+1}"`)}
        <label><input type="checkbox" data-frame-index="${n}" autocomplete="off"> Кадр ${n+1}</label>
      </div>`).join('')}</div>
      <output id="capture-selection" aria-live="polite"></output>`
  const item = image ? 'снимок' : frames ? 'отмеченные кадры' : 'запись для расшифровки'
  const cost = kind === 'voice' ? 'Расшифровка и ответ оплачиваются отдельно.' : 'Запрос платный.'
  return `<fieldset class="capture-review" aria-label="Предпросмотр вложения">
    <div class="capture-bar"><b>${labels[kind]}</b>
      ${button('retry',run.source === 'file' ? 'Заменить' : 'Повторить','plain')}
      ${button('remove','Удалить','plain')}</div>
    ${content}
    <label>Опишите задачу без личных данных
      <textarea id="capture-question" rows="2" maxlength="1024" placeholder="${questions[kind]}"></textarea></label>
    <div id="capture-online" hidden>
      <label class="inline"><input id="capture-consent" type="checkbox" autocomplete="off">
        <span>Подтверждаю, что нет личных данных и секретов. Разрешаю отправить вопрос и ${item} в OpenAI один раз. ${cost}</span></label>
      ${button('send','Отправить в OpenAI','primary','disabled')}
    </div>
    <div class="capture-local">
      <small>Локально наставник ответит по описанию. Модель не анализирует файл. До смены чата или перезагрузки видны 4 последних вложения.</small>
      ${button('local','Добавить локально')}
    </div>
  </fieldset>`
}

// Рисуем на отдельной копии. Сколько бы раз ни сдвигали метку, на снимке
// будет только последняя окружность, а очистка вернёт исходные пиксели.
function mark(run, point) {
  const {canvas,original} = run
  const ctx = canvas.getContext('2d')
  ctx.drawImage(original, 0, 0)
  run.point = point
  if (!point) return
  const r = Math.max(5, Math.min(canvas.width,canvas.height) * 0.045)
  ctx.beginPath()
  ctx.arc(canvas.width*point.x, canvas.height*point.y, r, 0, Math.PI*2)
  ctx.strokeStyle = '#0a1630'
  ctx.lineWidth = Math.max(3,r * 0.23)
  ctx.stroke()
  ctx.strokeStyle = '#ffcc59'
  ctx.lineWidth *= 0.54
  ctx.stroke()
}

export function installCapture({s, modal, notice, sendCapture, stopVoice}) {
  const $ = selector => document.querySelector(selector)
  const dialog = $('#dialog')
  let active

  function release(run) {
    clearInterval(run.clock)
    clearTimeout(run.timer)
    const stream = run.stream
    run.stream = null
    stopTracks(stream)
    if (run.live) {
      run.live.srcObject = null
      run.live = null
    }
  }
  function stop() {
    const run = active
    if (!run) return
    active = null
    run.abort.abort()
    if (run.recorder?.state === 'recording') {
      try { run.recorder.stop() } catch { /* Устройство уже отключено. */ }
    }
    release(run)
    if (run.player) {
      run.player.pause()
      run.player.removeAttribute('src')
      run.player.load()
    }
    for (const url of run.urls) URL.revokeObjectURL(url)
    run.panel.replaceChildren()
  }
  function current(run) {
    if (!run || run !== active) return false
    if (s.thread === run.thread && (!s.page || s.page === 'chat') && !s.busy && dialog.open && run.panel === $('#capture-panel')) return true
    stop()
    return false
  }
  function begin(source) {
    const draft = $('#capture-question')?.value ?? active?.draft ?? $('#question')?.value ?? ''
    stop()
    active = {
      source, kind: source === 'file' ? null : source, thread: s.thread, draft,
      panel: $('#capture-panel'), abort: new AbortController(), urls: []
    }
    return active
  }
  function show(run, phase, html) {
    run.phase = phase
    run.panel.innerHTML = html
    dialog.scrollTop = 0
    run.panel.querySelector('button:not(:disabled)')?.focus({preventScroll:true})
  }
  function choose(message) {
    show(begin(''), 'choose', choices())
    if (message) notice(message)
  }
  function fail(run, error) {
    if (!current(run)) return
    if (error instanceof CaptureError) return choose(error.message)
    if (['NotAllowedError','SecurityError','AbortError'].includes(error?.name)) {
      return choose('Доступ отменён или запрещён. Проверьте разрешения браузера или выберите готовый файл.')
    }
    choose(run.phase === 'files' ? mediaError : 'Не удалось включить устройство. Проверьте подключение и разрешения браузера.')
  }
  function selectedFrames(run) {
    return run.frames?.filter((_,n) => run.panel.querySelector(`[data-frame-index="${n}"]`)?.checked)
  }
  function sync() {
    const run = active
    if (!current(run) || !['review','sending'].includes(run.phase)) return
    const online = shareAllowed(s,run.kind)
    const consent = $('#capture-consent')
    if (run.online !== online || run.model !== s.status.model) consent.checked = false
    run.online = online
    run.model = s.status.model
    $('#capture-online').hidden = !online
    const frames = selectedFrames(run)
    if (frames) {
      const summary = $('#capture-selection')
      summary.textContent = frames.length ? `К отправке: ${frames.length} из ${run.frames.length}` : 'Для отправки отметьте хотя бы один кадр.'
      consent.disabled = !frames.length
      if (!frames.length) consent.checked = false
    }
    $('[data-act="capture-send"]').disabled = !online || !consent.checked || consent.disabled
  }
  function resetConsent() {
    $('#capture-consent').checked = false
    sync()
  }
  function setPoint(run, point) {
    if (!current(run) || run.phase !== 'review') return
    mark(run, point)
    $('[data-act="capture-clear"]').disabled = !point
    resetConsent()
  }
  function placeMarker(run) {
    const target = $('#capture-target')
    run.canvas = frame(run.original)
    target.append(run.canvas)
    const clamp = n => Math.max(0, Math.min(1, n))
    target.addEventListener('click', event => {
      const rect = run.canvas.getBoundingClientRect()
      const x = event.detail ? (event.clientX - rect.left) / rect.width : 0.5
      const y = event.detail ? (event.clientY - rect.top) / rect.height : 0.5
      if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return
      setPoint(run, {x,y})
    }, {signal: run.abort.signal})
    target.addEventListener('keydown', event => {
      const move = {ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0]}
      if (!Object.hasOwn(move, event.key)) return
      event.preventDefault()
      const [dx,dy] = move[event.key]
      const {x,y} = run.point || {x: 0.5, y: 0.5}
      setPoint(run, {x:clamp(x + dx * 0.02), y:clamp(y + dy * 0.02)})
    }, {signal: run.abort.signal})
  }
  function review(run) {
    if (!current(run)) return
    show(run, 'review', reviewMarkup(run))
    $('#capture-question').value = run.draft
    $('#capture-question').addEventListener('input', resetConsent, {signal: run.abort.signal})
    const preview = blob => {
      const url = URL.createObjectURL(blob)
      run.urls.push(url)
      return url
    }
    if (run.original) placeMarker(run)
    else {
      run.player = $('#capture-play')
      run.player.src = preview(run.blob)
      const images = run.panel.querySelectorAll('.capture-frame img')
      run.frames?.forEach((blob,n) => { images[n].src = preview(blob) })
    }
    sync()
  }
  async function processFile(run, file) {
    show(run, 'files', `<p role="status">Готовлю предпросмотр на устройстве…</p>${button('remove','Отмена')}`)
    try {
      await readFile(run,file)
      review(run)
    } catch (error) { fail(run,error) }
  }

  function finishRecording(run) {
    if (!current(run) || run.phase !== 'recording') return
    show(run,'finishing','<p role="status">Завершаю запись…</p>')
    try {
      run.elapsed = (Date.now() - run.started) / 1000
      run.recorder.stop()
      release(run)
      if (run.phase === 'finishing') run.timer = setTimeout(() => fail(run, new CaptureError('Запись не сохранилась. Попробуйте ещё раз.')), 5000)
    } catch (error) { fail(run,error) }
  }
  function record(run) {
    const recorder = run.recorder = recorderFor(run.stream, run.kind)
    const chunks = []
    let size = 0
    recorder.ondataavailable = ({data}) => {
      if (!current(run) || !data.size) return
      size += data.size
      if (size > megabytes[run.kind] * 1_000_000) return choose('Запись слишком большая. Попробуйте сократить её.')
      chunks.push(data)
    }
    recorder.onerror = () => fail(run, new CaptureError('Запись прервалась. Попробуйте ещё раз.'))
    recorder.onstop = () => {
      if (!current(run)) return
      release(run)
      run.recorder = null
      processFile(run, new Blob(chunks, {type: recorder.mimeType || chunks[0]?.type}))
    }
    run.started = Date.now()
    recorder.start(500)
    run.phase = 'recording'
  }
  function live(run, stream) {
    const {kind} = run
    const isRecord = recording(kind)
    const screen = kind === 'screen'
    const seconds = isRecord ? 45 : 30
    const label = {screen:'Показ окна включён', photo:'Камера включена', voice:'Идёт запись голоса', video:'Идёт запись видео без звука'}[kind]
    run.stream = stream
    if (screen && stream.getVideoTracks()[0]?.getSettings?.().displaySurface === 'monitor') {
      return choose('Для снимка выберите отдельное окно или вкладку. Показ всего экрана отключён.')
    }
    for (const track of stream.getTracks()) {
      track.addEventListener('ended', () => {
        if (current(run) && run.stream) choose('Показ или запись остановлены. Ничего не отправлено.')
      }, {signal: run.abort.signal})
    }
    show(run,'preview',`<div class="capture-live" role="status">${label}<span id="capture-time" aria-hidden="true">${seconds} с</span></div>
      ${kind === 'voice' ? '' : '<video id="capture-live" autoplay muted playsinline disablepictureinpicture aria-label="Предпросмотр"></video>'}
      <div class="row capture-controls">
        ${isRecord ? '' : button('shot',screen ? 'Снять кадр' : 'Сделать фото','primary','disabled')}
        ${button('stop',icon('Square',15) + (isRecord ? 'Остановить запись' : screen ? 'Остановить показ' : 'Выключить камеру'),'danger')}
        ${isRecord ? button('remove','Отмена','plain') : ''}
      </div>
      <p class="muted capture-note">Автоотключение через ${seconds} с. ${isRecord ? 'Проверьте запись перед отправкой.' : 'После снимка показ сразу отключится.'}</p>`)
    if (kind !== 'voice') {
      const video = run.live = $('#capture-live')
      video.muted = true
      if (!isRecord) video.onloadeddata = () => {
        if (current(run) && run.stream) $('[data-act="capture-shot"]').disabled = false
      }
      video.srcObject = stream
      video.play().catch(error => { if (run.stream) fail(run,error) })
    }
    if (isRecord) record(run)
    const end = Date.now() + seconds * 1000
    run.clock = setInterval(() => {
      if (current(run) && run.stream) $('#capture-time').textContent = Math.max(0, Math.ceil((end - Date.now())/1000)) + ' с'
    }, 1000)
    run.timer = setTimeout(() => {
      if (current(run) && run.stream) {
        if (isRecord) finishRecording(run)
        else choose('Прошло 30 секунд. Показ отключён, снимок не сделан.')
      }
    }, seconds * 1000 - (isRecord ? 500 : 0))
  }
  async function start(kind) {
    const run = begin(kind)
    const devices = window.navigator.mediaDevices
    const screen = kind === 'screen'
    if (window.isSecureContext === false) return choose('Чтобы включить устройство, откройте портал через localhost или HTTPS.')
    if (!(screen ? devices?.getDisplayMedia : devices?.getUserMedia) || (recording(kind) && !window.MediaRecorder)) {
      return choose('Браузер не поддерживает эту функцию. Выберите готовый файл.')
    }
    show(run, 'request', `<p role="status">${screen ? 'Выберите окно без личных данных. Снимок появится только после нажатия «Снять кадр».' : 'Разрешите доступ в браузере.'}</p>${button('remove','Отмена')}`)
    try {
      const stream = screen
        ? await devices.getDisplayMedia(displayOptions())
        : await devices.getUserMedia(kind === 'voice' ? {audio:true, video:false} :
          {audio:false, video:{facingMode:{ideal:'environment'}, width:{ideal:1280}, height:{ideal:720}}})
      // Диалог или чат могут смениться, пока браузер спрашивает разрешение.
      if (!current(run)) return stopTracks(stream)
      if (document.hidden || document.hasFocus?.() === false) {
        stopTracks(stream)
        return choose('Показ или запись остановлены. Оставьте вкладку наставника активной.')
      }
      live(run,stream)
    } catch (error) { fail(run,error) }
  }
  function takeShot(run) {
    if (!run.live || run.live.readyState < 2 || !run.stream) return
    try {
      run.original = frame(run.live)
      release(run)
      review(run)
    } catch (error) { fail(run,error) }
  }

  async function send(run, online) {
    const question = $('#capture-question').value.trim() || questions[run.kind]
    const issue = riskReason(question)
    if (issue || question.length > 1024) return notice(issue || 'Сократите вопрос до 1024 символов.')
    const selected = selectedFrames(run)
    const allowed = () => {
      const currentFrames = selectedFrames(run)
      return shareAllowed(s,run.kind) && run.online && run.model === s.status.model &&
        $('#capture-consent').checked && question === ($('#capture-question').value.trim() || questions[run.kind]) &&
        (!selected || (selected.length > 0 && selected.length === currentFrames.length &&
          selected.every((frame,n)=>frame === currentFrames[n])))
    }
    if (online && !allowed()) { sync(); return notice('Проверьте режим и согласие на отправку в OpenAI.') }
    run.phase = 'sending'
    $('.capture-review').disabled = true
    run.player?.pause()
    let url
    try {
      const blob = run.canvas ? await jpeg(run.canvas,run.abort.signal) : run.blob
      const attachment = {kind:run.kind}
      if (online) {
        if (run.kind === 'voice') attachment.audio = await dataURL(blob)
        else attachment.frames = await Promise.all((selected || [blob]).map(dataURL))
      }
      if (!current(run)) return
      if (online && !allowed()) return notice('Режим изменился. Вложение не отправлено.')
      // У чата отдельная ссылка. Закрытие окна во время запроса очищает
      // предпросмотр, но не удаляет уже принятое в чат вложение.
      url = URL.createObjectURL(blob)
      const accepted = await sendCapture({question,attachment,preview:{kind:run.kind,url},online})
      if (accepted) {
        url = null
        if (current(run)) { stop(); dialog.close() }
      }
    } catch (error) {
      if (current(run)) notice(error instanceof CaptureError ? error.message : 'Не удалось добавить вложение. Попробуйте ещё раз.')
    } finally {
      if (url) URL.revokeObjectURL(url)
      if (current(run)) {
        run.phase = 'review'
        $('.capture-review').disabled = false
        resetConsent()
      }
    }
  }

  function action(act,val) {
    if (act === 'capture-open') {
      if (dialog.open || s.busy || document.hidden || !$('#question')) return
      stopVoice()
      modal('Прикрепить', '<div id="capture-panel"></div>')
      return choose()
    }
    const run = active
    if (!current(run) || run.phase === 'sending') return
    if (act === 'capture-remove') return choose()
    if (run.phase === 'choose') {
      if (act === 'capture-file') return $('#capture-file').click()
      if (['capture-photo','capture-video','capture-voice','capture-screen'].includes(act)) return start(act.slice(8))
    }
    if (act === 'capture-stop') {
      if (run.phase === 'recording') return finishRecording(run)
      if (run.phase === 'preview') return choose('Показ отключён. Снимок не сделан.')
    }
    if (run.phase === 'preview' && act === 'capture-shot') return takeShot(run)
    if (run.phase !== 'review') return
    if (act === 'capture-retry') {
      if (run.source === 'file') { choose(); return $('#capture-file').click() }
      return start(run.source)
    }
    if (act === 'capture-clear' && run.canvas) return setPoint(run,null)
    if (act === 'capture-frame') {
      for (const item of run.panel.querySelectorAll('.capture-frame')) {
        item.setAttribute('aria-pressed',String(item.dataset.value === val && item.getAttribute('aria-pressed') !== 'true'))
      }
    }
    if (act === 'capture-send' || act === 'capture-local') return send(run,act === 'capture-send')
  }
  dialog.addEventListener('change', ({target}) => {
    if (!current(active)) return
    if (target.hasAttribute?.('data-frame-index') && active.phase === 'review') return resetConsent()
    if (target === $('#capture-consent')) sync()
    if (target === $('#capture-file') && active.phase === 'choose') {
      const file = target.files[0]
      if (file) processFile(begin('file'), file)
    }
  })
  function interrupt() {
    if (current(active) && (active.stream || active.phase === 'request')) choose('Показ или запись остановлены при смене вкладки. Ничего не отправлено.')
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { active?.player?.pause(); interrupt() }
  })
  window.addEventListener('blur', () => { if (active?.stream) interrupt() })
  window.addEventListener('pagehide', () => { if (active) { stop(); dialog.close() } })
  window.addEventListener('storage', () => { if (active) setTimeout(sync,0) })
  dialog.addEventListener('close', () => { if (!dialog.open) stop() })
  return {action,stop,sync}
}
