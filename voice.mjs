import { icon } from './icons.mjs'
import { riskReason } from './privacy.mjs'

const engine = () => globalThis.window?.SpeechRecognition ?? globalThis.window?.webkitSpeechRecognition
const canRead = () => !!globalThis.window?.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'
const call = /^[\s«“"…]*(?:(?:эй|привет|слушай|окей)[\s,!.?—-]+)?(?:х[еэ]пп?и|happy)(?:$|[\s,.!?…:;—–»”"]+|-\s+)/iu
const timeout = 30_000
const micLabel = wake => wake ? 'Ждать обращения «Хэппи»' : 'Задать вопрос голосом'
const readLabel = 'Озвучить ответ'
const denied = 'Нет доступа к микрофону. Проверьте разрешение для этой страницы в браузере.'
const failed = 'Не удалось распознать речь. Повторите попытку или введите вопрос с клавиатуры.'
const errors = {
  'not-allowed': denied,
  'service-not-allowed': 'Браузер запрещает распознавание речи. Проверьте настройки доступа.',
  'audio-capture': 'Микрофон недоступен. Проверьте подключение и доступ к нему.',
  'language-not-supported': 'Распознавание русской речи недоступно в этом браузере.',
  'no-speech': 'Не слышно речи. Нажмите микрофон и повторите вопрос.',
  network: 'Браузер не смог подключиться к службе распознавания речи.',
  aborted: 'Голосовой ввод прерван.'
}

function unavailable() {
  if (globalThis.window?.isSecureContext === false) return 'Для микрофона откройте портал через localhost или HTTPS.'
  if (typeof engine() !== 'function') return 'В этом браузере нет голосового ввода. Введите вопрос с клавиатуры или включите диктовку на устройстве.'
  return ''
}

export function voiceButton(s) {
  const label = micLabel(s.voiceWake)
  return `<button id="voice-mic" class="voice-mic" type="button" data-act="voice-toggle" title="${label}" aria-label="${label}" aria-pressed="false" aria-describedby="voice-status" ${s.busy ? 'disabled' : ''}>
    ${icon('Mic',20)}${icon('Square',16)}</button><span id="voice-status" role="status" aria-live="polite" aria-atomic="true"></span>`
}

export function voiceReadButton(n) {
  if (!canRead() || !Number.isSafeInteger(n) || n < 0) return ''
  return `<button type="button" class="tool voice-read" data-act="voice-read" data-value="${n}" title="${readLabel}" aria-label="${readLabel}" aria-pressed="false">
    ${icon('AudioLines',18)}${icon('Square',14)}</button>`
}

function options(s) {
  return `<label class="pref-row voice-choice"><span><b>Ждать обращения «Хэппи»</b>
    <small>Скажите «Хэппи, как найти документ?». Если выключено, сразу задайте вопрос. Выбор действует до перезагрузки страницы.</small></span>
    <input id="voice-wake" aria-label="Ждать обращения «Хэппи»" type="checkbox" ${s.voiceWake ? 'checked' : ''}></label>
    <p class="muted pref-hint">Даже в локальном режиме браузер может отправлять звук в облачный сервис, включая речь до слова «Хэппи». Не произносите имена, контакты и пароли. Чат не сохраняет аудио.</p>`
}

export function voiceSettings(s) {
  const issue = unavailable()
  return `<h3>Голос</h3>${issue ? `<p class="muted">${issue}</p>` : `
    <p>Нажмите микрофон в чате. Он включится максимум на 30 секунд. Повторное нажатие остановит ввод. Проверьте текст перед отправкой.</p>${options(s)}`}
    ${canRead() ? '<p class="muted">Для озвучки ответов нужен русский голос, установленный на устройстве.</p>' : ''}`
}

function setButton(button, pressed, label) {
  if (!button) return
  button.title = label
  button.setAttribute('aria-label', label)
  button.setAttribute('aria-pressed', String(pressed))
}

function abortMic(mic) {
  try { mic.abort() }
  catch { try { mic.stop() } catch { /* Сеанс уже завершён браузером. */ } }
}

function appendQuestion(input, text, online) {
  const space = input.value && !/\s$/u.test(input.value) ? ' ' : ''
  const next = input.value + space + text
  if (next.length > (input.maxLength > 0 ? input.maxLength : 1024)) return 'Вопрос слишком длинный. Текст не добавлен, попробуйте сказать короче.'
  const risk = riskReason(next)
  if (risk) return risk + ' Текст не добавлен.'
  input.value = next
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.focus()
  return online ? 'Проверьте вопрос перед отправкой. Ответы OpenAI платные.' : 'Проверьте вопрос и нажмите «Отправить».'
}

