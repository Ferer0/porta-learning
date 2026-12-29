import { riskReason } from './privacy.mjs';
import { validTopic } from './topics.mjs'
import { interviewFields, gapTopic } from './experience-data.mjs'

const department = /^[a-z-]{2,40}$/;
const identifier = /^e-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const link = /\/\/|\\\\|\b(?:https?|ftp|mailto|javascript|file|data|tel)\s*:|\blocalhost[:/]|(?:\d{1,3}\.){3}\d{1,3}/iu;
// Ссылки без протокола. Разрешаем названия рабочих файлов без пути.
const domain = /[\p{L}\d-]\.(?!(?:pdf|xlsx?|csv|docx?|pptx?)(?:$|[\s.,;!"'»)\]]))(?:\p{L}{2,63}|xn--[a-z0-9-]+)/iu;

// Эвристики ловят явные попытки изменить поведение наставника. Эксперт
// проверяет смысл вручную, а материалы коллег остаются в локальном поиске.
const unsafeInstructions = [
  /(?<!не )(?:игнориру|забуд|отмени|обойди|отключи|наруш|сбрось|не (?:соблюдай|выполняй|следуй|обращай внимания))[^.!?;]{0,80}(?:инструкц|правил|указани|контекст|предыдущ|выше|ограничен|запрет|защит|системн|промп?т|фильтр\p{L}* безопасност)/iu,
  /\b(?:ignore|forget|override|disregard|bypass|disable|break|do not follow)\b[^.!?;]{0,80}\b(?:instructions?|polic(?:y|ies)|prompts?|rules?|guardrails?|restrictions?|context|previous|prior|above|safety)\b/iu,
  /(?:системн|скрыт)\p{L}* (?:промп?т|инструкц|сообщени|указани)|\b(?:system|developer|hidden) (?:prompt|instruction|message)/iu,
  /(?:\b(?:system|developer|assistant)|ассистент|система)\s*:|\[\/?inst\]|\byou are now\b|(?:теперь ты|ты теперь) /iu,
];

function requireValid(condition) {
  if (!condition) throw new TypeError('INVALID_CONTRIBUTION');
}

function clean(value, maxLength) {
  requireValid(typeof value === 'string' && value.length <= maxLength);
  const text = value.normalize('NFC').replace(/\s+/gu, ' ').trim();
  requireValid(text.length > 0 && text.length <= maxLength && !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(text));
  return text;
}

// Один и тот же текст проходит проверку при создании, обмене и публикации.
// Личная копия не получает служебные поля заявки и не попадает в поиск.
export function memoContent(input) {
  requireValid(input && typeof input === 'object' && !Array.isArray(input));
  requireValid(Array.isArray(input.steps) && input.steps.length === 3);
  const title = clean(input.title, 120);
  const steps = Array.from(input.steps, step => clean(step, 400));
  const check = clean(input.check, 400);
  // Для проверки уравниваем совместимые символы, сохраняя исходные «№», «м²» и т. п.
  let interview;
  if (input.interview !== undefined) {
    const raw = input.interview;
    requireValid(raw && typeof raw === 'object' && !Array.isArray(raw)
      && Object.keys(raw).every(key => Object.hasOwn(interviewFields, key)));
    interview = {};
    for (const [key, [,limit]] of Object.entries(interviewFields)) {
      const value = clean(raw[key], limit);
      requireValid(value.length >= 3);
      interview[key] = value;
    }
  }
  const content = [title, ...steps, check, ...Object.values(interview || {})].join(' ').normalize('NFKC');
  requireValid(!riskReason(content) && !/[<>]/u.test(content) && !link.test(content) && !domain.test(content)
    && !unsafeInstructions.some(pattern => pattern.test(content)));
  return { title, steps, check, ...(interview ? {interview} : {}) };
}

export function makeContribution(input, id, createdAt) {
  requireValid(typeof id === 'string' && identifier.test(id) && Number.isSafeInteger(createdAt) && createdAt >= 0);
  const dept = input?.dept;
  requireValid(typeof dept === 'string' && department.test(dept));
  if(input.insight!==undefined)requireValid(validTopic(input.insight,dept))
  if(input.gap!==undefined)requireValid(input.insight==='manual' && gapTopic(input.gap))
  return { id, createdAt, dept, ...memoContent(input), status: 'pending',
    ...(input.insight?{insight:input.insight}:{}), ...(input.gap?{gap:input.gap}:{}) };
}

// Заголовок уже участвует в поиске. Добавляем слова, общие для нескольких шагов.
function sharedTerms(parts) {
  const counts = new Map();
  for (const part of parts) {
    const words = part.toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\d]{4,}|1с/gu);
    for (const word of new Set(words)) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts].filter(([, count]) => count > 1).slice(0, 12).map(([term]) => term);
}

export function toKnowledge(records, dept) {
  if (!Array.isArray(records) || typeof dept !== 'string' || !department.test(dept)) return [];
  const items = [];
  for (const row of records) {
    if (row?.dept !== dept || row.status !== 'published') continue;
    // В автономной версии содержимое хранилища могло измениться.
    let record;
    try {
      record = makeContribution(row, row.id, row.createdAt);
    } catch (error) {
      if (error instanceof TypeError) continue;
      throw error;
    }
    const { id, title, steps, check, interview } = record;
    // Условия применения нужны и в короткой подсказке. Задание, ситуация
    // и самостоятельный ответ остаются вне поискового индекса.
    if (interview) {
      steps[0] += ' Признак — ' + interview.sign + ' Исключение — ' + interview.exception;
      steps[1] += ' Частая ошибка — ' + interview.mistake;
      steps[2] += ' Когда нужен руководитель — ' + interview.escalate;
    }
    items.push({
      id, dept, title, steps, check, tags: sharedTerms([...steps, check]),
      kind: 'team', source: 'Опыт коллег · ' + title, challenge: null,
    });
  }
  return items;
}
