import { riskReason } from './privacy.mjs'
import { situationTerms } from './situations.mjs'

// Одна группа основ даёт одну координату, в том числе в новых памятках.
// Здесь нет идентификаторов карточек и правил для отдельных вопросов.
const groups = [
  /^(?:остат[ок]|запас|наличи|остал[ои]|остает)/,
  /^(?:резерв|зарезерв|брон[ьияю]|заброни|отложен|отложил)/,
  /^(?:склад(?:[аеуы]|ам|ами|ах|ов|ом)?$|складск|стеллаж|полк[аеуи]|полок|кладов[ао])/,
  /^(?:свободн|незанят|незарезерв|незабронир)/,
  /^(?:продаж|продат|отгруз|отпустит)/,
  /^(?:поставк|поставок|приемк|поступлен|разгруз|завоз|привоз|привез)/,
  /^(?:накладн|приходн|товаросопровод|ттн$|упд$)/,
  /^(?:недостач|нехват|недовоз|недовлож|недопостав|недолож|недосчит|недокомплект|некомплект|безчасти)/,
  /^(?:лишн|излиш|избыто|сверхнорм)/,
  /^(?:пересорт|перепут|напутал|перемеш|подмен|нетот|нета$|нете$|нету$)/,
  /^(?:пересчет|пересчит|подсчет|подсчит|посчит)/,
  /^(?:штук|поштуч|единиц|шт$|пар[ыау]$)/,
  /^(?:упаков|фасов|пачк|короб|коробок|ящик)/,
  /^(?:количеств|число$|числа$|числу$|численност)/,
  /^(?:товар[аоуые]?$|товар[ао][мвх]|продукци|издели|вещ[ьеия])/,
  /^(?:артикул|номенклатур|sku$)/,
  /^(?:бир[ко]|этикет|ярлы[кч]|наклей|стикер|маркиров)/,
  /^(?:цвет|расцвет|оттен|окрас)/,
  /^(?:фото|изображени|картинк|иллюстрац)/,
  /^(?:каталог|витрин|карточк)/,
  /^(?:свойств|характеристик|параметр|спецификац)/,
  /^(?:выгру[зж]|экспорт|скача|скачив|сгрузи)/,
  /^(?:фильтр|отфильтр|отбор|отобра|отсеива|отсеять)/,
  /^(?:столб[ец]|колонк|колонок)/,
  /^(?:строк|строчк|строчек)/,
  /^(?:скры|спрят|пряч|исчез|пропал|пропад)/,
  /^(?:отчет|сводк|дашборд|сводок)/,
  /^(?:дубл|повторяющ|задво|двоят)/,
  /^(?:разниц|расхожд|отлич|несоответ|несовпа|несош|несход|расходят|разнят|различ|разн[ыао])/,
  /^(?:журнал|реестр|спис[ко]|переч[не])/,
  /^(?:найт|поиск|отыск|разыск|ищу|искать|разыщ)/,
  /^(?:раздел|вкладк|меню|пункт|вкладок)/,
  /^(?:прав[аоуе]$|правам|доступ$|доступ[ауе]$|разрешени|допуск|полномоч|запрещ|заблокир|недоступ|отказано)/,
  /^(?:учет[нк]|аккаунт|логин|профил)/,
  /^(?:авторизац|авторизов|войти|зайти|вход|пускает)/,
  /^(?:ии$|ai$|chatgpt$|чатгпт|гпт$|gpt$|нейросет|нейронк|чатбот)/,
  /^(?:промп?т|prompt$|запрос)/,
  /^(?:выдум|додум|домысл|сочин|(?:на)?фантаз|галлюцин|догадк|приписыва)/,
  /^(?:обезлич|анонимиз|замаза|маскиров|замаскир|заретуш|затер|затира)/,
  /^(?:личн|персональн|конфиденциал|приватн|фио$)/,
  /^(?:переписк|диалог|обращени)/,
  /^(?:скрин|сним[ок])/,
  /^(?:автоматиз|автоматич|автомат[аоу]?$|срабатыва)/,
  /^(?:миним|границ|граничн|порог|лимит|нижн)/,
  /^(?:правил|услови|критери)/,
  /^(?:пополн|дозаказ|дозакаж)/,
  /^(?:начин|начат|начал|приступ|старт|взяться)/,
  /^(?:нович|новеньк|стажер|новобран|дебютант)/,
  /^(?:адаптац|вводн|онбординг|освое[нт]|освоит)/,
  /^(?:план|заплан|расплан|расписани|график)/,
  /^(?:памятк|шпаргалк|методичк|руководств|мануал|чеклист|инструкци)/,
  /^(?:опыт|лайфхак|прием$|прием[ауыо]|хитрост|способ|метод$)/,
  /^(?:переда|подел|делит[еь]|распростран)/,
  /^(?:сотрудник|коллег|напарник|сослужив|работник|исполнител|подчиненн|сменщик)/,
  /^(?:задач|задани|поручени)/,
  /^(?:поручи|делегир|назначи|распредел|поруча)/,
  /^(?:срок|дедлайн)/,
  /^(?:клиент|покупател|потребител|заказчик)/,
  /^(?:заказ[аоуые]?$|заказ[ао][мвх]|заявк|покупк)/,
  /^(?:потребност|пожелани|предпочтени)/,
  /^(?:жалоб|претензи|рекламаци|недовольств|возмущени)/,
  /^(?:баннер|плакат|афиш|креатив|макет|объявлен)/,
  /^(?:акци|промоакци|распродаж|промо$)/,
  /^(?:скид|дисконт|уценк)/,
  /^(?:ошиб|баг|сбой|сбо[яиюе]|неполадк|неисправност|глюк|зависа|зависл|вылета|вылетел|краш)/,
  /^(?:техподдерж|поддержк|разработчик|программист|саппорт|айтишник)/,
  /^(?:цен[аыеу]|ценник|стоимост|расценк|прайс|ценов)/,
  /^(?:поставщик|продавец|продавц|вендор)/,
  /^(?:счет[ауыое]?$|счет[ао][мвх]|инвойс)/,
  /^(?:итог|сумм|результат)/,
  /^(?:отправлен|посыл|груз|бандерол)/,
  /^(?:перевозчик|курьер|экспедитор|транспортник)/,
  /^(?:задерж|опозд|застря|просроч|запазд|отста[ею])/,
  /^(?:трек|отслеж|отслед)/,
]

