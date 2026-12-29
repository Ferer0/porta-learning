import { createHash, timingSafeEqual } from '../runtime.mjs';
import { departments } from '../knowledge.mjs';
import { isDelegation, riskReason } from '../privacy.mjs';
import { screenGuidance, screenPlan } from '../screen-help.mjs';

const apps = new Set(['1c', 'erp', 'web']);
const fields = new Set(['question', 'app', 'context']);
const isToken = value => typeof value === 'string' && /^[A-Za-z0-9._~+/-]{32,256}={0,2}$/.test(value);
const digest = value => createHash('sha256').update(value).digest();
const isText = (value, limit) => typeof value === 'string' && value.length <= limit
  && value.isWellFormed() && !/[<>\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value);
const failure = (status, error) => ({ status, body: { error } });
const safeText = (text, key) => isText(text, 400) && text.trim() && !text.includes(key) && !riskReason(text);

function validRequest(body) {
  return body !== null && typeof body === 'object' && !Array.isArray(body)
    && Object.keys(body).every(key => fields.has(key))
    && Object.hasOwn(body, 'app') && apps.has(body.app)
    && Object.hasOwn(body, 'question') && isText(body.question, 500) && !!body.question.trim()
    && (!Object.hasOwn(body, 'context') || isText(body.context, 200));
}

function hintFrom(row, department, key) {
  if (!row || (row.dept !== department && row.dept !== 'all')) return null;
  if (Object.hasOwn(row, 'status') && row.status !== 'published') return null;
  const { id, title, source, steps } = row;
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id)) return null;
  if (!Array.isArray(steps) || steps.length < 2) return null;
  const first = steps[0];
  if (![id, title, source, first].every(text => safeText(text, key))) return null;

  // Наружу передаём только первый шаг и подпись источника. Ссылки и остальные поля остаются на сервере.
  return {
    hint: first.trim() + ' Что удалось проверить на этом шаге?',
    source: { id, title: title.trim(), source: source.trim() },
  };
}

// Один экземпляр обслуживает одно подразделение. Приложение не определяет права.
export function createBridge({
  token = undefined, department = undefined, retrieve,
  screenVersion = undefined,
  configuration = undefined || 'unf',
} = {}) {
  const enabled = isToken(token) && typeof retrieve === 'function'
    && department !== 'all' && departments.some(item => item.id === department);
  const expected = enabled ? digest(token) : null;

  function authorize(authorization) {
    if (!enabled) return failure(404, 'BRIDGE_DISABLED');
    const key = typeof authorization === 'string' && /^Bearer /i.test(authorization)
      ? authorization.slice(7) : '';
    if (!isToken(key) || !timingSafeEqual(expected, digest(key))) return failure(401, 'UNAUTHORIZED');
    return null;
  }

  async function handle({ authorization, body } = {}) {
    const denied = authorize(authorization);
    if (denied) return denied;
    if (!validRequest(body)) return failure(400, 'INVALID_REQUEST');

    const key = authorization.slice(7);
    const question = body.question.trim();
    const context = Object.hasOwn(body, 'context') ? body.context.trim() : '';
    const query = context ? question + ' ' + context : question;
    if (query.includes(key) || riskReason(question) || (context && (riskReason(context) || riskReason(query)))) {
      return failure(422, 'SENSITIVE_DATA');
    }

    try {
      const rows = await retrieve(query, department);
      if (!Array.isArray(rows)) return failure(503, 'KNOWLEDGE_UNAVAILABLE');
      const notice = isDelegation(question) ? 'Я могу только подсказать шаги. ' : '';
      for (const row of rows) {
        const answer = hintFrom(row, department, key);
        if (answer) return { status: 200, body: { hint: notice + answer.hint, source: answer.source } };
      }
      return {
        status: 200,
        body: { hint: notice + 'Не нашёл подходящей инструкции. Какую задачу вы решаете и на каком шаге остановились?', source: null },
      };
    } catch {
      return failure(503, 'KNOWLEDGE_UNAVAILABLE');
    }
  }

  async function screen({ authorization, body } = {}) {
    const denied = authorize(authorization);
    if (denied) return denied;
    if (body?.confirmed !== true) return failure(403, 'SCREEN_CONFIRMATION_REQUIRED');
    if(body.configuration!==configuration)return failure(400,'INVALID_SCREEN');
    const plan = screenPlan(body);
    if (!plan) return failure(400, 'INVALID_SCREEN');
    const key = authorization.slice(7);
    try {
      const rows = await retrieve(plan.query, department);
      if (!Array.isArray(rows)) return failure(503, 'KNOWLEDGE_UNAVAILABLE');
      const source = rows.find(row => row?.id === plan.topic && hintFrom(row, department, key)
        && safeText(row.steps[plan.step], key) && safeText(row.check, key));
      return { status: 200, body: screenGuidance(plan, source, screenVersion) };
    } catch {
      return failure(503, 'KNOWLEDGE_UNAVAILABLE');
    }
  }

  return Object.freeze({ enabled, authorize, handle, screen });
}
