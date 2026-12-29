import { icon } from './icons.mjs'
import { artwork } from './config.mjs'

export const escapeText = text => String(text).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c])

export function art(lesson) {
  const [name, theme] = artwork[lesson.id] ?? ['product', 'peach']
  return { src: './art/' + name + '.svg', theme }
}

export function bookmark(lesson, state) {
  const saved = state.saved.includes(lesson.id)
  const label = (saved ? 'Убрать из закладок' : 'В закладки') + ' · ' + lesson.title
  return `<button class="mark icon-button" data-act="sc-bookmark" data-value="${lesson.id}" aria-pressed="${saved}" title="${escapeText(label)}" aria-label="${escapeText(label)}">${icon('Bookmark',19)}</button>`
}

export function action(id, text, glyph, style = 'primary', extra = '') {
  return `<button type="button" class="btn ${style}" data-act="sc-${id}" ${extra}>${glyph ? icon(glyph,18) : ''}${escapeText(text)}</button>`
}

export function meta(lesson) {
  return `<span class="time">${icon('Clock3',16)}${lesson.minutes} мин</span>`
}

export function empty(iconName, title, caption) {
  return `<div class="empty">${icon(iconName,32)}<h2>${title}</h2><p>${caption}</p><a class="btn secondary" href="#school/catalog">Открыть каталог</a></div>`
}