const skip = new Set(('на по за от до под во из со про об без при для между после перед это или бы ли то же не да '
  + 'как что кто где чем почему зачем когда куда откуда сколько если чтобы нужно надо можно хочу могу '
  + 'его мне вам нас мой моя мои всех все еще уже есть нет только будет был была были будут меня том эту тот '
  + 'какой какая какое какие каком каким какими чего кому кого своими свой пожалуйста помоги помогите '
  + 'подскажи подскажите покажи расскажи объясни дай давай урок мини шаг шагам делать сделать стоит сначала '
  + 'правильно точно теперь тоже снова один одна одно одной одного одним два две три первый второй часть').split(' '))
const general = /^(?:провер|свер[ьяик]|сравн|сопостав|настро|откры|получ|узна[тюлй]|уточн|подготов|укаж|выбер|выбра|нужн|пример|рабоч|работ[аеуы]|данны|сведени|информаци|вопрос|разбор|разобра|обнаруж)/
const application = /^(?:программ[аеыу]|приложени[еяи]|систем[аеыу]|сервис[аеу]?|платформ[аеыу])$/

function stem(word) {
  return word.replace(/^([а-я]{3,}?)(иями|ием|ией|иям|иях|ами|ями|ому|ему|ого|его|ой|ая|ый|ые|ий|ие|ия|ии|ию|ую|юю|ом|ем|ов|ев|ей|ах|ях|ам|ям|а|я|у|ю|ы|и|е|о|ь)$/, '$1')
}

function localConcept(word) {
  const index = groups.findIndex(pattern => pattern.test(word))
  return index < 0 ? null : index
}

function tokens(text) {
  const words = text.normalize('NFKC').toLowerCase().replaceAll('ё','е')
    .replace(/(?<![а-яa-z0-9])1[ -]?[cс](?![а-яa-z0-9])/g,'1с')
    .replace(/эксел[ьяюе](?![а-я])/g,'excel').replace(/чат[ -]бот/g,'чатбот')
    .match(/[а-яa-z0-9]+/g) ?? []
  return situationTerms(words)
}

