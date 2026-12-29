import { randomUUID } from '../runtime.mjs'
import { fail, inTransaction } from './runtime.mjs'
import { choice, number } from './check.mjs'

const DAY=86400000
const topics={
  duplicate:['process','Повторный ввод данных','Проверить, можно ли убрать второй ввод и подставить уже проверенные данные.'],
  reconcile:['process','Сверка отчётов','Сопоставить строки по коду и передавать на ручную проверку только расхождения.'],
  transfer:['process','Передача между отделами','Согласовать один шаблон передачи с результатом, ответственным и сроком.'],
  brief:['process','Техническое задание','Добавить критерий приёмки и один проверяемый пример до начала работы.'],
  rules:['process','Поиск регламента','Назначить владельца актуальной инструкции и проверить поиск по словам сотрудников.'],
  approval:['process','Лишнее согласование','Проверить, какой этап не меняет решение. Согласовать его удаление с владельцем процесса.'],
  cost:['process','Повторный запрос к ИИ','Проверить, можно ли использовать ранее подтверждённый ответ без повторного вызова.'],
  button:['portal','Не хватает кнопки','Проверить на макете, сокращает ли прямое действие путь до результата.'],
  section:['portal','Не хватает раздела','Сгруппировать связанные действия в макете раздела и проверить навигацию.'],
  search:['portal','Поиск в каталоге','Проверить фильтры по навыку, доступу и дате версии на учебных примерах.'],
  resume:['portal','Возврат к работе','Сохранить ссылку на шаг и проверить возврат после смены раздела.'],
  navigation:['portal','Сложная навигация','Сравнить число переходов и время поиска до и после изменения меню.']
}
const next={draft:['review','later','declined'],review:['approved','later','declined'],approved:['done','review'],done:['review'],later:['review'],declined:['review']}
const kinds=['question','obstacle','gap']
const allowed={
  list:[], consent:['enabled'], register:['code','kind','request'], undo:['request'],
  decide:['code','revision','stage','before','after']
}

function summarize(rows) {
  const members=new Map()
  for(const row of rows) members.set(row.token,(members.get(row.token)||0)+1)
  return {count:rows.length,people:members.size,repeat:[...members.values()].some(n=>n>=3),
    questions:rows.filter(r=>r.kind==='question').length,obstacles:rows.filter(r=>r.kind==='obstacle').length,
    gaps:rows.filter(r=>r.kind==='gap').length}
}

