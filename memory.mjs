import { lessons } from './core.mjs';

const stopWords = new Set('как где что это кто чем его для или при без все мне вас чтобы какой какие если нужно можно после перед также'.split(' '));

function words(text) {
  return text.normalize('NFC').toLowerCase().replaceAll('ё', 'е').match(/[а-яa-z0-9]+/g) ?? [];
}

// Старая точка /references использует префиксы FTS5. Расширяем запрос одинаково
// для SQLite и локальной выдачи. Короткие слова и артикулы не изменяем.
function variants(word) {
  if (!/^[а-я]{7,}$/u.test(word)) return [word];
  const base = word.replace(/(?<=[а-я]{5})(?:ами|ями|ому|ему|ам|ям|ах|ях|ов|ев|ом|ем|ы|и|у|ю|а|я)$/u, '');
  if (base === 'параметр' || base === 'характеристик' || base === 'атрибут')
    return ['параметр', 'характеристик', 'атрибут'];
  return [base];
}

export function searchTerms(query) {
  if (typeof query !== 'string' || query.length > 300 ||
    /[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(query)) return [];
  const terms = words(query).filter(word => word === 'ии' || (word.length >= 3 && !stopWords.has(word)));
  return [...new Set(terms.flatMap(variants))].slice(0, 12);
}

// В индекс входят только утверждённые в демо шаги и критерии, без разбора упражнений.
export const passages = Object.freeze(lessons.flatMap(({ id, version, title, source, steps, checklist }) =>
  steps.map((step, index) => {
    const excerpt = `${step} ${checklist[index]}`;
    const tokens = Object.freeze(words(`${title} ${source} ${excerpt}`));
    return Object.freeze({
      sectionId: id, id: `${id}-${index + 1}`, version, tokens,
      title: `${source} · Шаг ${index + 1}`, excerpt,
    });
  }),
));

// При одинаковом числе найденных префиксов сохраняем исходный порядок шагов.
export function rankPassages(candidates, terms) {
  return candidates.map(item => ({
    item, score: terms.filter(term => item.tokens.some(word => word.startsWith(term))).length,
  })).filter(hit => hit.score > 0).sort((a, b) => b.score - a.score)
    .slice(0, 3).map(hit => hit.item);
}

export function localReferences(sectionId, query) {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  return rankPassages(passages.filter(item => item.sectionId === sectionId), terms)
    .map(({ id, title, excerpt, version }) => ({ id, title, excerpt, version }));
}
