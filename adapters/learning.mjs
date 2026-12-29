import { createHash } from '../runtime.mjs';

const KEY = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const isKey = value => typeof value === 'string' && KEY.test(value);
const isVersion = value => Number.isSafeInteger(value) && value > 0;
const isText = (value, max) => typeof value === 'string' && value.length <= max
  && value.trim().length > 0 && !/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value);
const validUntil = (date, now) => Number.isSafeInteger(date) && date > now;
const inPast = (date, now) => Number.isSafeInteger(date) && date > 0 && date <= now;
const maxCandidates = 16;
const eventType = 'learning.exercise.completed.v1';

function requireAccess(ok) {
  if (!ok) throw new Error('ACCESS_DENIED');
}

function bounded(rows) {
  if (!Array.isArray(rows) || rows.length > maxCandidates) throw new Error('INVALID_BATCH');
  return rows;
}

// Один экземпляр на запрос. resolveSession связан с проверенной сессией на сервере.
export function createLearningPorts({
  resolveSession, searchMemory, loadSources, readAttempt, enqueueOnce, timeoutMs = 1500,
}) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30_000) {
    throw new RangeError('INVALID_TIMEOUT');
  }

  async function run(externalSignal, work) {
    const timer = new AbortController();
    const signal = externalSignal ? AbortSignal.any([externalSignal, timer.signal]) : timer.signal;
    signal.throwIfAborted();
    const handle = setTimeout(() => timer.abort(new DOMException('TIMEOUT', 'TimeoutError')), timeoutMs);
    let onAbort;
    const cancelled = new Promise((_, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
    });
    async function call(adapter, args) {
      signal.throwIfAborted();
      const request = Promise.resolve().then(() => {
        signal.throwIfAborted();
        return adapter({ ...args, signal });
      });
      const result = await Promise.race([request, cancelled]);
      signal.throwIfAborted();
      return result;
    }
    try {
      const actor = await call(resolveSession);
      const { tenantId, userId, sectionIds, expiresAt } = actor ?? {};
      requireAccess(actor?.active === true && isKey(tenantId) && isKey(userId)
        && Array.isArray(sectionIds) && sectionIds.length <= 512 && sectionIds.every(isKey)
        && validUntil(expiresAt, Date.now()));
      const allowed = new Set(sectionIds);
      const checkSection = sectionId => requireAccess(isKey(sectionId) && allowed.has(sectionId)
        && validUntil(expiresAt, Date.now()));
      return await work({ call, tenantId, userId, checkSection });
    } finally {
      clearTimeout(handle);
      signal.removeEventListener('abort', onAbort);
    }
  }

  async function references({ sectionId, query }, { signal } = {}) {
    if (!isKey(sectionId) || !isText(query, 300)) throw new TypeError('INVALID_QUERY');
    return run(signal, async ({ call, tenantId, userId, checkSection }) => {
      checkSection(sectionId);
      const scope = { tenantId, userId, sectionId };
      const sameScope = row => row?.tenantId === tenantId && row.sectionId === sectionId;
      const hits = bounded(await call(searchMemory, { ...scope, query: query.trim(), limit: maxCandidates }));
      // Память определяет только порядок кандидатов. Текст и права берём из каталога.
      const refs = new Map();
      for (const hit of hits) {
        if (sameScope(hit) && isKey(hit.id) && isVersion(hit.version)) {
          refs.set(`${hit.id}:${hit.version}`, { id: hit.id, version: hit.version });
        }
      }
      if (!refs.size) return [];
      checkSection(sectionId);
      const rows = bounded(await call(loadSources, { ...scope, refs: [...refs.values()] }));
      checkSection(sectionId);
      const now = Date.now();
      const sources = new Map();
      for (const row of rows) {
        if (!sameScope(row) || !isKey(row.id) || !isVersion(row.version)) continue;
        const key = `${row.id}:${row.version}`;
        if (!refs.has(key)) continue;
        if (sources.has(key)) throw new Error('AMBIGUOUS_SOURCE');
        const permitted = row.readerId === userId && row.canRead === true
          && row.status === 'published' && inPast(row.publishedAt, now)
          && validUntil(row.validUntil, now) && isText(row.excerpt, 320);
        sources.set(key, permitted ? {
          href: `/sources/${sectionId}/${row.id}/versions/${row.version}`,
          excerpt: row.excerpt.trim(),
        } : null);
      }
      return [...refs.keys()].map(key => sources.get(key)).filter(Boolean).slice(0, 3);
    });
  }

  async function queueCompletion({ attemptId }, { signal } = {}) {
    if (!isKey(attemptId)) throw new TypeError('INVALID_ATTEMPT');
    return run(signal, async ({ call, tenantId, userId, checkSection }) => {
      const attempt = await call(readAttempt, { tenantId, userId, attemptId });
      requireAccess(attempt?.tenantId === tenantId && attempt.userId === userId
        && attempt.id === attemptId && attempt.verified === true && attempt.passed === true
        && attempt.independent === true && inPast(attempt.completedAt, Date.now())
        && isKey(attempt.lessonId) && isVersion(attempt.lessonVersion));
      const { sectionId, lessonId, lessonVersion } = attempt;
      checkSection(sectionId);
      // Каждая подтверждённая попытка имеет неизменяемый случайный ID внутри компании.
      const eventId = createHash('sha256').update(`${eventType}:${tenantId}:${attemptId}`).digest('hex');
      const event = { type: eventType, eventId, sectionId, lessonId, lessonVersion };
      const status = await call(enqueueOnce, { tenantId, event });
      if (status !== 'queued' && status !== 'duplicate') throw new Error('UNKNOWN_QUEUE_STATE');
      return { eventId, status };
    });
  }

  return Object.freeze({ references, queueCompletion });
}