export function createSignals({store:db,people,clock=Date.now}) {
  // Данные о согласии хранятся отдельно. В аналитические записи не попадают имена и текст.
  db.exec(`CREATE TABLE IF NOT EXISTS pn_signal_consent(
    person TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, dept TEXT NOT NULL, since INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS pn_signal_event(
    request TEXT PRIMARY KEY, token TEXT NOT NULL, dept TEXT NOT NULL,
    code TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS pn_signal_scope ON pn_signal_event(dept,code,at);
  CREATE INDEX IF NOT EXISTS pn_signal_owner ON pn_signal_event(token,at);
  CREATE TABLE IF NOT EXISTS pn_signal_review(
    dept TEXT NOT NULL, code TEXT NOT NULL, revision INTEGER NOT NULL,
    stage TEXT NOT NULL, at INTEGER NOT NULL, before REAL, after REAL,
    PRIMARY KEY(dept,code,revision)
  ) STRICT;`)
  const opt=db.prepare('SELECT * FROM pn_signal_consent WHERE person=?')
  const erase=record=>{
    if(!record)return
    db.prepare('DELETE FROM pn_signal_event WHERE token=?').run(record.token)
    db.prepare('DELETE FROM pn_signal_consent WHERE person=?').run(record.person)
  }
  const catalog=Object.entries(topics).map(([code,[queue,title]])=>({code,queue,title}))
  const departments=[...new Set(people.map(p=>p.dept))]
  const purge=()=>{
    db.exec(`DELETE FROM pn_signal_review WHERE NOT EXISTS
      (SELECT 1 FROM pn_signal_event e WHERE e.code=pn_signal_review.code AND e.dept=pn_signal_review.dept)`)
  }
  function handle(actor,b={}) {
    const me=people.find(p=>p.id===actor?.id)
    if(!me||me.dept!==actor.dept||me.rights!==actor.rights)throw fail(403,'Обновите профиль.')
    const action=choice(b.action??'list',Object.keys(allowed))
    const keys=['action','days','dept','personal',...allowed[action]]
    if(Object.keys(b).some(k=>!keys.includes(k)))throw fail(422,'Разрешены только поля формы. Текст переписки не принимается.')
    const days=choice(b.days??7,[7,30,90]),now=clock()
    const manager=me.rights==='manager'||me.rights==='admin'
    const personal=!manager||b.personal===true
    const dept=personal?me.dept:choice(b.dept??me.dept,departments)
    if((b.dept && dept!==b.dept)||(dept!==me.dept&&me.rights!=='admin'))throw fail(403,'Отчёт чужого отдела недоступен.')
    const team=!personal
    db.prepare('DELETE FROM pn_signal_event WHERE at<=?').run(now-30*DAY)
    purge()
    let consent=opt.get(me.id)
    if(consent&&consent.dept!==me.dept){erase(consent);consent=undefined}
    if(action==='consent') {
      if(typeof b.enabled!=='boolean')throw fail(422,'Выберите, разрешаете ли вы регистрацию.')
      if(b.enabled && !consent)db.prepare('INSERT INTO pn_signal_consent VALUES(?,?,?,?)').run(me.id,randomUUID(),me.dept,now)
      if(!b.enabled)erase(consent)
      consent=opt.get(me.id)
    }
    if(action==='register'||action==='undo') {
      if(!consent)throw fail(403,'Сначала разрешите учёт кодов тем.')
      if(dept!==me.dept)throw fail(403,'Добавлять сигнал можно только от своего отдела.')
      if(typeof b.request!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(b.request))throw fail(422,'Обновите форму и повторите действие.')
      if(action==='register') {
        const code=choice(b.code,Object.keys(topics)),kind=choice(b.kind,kinds)
        const old=db.prepare('SELECT * FROM pn_signal_event WHERE request=?').get(b.request)
        if(old && (old.token!==consent.token||old.code!==code||old.kind!==kind))throw fail(409,'Действие уже зарегистрировано.')
        if(!old)db.prepare('INSERT INTO pn_signal_event VALUES(?,?,?,?,?,?)').run(b.request,consent.token,me.dept,code,kind,now)
      } else {
        const deleted=db.prepare('DELETE FROM pn_signal_event WHERE request=? AND token=?').run(b.request,consent.token)
        if(!deleted.changes)throw fail(404,'Ваш сигнал не найден.')
      }
    }
    purge()
    const all=db.prepare('SELECT * FROM pn_signal_event WHERE dept=? AND at>? AND at<=? ORDER BY at DESC,rowid DESC')
      .all(dept,now-days*DAY,now)
    const mine=all.filter(x=>x.token===consent?.token)
    const rows=team?all:mine
    const depth=rows.length?Math.min(days,30,Math.floor((now-rows.at(-1).at)/DAY)+1):0
    const summaries=[]
    const decisions=db.prepare('SELECT revision,stage,at,before,after FROM pn_signal_review WHERE dept=? AND code=? ORDER BY revision DESC')
    const getSummary=item=>{
      const current=rows.filter(x=>x.code===item.code)
      const metrics=summarize(current)
      const week=summarize(current.filter(x=>x.at>now-7*DAY))
      const draft=metrics.repeat || metrics.gaps>0
      const gap=team && week.people>=2
      const history=decisions.all(dept,item.code)
      const latest=history[0]
      const stage=latest?.stage||'draft'
      return {...item,...metrics,draft,gap,weekly:team?week.people:undefined,
        advice:draft?topics[item.code][2]:null,stage,revision:latest?.revision||0,
        history:team?history:undefined,actions:team&&(draft||gap)?next[stage]:[]}
    }
    if(action==='decide') {
      if(!team)throw fail(403,'Решения доступны руководителю отдела.')
      const code=choice(b.code,Object.keys(topics))
      const item=getSummary(catalog.find(x=>x.code===code))
      if(item.revision!==b.revision)throw fail(409,'Решение изменилось. Обновите сводку.')
      const stage=choice(b.stage,item.actions)
      const before=stage==='done'?number(b.before):null,after=stage==='done'?number(b.after):null
      if(stage==='done' && (!(before>0)||after==null))throw fail(422,'Укажите время до и после проверки.')
      db.prepare('INSERT INTO pn_signal_review VALUES(?,?,?,?,?,?,?)').run(dept,code,item.revision+1,stage,now,before,after)
    }
    for(const item of catalog) {
      const row=getSummary(item)
      if(row.count)summaries.push(row)
    }
    return {days,depth,partial:depth<days,retention:30,total:rows.length,
      observedDays:new Set(rows.map(r=>Math.floor((now-r.at)/DAY))).size,
      consent:!!consent,team,manager,dept,departments:me.rights==='admin'?departments:[me.dept],
      catalog,rows:summaries.sort((a,b)=>b.count-a.count),
      recent:team?[]:mine.slice(0,20).map(({request,code,kind,at})=>({request,code,kind,at}))}
  }
  return (actor,body)=>inTransaction(db,()=>handle(actor,body))
}
