import { lookupKnowledge } from './knowledge.mjs'
import { riskReason } from './privacy.mjs'

// Сохраняется отредактированная памятка, без истории интервью и ответов ученика.
export const interviewFields = {
  mistake: ['Частая ошибка новичка', 130],
  unusual: ['Нестандартная ситуация', 135],
  sign: ['Какой признак вы заметили?', 100],
  exception: ['Когда приём не работает?', 150],
  escalate: ['В какой момент обратиться к старшему?', 150],
  practice: ['Задание для коллеги', 185]
}

export function practiceFor(unusual) {
  return unusual.trim() + ' Как поступите и что проверите?'
}

export function shortInterview({sign,exception,escalate}) {
  const fields=[sign,exception,escalate]
  if(fields.every(value=>!value))return
  if(fields.some(value=>typeof value!=='string' || value.trim().length<3))
    throw Error('Для упражнения заполните все три вопроса о нестандартной ситуации.')
  return {sign,exception,escalate,unusual:sign,
    mistake:'Продолжить по обычной инструкции, пропустив важное условие.',practice:practiceFor(sign)}
}

export function practiceCases(row) {
  const {sign,practice}=row.interview
  return [practiceFor(row.check),practice.includes(sign)?practice:practice+' Признак — '+sign]
}

// В сводку передаётся только код из закрытого списка. Не объединяем
// нераспознанные запросы под общим названием «Другое».
const topics = [
  ['return', 'Оформление возврата', 'Как правильно оформить возврат?', /(?:^| )возврат(?:а|ов|ы|е|у|ом)?(?: |$)|верну(?:ть|ли|л) (?:товар|заказ)|возвращ\p{L}* (?:товар|заказ)/u],
  ['writeoff', 'Списание товара', 'Как оформить списание товара?', /(?:списан|списать|списыва)\p{L}* (?:товар|остат|продукц|парт|брак|недостач)/u],
  ['inventory', 'Инвентаризация', 'Как провести инвентаризацию?', /инвентариз|переучет/u],
  ['defect', 'Оформление брака', 'Как оформить брак товара?', /бракован|(?:^| )брак(?:а|ом|у)?(?: |$)|дефект/u],
  ['exchange', 'Обмен товара', 'Как оформить обмен товара?', /обмен\p{L}* (?:товар|покупк|заказ)|поменять товар/u],
  ['cancel', 'Отмена заказа', 'Как отменить заказ?', /отмен\p{L}* (?:заказ|заявк)/u],
  ['relabel', 'Перемаркировка товара', 'Как перемаркировать товар?', /перемаркиров|перекле\p{L}* (?:этикет|маркиров)/u],
  ['payment', 'Согласование оплаты', 'Как согласовать оплату?', /соглас\p{L}* (?:оплат|платеж)|оплат\p{L}* соглас/u],
  ['leave', 'Оформление отпуска', 'Как оформить отпуск?', /(?:^| )отпуск(?:а|е|у|ом|ов|ных)?(?!\p{L}| (?:товар|груз|материал))/u],
  ['sick', 'Оформление больничного', 'Как оформить больничный?', /больничн|лист нетрудоспособност/u],
  ['shift', 'Передача смены', 'Как передать смену?', /(?:переда|приня|сда)\p{L}* смен/u],
  ['trip', 'Оформление командировки', 'Как оформить командировку?', /командировк/u],
  ['role', 'Права доступа', 'Как получить права доступа?', /права доступа|доступ к (?:отчет|документ|систем|раздел)|выдать доступ/u],
  ['budget', 'Согласование бюджета', 'Как согласовать бюджет?', /соглас\p{L}* бюджет|бюджет\p{L}* соглас/u],
  ['pricing', 'Согласование скидки', 'Как согласовать скидку?', /соглас\p{L}* скидк|скидк\p{L}* соглас/u],
  ['delay', 'Перенос срока доставки', 'Как перенести срок доставки?', /перен\p{L}* (?:срок|дату) доставк|перен\p{L}* доставк/u],
  ['release', 'Согласование публикации', 'Как согласовать публикацию?', /соглас\p{L}* (?:публикац|пост|стать)|публикац\p{L}* соглас/u]
]
export const gapTopics = topics.map(([code,title,query])=>({code,title,query}))
export const gapTopic = code => gapTopics.find(t=>t.code===code)
export const gapWeek = 7 * 86400000
export const gapRetention = 30 * 86400000
export const experienceEnabled = s => s.status?.local || ['0.10','0.11','0.12','0.13','0.14','0.17','0.18','0.19'].includes(s.status?.release)