const action = /(?:ть|йте|ют|ет|ит|али|или|лся|лась|лись|ется|ются|ится|ятся)$/

// Повторное слово разбираем один раз. Словарь живёт только до конца запроса.
function termCounter(concept) {
  const cache = new Map()
  return (counts, text, weight, required) => {
    if (typeof text !== 'string') return
    let afterApplication = false
    for (const word of tokens(text)) {
      const name = afterApplication
      afterApplication = application.test(word)
      if (afterApplication || word.length < 2 || /^\d+$/.test(word) || skip.has(word) || general.test(word)) continue
      let term = cache.get(word)
      if (!term) {
        const group = concept(word)
        term = { key: group ?? stem(word), literal: group == null }
        cache.set(word, term)
      }
      // Не теряем название программы или предмет вопроса при частичном
      // совпадении. Для некоторых глагольных форм допускаем пропуск.
      const key = name ? stem(word) : term.key
      if (required && (name || term.literal && !action.test(word))) required.add(key)
      counts.set(key, (counts.get(key) ?? 0) + weight)
    }
  }
}

// Вызывающая сторона заранее ограничивает записи отделом и правами сотрудника.
// Никакой сериализации объекта целиком, в том числе задания и ключа к нему.
function index(entry, addTerms) {
  const counts = new Map()
  addTerms(counts, entry.title, 4)
  if (Array.isArray(entry.tags)) for (const tag of entry.tags) addTerms(counts, tag, 2)
  const headline = new Set(counts.keys())
  if (Array.isArray(entry.steps)) for (const step of entry.steps) addTerms(counts, step, 1)
  return { entry, counts, headline }
}

function unitVector(counts, frequency, size) {
  const vector = new Map()
  let lengthSquared = 0
  for (const [key, count] of counts) {
    const idf = 1 + Math.log((size + 1) / ((frequency.get(key) ?? 0) + 1))
    const value = Math.log1p(count) * idf
    vector.set(key, value)
    lengthSquared += value * value
  }
  const length = Math.sqrt(lengthSquared)
  for (const [key, value] of vector) vector.set(key, value / length)
  return vector
}

export function createSemanticSearch({ concept = localConcept, minScore = 0.2 } = {}) {
  if (typeof concept !== 'function' || !Number.isFinite(minScore) || minScore < 0 || minScore > 1)
    throw new TypeError('INVALID_SEMANTIC_CONFIG')
  return (question, entries) => {
    if (typeof question !== 'string' || question.length > 1200 || /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\p{Cf}\p{Cs}]/u.test(question) ||
        riskReason(question) || !Array.isArray(entries) || !entries.length) return []
    const addTerms = termCounter(concept)
    const query = new Map()
    const required = new Set()
    addTerms(query, question, 1, required)
    if (query.size < 2) return []

    // Частоты вычисляются заново только по текущему разрешённому набору.
    const corpus = []
    const frequency = new Map()
    for (const entry of entries) {
      if (!entry || entry.status !== undefined && entry.status !== 'published') continue
      const doc = index(entry, addTerms)
      if (!doc.counts.size) continue
      for (const key of doc.counts.keys()) frequency.set(key, (frequency.get(key) ?? 0) + 1)
      corpus.push(doc)
    }

    const target = unitVector(query, frequency, corpus.length)
    const keys = [...query.keys()]
    const subjects = [...required]
    const hits = []
    for (const { entry, counts, headline } of corpus) {
      if (subjects.some(key => !counts.has(key))) continue
      const shared = keys.filter(key => counts.has(key))
      if (shared.length < 2 || shared.length < query.size * 0.6) continue
      if (!shared.some(key => headline.has(key)) && shared.length !== query.size) continue
      const vector = unitVector(counts, frequency, corpus.length)
      const score = Math.min(1, shared.reduce((sum, key) => sum + target.get(key) * vector.get(key), 0))
      if (score >= minScore) hits.push({ entry, score })
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, 3)
  }
}

export const semanticSearch = createSemanticSearch()
