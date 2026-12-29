import { DatabaseSync } from '../runtime.mjs';
import { passages, rankPassages, searchTerms } from '../memory.mjs';
import { createLearningPorts } from './learning.mjs';

const tenantId = 'demo';
const userId = 'demo-reader';
const sectionIds = [...new Set(passages.map(row => row.sectionId))];
const pathFor = (section, id, version) => `/sources/${section}/${id}/versions/${version}`;

export function createDemoMemory() {
  const catalog = new Map(passages.map(row => [pathFor(row.sectionId, row.id, row.version), row]));
  const publishedAt = Date.now();
  const db={isOpen:true, close(){this.isOpen=false}}
  // В единственном демонстрационном пространстве все учебные фрагменты общедоступны.
  const service = createLearningPorts({
    resolveSession: () => ({ active: true, tenantId, userId, sectionIds, expiresAt: Date.now() + 60_000 }),
    searchMemory({ sectionId, query, limit }) {
      const terms = searchTerms(query);
      if (!terms.length) return [];
      // FTS5 разбирает собственный язык даже в параметре SQL. Передаём только слова.
      const candidates = passages.filter(p => p.sectionId===sectionId && terms.some(t=>p.tokens.some(k=>k.startsWith(t)))).slice(0,limit)
      return rankPassages(candidates, terms).map(({ id, version }) => ({ tenantId, sectionId, id, version }));
    },
    loadSources({ sectionId, refs, tenantId: company, userId: readerId }) {
      if (company !== tenantId || readerId !== userId || !sectionIds.includes(sectionId)) return [];
      return refs.map(({ id, version }) => catalog.get(pathFor(sectionId, id, version)))
        .filter(Boolean).map(({ id, version, excerpt }) => ({
          tenantId, sectionId, id, version, excerpt, readerId, canRead: true,
          status: 'published', publishedAt, validUntil: Date.now() + 60_000,
        }));
    },
  });

  return {
    async references(sectionId, query) {
      if (!db.isOpen) throw new Error('MEMORY_CLOSED');
      if (!sectionIds.includes(sectionId) || !searchTerms(query).length) return [];
      const rows = await service.references({ sectionId, query });
      return rows.map(({ href, excerpt }) => {
        const { id, title, version } = catalog.get(href);
        return { id, title, excerpt, version };
      });
    },
    close() {
      if (db.isOpen) db.close();
    },
  };
}