export function gapCode(text) {
  if(typeof text!=='string' || text.length>1024 || riskReason(text))return ''
  const q = text.normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\d]+/gu,' ').trim()
  if(/(?:налог|денег|деньг|платеж|средств|кредит|займ|ндфл)/u.test(q) && /возврат/u.test(q))return ''
  const matches = topics.filter(row=>row[3].test(q))
  return matches.length===1 ? matches[0][0] : ''
}

// Общие правила SQLite и автономного файла. Сначала отбор отдела, затем
// проверка по типовому вопросу, а не по сохранённой переписке.
export function gapSummary({dept,signals,assignments,actor,expert,records,cards,now=Date.now()}) {
  const items = []
  for(const {code,query} of gapTopics){
    const votes = signals.filter(v=>v.dept===dept && v.code===code &&
      v.seen>=now-gapRetention && v.seen<=now)
    const tag=actor(code)
    const mine = votes.find(v=>v.actor===tag)
    const count = votes.filter(v=>v.seen>=now-gapWeek).length
    const owner = assignments.find(a=>a.dept===dept && a.code===code)?.owner
    const active = records.find(r=>r.dept===dept && r.gap===code && r.status!=='revoked')
    if(!mine && !(expert && (count>=2 || owner || active)))continue
    const published = active?.status==='published'
    const key = published ? active.id : null
    const feedback = published ? votes.filter(v=>v.edition===key) : []
    const yes = feedback.filter(v=>v.response==='yes').length
    const no = feedback.filter(v=>v.response==='no').length
    const match = published && lookupKnowledge(query,dept,cards)
    const found = !!match && !match.ambiguous && match.matches[0]?.id===key
    let status = owner ? 'assigned' : 'open'
    if(active)status = !published ? 'pending' : !found || no ? 'retry' : yes ? 'resolved' : 'found'
    const item = {dept,code,status,mine:!!mine,assigned:!!owner,proposed:count>=2,
      publication:key,found,response:published && mine?.edition===key ? mine.response : null}
    if(expert)Object.assign(item,{count,yes,no,mineToWrite:!!owner && owner===tag,
      owner:owner?.slice(0,6),pending:active?.status==='pending'?active.id:null})
    items.push(item)
  }
  return items.sort((a,b)=>(b.count||0)-(a.count||0))
}

// Одно обращение на пользователя и тему за неделю. Обновление после
// публикации показывает, что материал не закрыл вопрос. Ответ привязан
// к конкретной версии, отзыв не переносит его в следующую.
export function gapChange({dept,actor,expert,rows,data,publication,now=Date.now()}) {
  const {code,action} = data
  const extra = action==='gap-signal' ? ['source'] : action==='gap-vote' ? ['edition','response'] : []
  if(!gapTopic(code) || Object.keys(data).some(k=>!['dept','mode','confirmed','code','action',...extra].includes(k)))
    throw new TypeError('INVALID_GAP')
  if(data.confirmed!==true || !actor || data.dept!==dept)throw Error('PILOT_DENIED')
  const row = rows.find(r=>r.code===code && r.dept===dept)
  if(action==='gap-signal'){
    if(!['expert','missing'].includes(data.source))throw new TypeError('INVALID_GAP_SOURCE')
    const edition = publication || row?.publication || null
    return {signal:{dept,code,actor,seen:now,source:data.source,
      edition,response:edition?'no':null}}
  }
  if(action==='gap-vote'){
    if(!['yes','no'].includes(data.response))throw new TypeError('INVALID_GAP_ANSWER')
    if(!row?.mine || !row.publication || data.edition!==row.publication)throw Error('REVIEW_CONFLICT')
    return {vote:{dept,code,actor,edition:data.edition,response:data.response}}
  }
  if(!expert)throw Error('PILOT_DENIED')
  if(action==='gap-take' && row?.count>=2 && !row.assigned && !row.publication && !row.pending)
    return {take:{dept,code,owner:actor}}
  if(action==='gap-release' && row?.mineToWrite && !row.publication && !row.pending)
    return {release:{dept,code}}
  throw Error('REVIEW_CONFLICT')
}