export function installVoice({s, modal, notice}) {
  const $ = selector => document.querySelector(selector)
  const paid = () => s.status.online && !s.thread.branch
  let active = null, explained = false

  function ready() {
    return s.page === 'chat' && !s.busy && !document.hidden && !$('#dialog')?.open && !!$('#question')
  }
  // Запоздалые события старого сеанса не должны попасть в другой чат.
  function current(run) {
    if (run !== active) return false
    if (ready() && run.thread === s.thread && run.input === $('#question')) return true
    stop()
    return false
  }
  function sync() {
    if (active && !current(active)) return
    const listening = !!active?.mic
    setButton($('#voice-mic'), listening, listening ? 'Остановить голосовой ввод' : micLabel(s.voiceWake))
    const status = $('#voice-status')
    if (status) status.textContent = active?.hint || ''
    for (const button of document.querySelectorAll('.voice-read')) {
      const speaking = active?.reading === button.dataset.value
      setButton(button, speaking, speaking ? 'Остановить озвучку' : readLabel)
    }
  }
  function finish(run, message, cancel = false) {
    if (!run || run !== active) return
    active = null
    clearTimeout(run.timer)
    if (cancel && run.mic) abortMic(run.mic)
    if (cancel && run.reading !== undefined) window.speechSynthesis.cancel()
    sync()
    if (message) notice(message)
  }
  function stop() { finish(active, '', true) }
  function listen() {
    if (!ready()) return
    const Recognition = engine()
    const run = {thread: s.thread, input: $('#question'), waiting: !!s.voiceWake, hint: 'Включаю микрофон…'}
    try {
      const mic = new Recognition()
      active = run
      run.mic = mic
      mic.lang = 'ru-RU'
      mic.continuous = run.waiting
      mic.interimResults = false
      mic.onstart = () => {
        // Разрешение браузера может прийти уже после отмены ожидания.
        if (run !== active) return abortMic(mic)
        if (!current(run)) return
        run.started = true
        explained = true
        run.hint = run.waiting ? 'Слушаю. Начните с «Хэппи»' : 'Слушаю ваш вопрос'
        sync()
      }
      mic.onresult = ({results, resultIndex = 0}) => {
        if (!current(run)) return
        const parts = []
        for (let i = resultIndex; i < results.length; i++) {
          if (!results[i].isFinal) continue
          let text = results[i][0]?.transcript?.trim()
          if (!text) continue
          if (run.waiting) {
            const name = call.exec(text)
            if (!name) continue
            run.waiting = false
            run.hint = 'Слушаю ваш вопрос'
            sync()
            text = text.slice(name[0].length).trim()
          }
          if (text) parts.push(text)
        }
        if (!parts.length) return
        stop()
        notice(appendQuestion(run.input, parts.join(' '), paid()))
      }
      mic.onerror = ({error}) => {
        if (!current(run)) return
        if (error === 'not-allowed' || error === 'service-not-allowed') explained = false
        finish(run, Object.hasOwn(errors, error) ? errors[error] : failed, true)
      }
      mic.onend = () => finish(run, run.waiting ? 'Не удалось распознать «Хэппи». Нажмите микрофон и повторите.' : failed)
      run.timer = setTimeout(() => finish(run, 'Прошло 30 секунд. Микрофон выключен.', true), timeout)
      sync()
      mic.start()
    } catch (error) {
      explained = false
      stop()
      notice(['NotAllowedError','SecurityError'].includes(error.name) ? denied : failed)
    }
  }
  function read(value) {
    const same = active?.reading === value
    stop()
    if (same || !ready() || !canRead() || !/^\d+$/.test(value)) return
    const reply = s.thread.messages[value]
    if (reply?.role !== 'assistant' || !reply.text) return
    const failure = 'Озвучка недоступна. Проверьте настройки речи на устройстве.'
    try {
      const synth = window.speechSynthesis
      const voice = synth.getVoices().find(v => v.localService === true && /^ru(?:[-_]|$)/i.test(v.lang))
      if (!voice) return notice('Русский голос устройства недоступен. Проверьте языковые пакеты.')
      const phrase = new window.SpeechSynthesisUtterance(reply.text)
      phrase.voice = voice
      phrase.lang = voice.lang
      const run = {thread: s.thread, input: $('#question'), reading: value}
      active = run
      phrase.onend = () => finish(run)
      phrase.onerror = () => finish(run, failure)
      sync()
      synth.speak(phrase)
    } catch {
      stop()
      notice(failure)
    }
  }
  function action(act, val) {
    if (act === 'voice-read') read(String(val))
    else if (act === 'voice-toggle') {
      if (active?.mic) { stop(); notice('Микрофон выключен.'); return true }
      stop()
      if (!ready()) return true
      const issue = unavailable()
      if (issue) modal('Голосовой ввод недоступен', `<p>${issue}</p><button type="button" class="button" data-act="voice-cancel">Вернуться к тексту</button>`)
      else if (explained) listen()
      else modal('Задать вопрос голосом', `<p>Микрофон включится максимум на 30 секунд. Чтобы остановить ввод раньше, нажмите на него ещё раз или смените вкладку.</p>
        ${options(s)}<p>Текст появится в поле вопроса. Вы сами решаете, когда его отправить.${paid() ? ' Ответы OpenAI платные.' : ''}</p>
        <div class="row"><button id="voice-start" type="button" class="primary" data-act="voice-start">Включить микрофон</button>
        <button type="button" class="button" data-act="voice-cancel">Отмена</button></div>`)
    } else if (act === 'voice-start' || act === 'voice-cancel') {
      const dialog = $('#dialog')
      if (dialog?.open && (act === 'voice-cancel' || $('#voice-start'))) {
        dialog.close()
        if (act === 'voice-start') listen()
      }
    } else return false
    return true
  }
  function change(field) {
    if (field.id !== 'voice-wake') return false
    s.voiceWake = field.checked
    sync()
    return true
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop() })
  document.addEventListener('keydown', e => { if (e.key === 'Escape') stop() })
  // Окно разрешения браузера тоже может временно забрать фокус до начала диктовки.
  window.addEventListener('blur', () => { if (active?.started || active?.reading !== undefined) stop() })
  window.addEventListener('pagehide', stop)
  return { action, change, stop, sync }
}
