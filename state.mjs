import { lessons, grade } from './core.mjs'
import { profile } from './config.mjs'

export const storageKey = 'legacy:v1:' + profile.namespace
export const getLesson = id => lessons.find(lesson => lesson.id === id)
const clipped = (value, limit) => typeof value === 'string' ? value.slice(0, limit) : ''
export function emptyAttempt(lesson) {
  return { version: lesson.version, answers: lesson.exercise.questions.map(() => null), page: 0, completed: false, started: false, reviewed: false }
}

// Parse known fields only. An updated lesson always starts a fresh attempt.
export function readProgress(json) {
  let obj
  try { obj = JSON.parse(json) } catch { obj = null }
  const progress = {}
  for (const lesson of lessons) {
    const row = emptyAttempt(lesson)
    progress[lesson.id] = row
    const saved = obj?.progress?.[lesson.id]
    if (saved?.version !== row.version || saved.started !== true) continue
    row.started = true
    row.answers = lesson.exercise.questions.map(({ options }, index) => {
      const n = saved.answers?.[index]
      return Number.isInteger(n) && n >= 0 && n < options.length ? n : null
    })
    row.reviewed = saved.reviewed === true && row.answers.every(n => n !== null)
    const passed = row.reviewed && grade(lesson, row.answers).passed
    row.completed = passed && saved.completed === true
    row.page = Number.isInteger(saved.page) && saved.page >= 0 ? Math.min(saved.page, passed ? 3 : 2) : 0
  }
  const ids = lessons.map(x => x.id)
  const saved = Array.isArray(obj?.saved) ? ids.filter(id => obj.saved.includes(id)) : []
  const recent = ids.includes(obj?.recent) ? obj.recent : ids[0]
  const draft = { title: clipped(obj?.draft?.title, 90), steps: clipped(obj?.draft?.steps, 1800), check: clipped(obj?.draft?.check, 500) }
  return { progress, saved, recent, draft }
}

export function recommended(state) {
  const active = getLesson(state.recent)
  if (active && state.progress[active.id].started && !state.progress[active.id].completed) return active
  return lessons.find(x => state.progress[x.id].started && !state.progress[x.id].completed)
    ?? lessons.find(x => !state.progress[x.id].completed) ?? lessons[0]
}

export function findLessons(query) {
  const norm = s => s.toLocaleLowerCase('ru').replaceAll('ё', 'е')
  const terms = norm(query).trim().split(/\s+/)
  return lessons.filter(x => {
    const target = norm([x.title, x.topic, x.goal, ...x.steps, x.example.input, x.exercise.brief].join(' '))
    return terms.every(t => target.includes(t))
  })
}
