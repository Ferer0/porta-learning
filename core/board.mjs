import { randomUUID as uid } from '../runtime.mjs'

const has = (p, key) => [p?.rights].flat().includes(key)
const manager = p => has(p, 'manager')
const admin = p => has(p, 'admin')
const lessons = ['lesson', 'mini', 'experience']
const day = 86400000
function check(value, message = 'Для этого действия недостаточно прав.', status = 403) {
  if (!value) throw Object.assign(new Error(message), { status })
}
function text(value, label, max = 2500) {
  const x = typeof value === 'string' ? value.trim() : ''
  check(x && x.length <= max, 'Заполни поле «' + label + '» (до ' + max + ' знаков).', 400)
  return x
}
function number(v, max, label) {
  const x = Number(v)
  check(Number.isInteger(x) && x >= 1 && x <= max, label + ' — целое число от 1 до ' + max + '.', 400)
  return x
}
function future(v, now) {
  const x = Date.parse(v)
  check(Number.isFinite(x) && x > now, 'Укажи будущую дату и время.', 400)
  return x
}
const norm = v => v.trim().toLowerCase().replace(/\s+/g,' ')
const owner = (p,c) => p?.id === c.owner && p.dept === c.dept
const visible = (p,c) => p && c.status === 'live' && (c.scope === 'all' ||
  (c.scope === 'dept' && p.dept === c.dept) ||
  (c.scope === 'group' && c.group.some(g=>g.id === p.id && g.dept === p.dept)))
const review = (p,c) => !!p && !owner(p,c) && p.id !== c.owner && lessons.includes(c.kind) &&
  (admin(p) || (manager(p) && p.dept === c.dept))
const allowed = (p,kind) => kind === 'help' ? manager(p) : kind === 'brief' ? admin(p) : lessons.includes(kind) || kind === 'project'
const open = a => !['cancelled','passed'].includes(a.status)
const accessible = (p,c) => visible(p,c) || (owner(p,c) && c.status==='live' && c.kind==='brief' && admin(p))
const assigned = (p,c) => accessible(p,c) && (manager(p) || (c.kind === 'brief' && admin(p)))
const allowedAssignee = (p,c,a) => p?.id === a.to && p.dept === a.dept && visible(p,c)

function material(b, me, persons, now) {
  const kind = b.kind
  check(allowed(me,kind))
  const card = { kind, title:text(b.title,'Название',120), body:text(b.body,'Описание',6000),
    scope:kind === 'help' ? 'all' : ['dept','group'].includes(b.scope) ? b.scope : 'all' }
  if (card.scope === 'group') {
    check(kind === 'brief' && Array.isArray(b.people) && b.people.length,'Выбери получателей.',400)
    card.group = [...new Set(b.people)].map(id=>{
      const p=persons.get(id)
      check(p,'Получатель недоступен.',400)
      return {id,dept:p.dept}
    })
  }
  if (['brief','help'].includes(kind)) card.due = future(b.due,now)
  if (kind === 'help') {
    card.slots = number(b.slots,50,'Число мест')
    card.manual = b.manual === true
    card.result = text(b.result,'Ожидаемый результат')
    check(Array.isArray(b.skills) && b.skills.length && b.skills.length<=12,'Нужно от 1 до 12 навыков.',400)
    card.skills = b.skills.map(s=>({name:text(s?.name,'Навык',70),level:number(s.level,3,'Уровень'),required:s.required!==false}))
    check(new Set(card.skills.map(s=>norm(s.name))).size === card.skills.length,'Удали повторяющиеся навыки.',400)
    card.minimum = Math.max(number(b.minimum,card.skills.length,'Минимум навыков'),card.skills.filter(s=>s.required).length)
    card.watchers = [...new Set(Array.isArray(b.watchers)?b.watchers:[])]
    check(card.watchers.every(id=>id!==me.id && persons.has(id)),'Проверь список наблюдателей.',400)
  } else {
    card.skill = text(b.skill,'Навык',70)
    card.level = number(b.level,3,'Уровень')
    if (kind === 'brief') {
      card.change = text(b.change || card.body,'Что изменится',6000)
      card.prepare = text(b.prepare || 'Сверь текущий порядок работы с новым ТЗ. Выпиши отличия и подготовь пример.','К чему готовиться')
      card.task = text(b.task || 'Покажи на самостоятельном примере, как выполнить новый порядок. Укажи результат и способ проверки навыка «'+card.skill+'».','Что нужно уметь')
    } else {
      card.task = text(b.task,'Практическое задание')
      if (kind === 'project') {
        card.spec = text(b.spec,'Техническое задание',6000)
        card.launch = text(b.launch,'Как запустить',600)
        card.access = text(b.access,'Условия доступа',600)
        card.guide = text(b.guide,'Порядок работы',6000)
      } else {
        card.example = text(b.example,'Удачный пример')
        card.mistake = text(b.mistake,'Ошибка')
      }
    }
  }
  return card
}

// SQLite сериализует изменение места, отклика и локального события в одной транзакции.
export function createBoard(db, people, {seed=true, clock=Date.now}={}) {
  const persons = new Map(people.map(p=>[p.id,p]))
  db.exec(`CREATE TABLE IF NOT EXISTS pn_card(id TEXT PRIMARY KEY,doc TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS pn_job(id TEXT PRIMARY KEY,doc TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS pn_event(id TEXT PRIMARY KEY,doc TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS pn_notice(id TEXT PRIMARY KEY,who TEXT,doc TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS pn_recipient ON pn_notice(who);
    CREATE TABLE IF NOT EXISTS pn_history(id TEXT, v INTEGER, doc TEXT NOT NULL, PRIMARY KEY(id,v));`)
  const put = Object.fromEntries(['card','job','event'].map(k=>[k,db.prepare('INSERT OR REPLACE INTO pn_'+k+' VALUES(?,?)')]))
  const save = (k,r) => put[k].run(r.id,JSON.stringify(r))
  const read = k => db.prepare('SELECT doc FROM pn_'+k).all().map(row=>JSON.parse(row.doc))
  const putNotice = db.prepare('INSERT OR IGNORE INTO pn_notice VALUES(?,?,?)')
  const history = db.prepare('SELECT doc FROM pn_history WHERE id=? ORDER BY v DESC')
  function run(me,b,now) {
    const cards=read('card'), jobs=read('job')
    const get = id=>cards.find(c=>c.id===id)
    const notices = ()=>db.prepare('SELECT doc FROM pn_notice WHERE who=? ORDER BY rowid DESC').all(me.id).map(r=>JSON.parse(r.doc))
    function notify(p,c,label,key=uid(),job) {
      if(!p) return
      const id=JSON.stringify([p.id,c.id,c.v,key])
      putNotice.run(id,p.id,JSON.stringify({id,card:c.id,v:c.v,at:now,label,job}))
    }
    const canMark = (p,c,a) => p.id!==a.to && accessible(p,c) && (a.by===p.id && assigned(p,c) ||
      (p.dept===a.dept && manager(p)) || (admin(p) && (a.reason==='personal' || c.kind==='brief')))
    const proof = (p,c)=>c.skills.map(skill=>{
      const matches = jobs.filter(a=>a.to===p.id && a.dept===p.dept && a.status==='passed' &&
        norm(a.skill)===norm(skill.name) && visible(p,get(a.card)) && get(a.card).v===a.v)
      const best = matches.sort((x,y)=>y.level-x.level || y.closed-x.closed)[0]
      return {...skill,actual:best?.level||0,at:best?.closed,ref:best?.id,met:(best?.level||0)>=skill.level}
    })
    function issue(c,p,reason,due) {
      check(visible(p,c) && (reason!=='skill'||p.dept===me.dept),'Проверь доступ и отдел получателя.',400)
      const id=[c.id,c.v,reason,me.id,p.id].join(':')
      const existing=jobs.find(a=>a.id===id)
      if(reason==='personal' && existing?.status==='cancelled'){
        existing.status='sent';delete existing.closed;save('job',existing)
      }
      if(jobs.some(a=>a.id===id)) return
      const a={id,card:c.id,v:c.v,to:p.id,dept:p.dept,by:me.id,reason,due,skill:c.skill,level:c.level,
        delivered:now,status:'sent',attempts:[],elapsed:0,frequency:1,repeats:0,next:now+day}
      jobs.push(a)
      save('job',a)
      notify(p,c,reason==='personal'?'Практика добавлена':'Назначен урок','sent:'+id,id)
    }
    const action=b.action||'list'
    let c=get(b.id), focus=c?.id
    const author = ()=>check(owner(me,c) && allowed(me,c.kind))
    if(action==='create' || action==='revise') {
      const row=material(b,me,persons,now)
      let v=1,id=uid()
      if(action==='revise') {
        check(c && c.kind===row.kind && (c.kind!=='help' || c.status==='draft'))
        author()
        check(c.v===b.v && ['live','returned','draft'].includes(c.status),'Материал изменился, обнови список.',409)
        db.prepare('INSERT INTO pn_history VALUES(?,?,?)').run(c.id,c.v,JSON.stringify(c))
        for(const a of jobs.filter(a=>a.card===c.id && open(a))) {
          a.status='cancelled';a.closed=now;save('job',a)
        }
        id=c.id;v=c.v+1
        cards.splice(cards.indexOf(c),1)
      }
      c={...row,id,v,owner:me.id,dept:me.dept,at:now,status:'draft',flags:[]}
      focus=c.id
      cards.push(c);save('card',c)
    } else if(action==='read' || action==='hide') {
      const n=notices().find(n=>n.id===b.notice)
      check(n,'Уведомление не найдено.',404)
      n.read=true
      if(action==='hide') n.hidden=true
      db.prepare('UPDATE pn_notice SET doc=? WHERE id=? AND who=?').run(JSON.stringify(n),n.id,me.id)
    } else if(action!=='list') {
      check(c,'Материал недоступен.',404)
      check(c.v===b.v,'Открыта другая версия. Обнови каталог.',409)
      if(action==='submit') {
        author()
        check(lessons.includes(c.kind) && ['draft','returned'].includes(c.status))
        c.status='review'
        for(const p of people.filter(p=>review(p,c))) notify(p,c,'Материал ждёт проверки')
      } else if(action==='publish' || action==='return') {
        if(c.status==='live' && action==='publish') {
          check(owner(me,c)||c.reviewer===me.id)
        } else {
          if(lessons.includes(c.kind)) check(review(me,c) && c.status==='review')
          else {author();check(c.status==='draft')}
          if(action==='return') {
            check(lessons.includes(c.kind))
            c.feedback=text(b.feedback,'Что доработать',800);c.status='returned'
            notify(persons.get(c.owner),c,'Материал возвращён')
          } else {
            check(b.checked===true,'Подтверди сверку содержания и аудитории.',400)
            if(c.due) check(c.due>now,'Срок уже истёк.',409)
            c.status='live';c.published=now;c.reviewer=me.id
            if(c.kind==='brief') for(const p of people.filter(p=>visible(p,c))) issue(c,p,'brief',c.due)
            else if(c.kind==='help') for(const p of people.filter(p=>p.id!==me.id)) notify(p,c,'Нужна помощь коллег','help')
            else if(lessons.includes(c.kind)) notify(persons.get(c.owner),c,'Материал опубликован')
          }
        }
      } else if(action==='revoke') {
        check(owner(me,c)||review(me,c))
        check(c.status==='live')
        c.status='revoked'
        for(const a of jobs.filter(a=>a.card===c.id && open(a))) {
          a.status='cancelled';a.closed=now;save('job',a)
        }
        for(const r of c.responses||[]) if(r.status==='pending') r.status='withdrawn'
      } else {
        check(accessible(me,c),'Материал больше недоступен.',403)
        if(action==='mute') {
          check(c.kind==='help' && !owner(me,c))
          const muted=new Set(c.muted)
          if(muted.has(me.id)) muted.delete(me.id)
          else muted.add(me.id)
          c.muted=[...muted]
        } else if(action==='flag') {
          check(c.kind!=='help')
          c.flags.push({by:me.id,text:text(b.text,'Что устарело',500),at:now})
          notify(persons.get(c.owner),c,'Сообщение об устаревшем шаге')
        } else if(action==='assign' || action==='practice') {
          check(c.kind!=='help')
          if(action==='practice') issue(c,me,'personal',null)
          else {
            check(manager(me) && c.kind!=='brief')
            check(Array.isArray(b.people) && b.people.length,'Выбери сотрудников.',400)
            const due=future(b.due,now)
            for(const id of b.people) issue(c,persons.get(id),'skill',due)
          }
        } else if(c.kind==='help') {
          const rs=c.responses??=[]
          const r=rs.find(r=>r.person===(action==='respond'||action==='withdraw'?me.id:b.person))
          const checkFit = (p,start,consent) => {
            check(p && p.id!==c.owner && visible(p,c) && manager(persons.get(c.owner)) && persons.get(c.owner).dept===c.dept)
            check(consent===true,'Подтверди согласие на участие.',400)
            check(start>=now && start<=c.due && now<c.due,'Проверь время старта и срок заявки.',409)
            const skills=proof(p,c)
            check(skills.every(s=>!s.required||s.met) && skills.filter(s=>s.met).length>=c.minimum,
              'Нужно подтвердить навыки самостоятельным решением.',409)
            check(rs.filter(r=>r.status==='accepted').length<c.slots,'Все места уже заняты.',409)
            return skills
          }
          function accept(row) {
            if(row.status==='accepted')return
            check(row.status==='pending','Отклик уже изменён.',409)
            row.proof=checkFit(persons.get(row.person),row.start,row.consent)
            row.status='accepted';row.accepted=now
            row.task={id:row.id,status:'draft',title:c.title,result:c.result,author:c.owner,assignee:row.person,
              watchers:c.watchers.filter(id=>id!==row.person && id!==c.owner),start:row.start,due:c.due}
            db.prepare('INSERT INTO pn_event VALUES(?,?)').run(row.id,JSON.stringify({event:'HelpAccepted',card:c.id,v:c.v,at:now,...row.task}))
            notify(persons.get(row.person),c,'Участие подтверждено',row.id)
            notify(persons.get(c.owner),c,'Найден исполнитель',row.id)
          }
          if(action==='respond') {
            if(!r || r.status==='withdrawn') {
              const start=future(b.start,now)
              const evidence=checkFit(me,start,b.consent)
              check(Array.isArray(b.levels)&&b.levels.length===c.skills.length,'Укажи уровень каждого навыка.',400)
              const row={id:uid(),person:me.id,start,at:now,consent:true,status:'pending',proof:evidence,
                levels:b.levels.map(l=>number(l,3,'Самооценка'))}
              if(r) rs.splice(rs.indexOf(r),1)
              rs.push(row)
              if(!c.manual) accept(row)
              else notify(persons.get(c.owner),c,'Поступил отклик')
            } else check(r.status!=='rejected','Отклик отклонён.',409)
          } else if(action==='withdraw') {
            check(c.manual && ['pending','rejected'].includes(r?.status),'Отозвать можно отклик до принятия.',409)
            r.status='withdrawn';r.consent=false
            notify(persons.get(c.owner),c,'Сотрудник отозвал отклик')
          } else {
            author();check(c.manual && r)
            if(action==='accept') accept(r)
            else if(action==='reject'||action==='reopen') {
              check(r.status===(action==='reject'?'pending':'rejected'),'Отклик уже изменён.',409)
              r.status=action==='reject'?'rejected':'pending'
              notify(persons.get(r.person),c,action==='reject'?'Отклик отклонён':'Отклик возвращён на рассмотрение')
            } else check(false,'Неизвестное действие.',400)
          }
        } else {
          const a=jobs.find(a=>a.card===c.id && a.v===c.v && a.id===b.job)
          check(a && open(a),'Назначение уже закрыто или недоступно.',409)
          const learner=allowedAssignee(me,c,a)
          const stop=()=>{
            if(a.since!=null) a.elapsed+=Math.min(30*60000,Math.max(0,now-a.since))
            delete a.since
          }
          if(action==='cancel') {
            check((a.reason==='personal' && learner) || (a.reason!=='personal' && a.by===me.id && assigned(me,c)))
            stop();a.status='cancelled';a.closed=now
            notify(persons.get(a.to),c,'Назначение отменено','cancel:'+a.id,a.id)
          } else if(action==='grade') {
            check(canMark(me,c,a) && allowedAssignee(persons.get(a.to),c,a))
            const attempt=a.attempts.at(-1)
            check(a.status==='pending' && attempt && attempt.id===b.attempt && attempt.solo,'Попытка уже проверена или недоступна.',409)
            attempt.comment=text(b.comment,'Обоснование решения',1000)
            attempt.by=me.id;attempt.graded=now;attempt.passed=b.passed===true
            a.status=attempt.passed?'passed':'retry'
            if(attempt.passed) a.closed=now
            notify(persons.get(a.to),c,attempt.passed?'Самостоятельное решение подтверждено':'Попробуй ещё раз',attempt.id,a.id)
          } else {
            check(learner)
            if(action==='frequency') {
              check(a.reason!=='personal' && [0,1,3,7].includes(b.days),'Выбери частоту напоминаний.',400)
              a.frequency=b.days;a.next=now+day*b.days
            } else {
              check(a.status!=='pending','Дождись проверки результата.',409)
              if(action==='open') {
                a.opened??=now;a.since??=now;a.status='active'
              } else if(action==='pause') {
                check(a.status==='active');stop();a.status='paused'
              } else if(action==='attempt') {
                check(a.status==='active','Сначала начни или продолжи урок.',409)
                stop()
                const attempt={id:uid(),v:c.v,at:now,solo:b.solo===true,answer:text(b.answer,'Решение',4000),
                  proof:text(b.proof,'Доказательство или способ проверки',1500)}
                a.attempts.push(attempt)
                a.status=attempt.solo?'pending':'retry'
                if(attempt.solo) {
                  for(const p of people.filter(p=>canMark(p,c,a))) notify(p,c,'Решение ждёт проверки',attempt.id,a.id)
                }
              } else check(false,'Неизвестное действие.',400)
            }
          }
          save('job',a)
        }
      }
      save('card',c)
    }
    const catalogue=[]
    for(const c of cards) {
      const mine=owner(me,c), moderating=review(me,c)&&c.status==='review'
      if(!mine && !moderating && !visible(me,c)) continue
      const {responses=[],flags,group,muted,feedback,...item}=c
      if(mine||moderating) item.feedback=feedback
      item.muted=muted?.includes(me.id) || false
      item.audience=!!visible(me,c)
      if(mine || moderating) {
        item.flags=flags
        item.group=group
      }
      if(mine && c.v>1) item.history=history.all(c.id).map(r=>JSON.parse(r.doc))
      if(c.kind==='help') {
        item.slotsLeft=c.slots-responses.filter(r=>r.status==='accepted').length
        item.responses=responses.filter(r=>mine || r.person===me.id)
        item.proof=proof(me,c)
        if(!mine) delete item.watchers
      }
      item.mine=mine;item.review=moderating
      catalogue.push(item)
    }
    const personal=[]
    for(const a of jobs) {
      const c=get(a.card)
      if(!c || c.v!==a.v || !accessible(me,c))continue
      const own=allowedAssignee(me,c,a)
      const marker=canMark(me,c,a) && allowedAssignee(persons.get(a.to),c,a)
      const by=me.id===a.by && assigned(me,c)
      if(!own && !by && !(marker && a.status==='pending'))continue
      const hour=new Date(now+3*3600000).getUTCHours()
      if(own && a.reason!=='personal' && open(a) && a.status!=='pending' && a.frequency && a.next<=now &&
        a.repeats<3 && hour>=9 && hour<20) {
        notify(me,c,now>a.due?'Срок прошёл. Вернись к уроку':'Не забудь о назначенном уроке','remind:'+a.id+':'+a.due+':'+a.next,a.id)
        a.next=now+a.frequency*day;a.repeats++
        save('job',a)
      }
      personal.push({...a,mark:marker,attempts:own||marker?a.attempts:[]})
    }
    const inbox=notices().filter(n=>!n.hidden && catalogue.some(c=>c.id===n.card && c.v===n.v) &&
      (!n.job || personal.some(a=>a.id===n.job)))
    return {cards:catalogue.reverse(),jobs:personal,notices:inbox,focus}
  }
  function handle(actor,body={}) {
    const me=persons.get(actor?.id)
    check(me && me.dept===actor.dept && JSON.stringify(me.rights)===JSON.stringify(actor.rights),'Обнови профиль.',403)
    check(body && typeof body==='object','Некорректный запрос.',400)
    db.exec('BEGIN IMMEDIATE')
    try {
      const result=run(me,body,clock())
      db.exec('COMMIT')
      return result
    } catch(e) {db.exec('ROLLBACK');throw e}
  }
  const lead=people.find(manager)
  const learner=people.find(p=>has(p,'employee'))
  if(seed && lead && learner && !db.prepare('SELECT id FROM pn_card LIMIT 1').get()) {
    const example={title:'Сверка двух отчётов · учебный пример',body:'Выгрузи остатки из двух систем на одну дату. Сравнивай товары по коду, а не по названию.',
      skill:'Сверка данных',level:1,task:'На складе 12 пар товара А. В системе числятся 2 коробки по 5 пар. Опиши расхождение и покажи вычисление.'}
    const project=handle(lead,{...example,action:'create',kind:'project',spec:'Получить список расхождений в парах по коду товара.',
      launch:'Открой две учебные таблицы с доступом на чтение.',access:'Для работы нужны права на обе таблицы. Гайд доступен всем.',
      guide:'1. Сверь даты срезов.\n2. Переведи упаковки в пары.\n3. Вычти учётный остаток из фактического.'})
    handle(lead,{id:project.focus,v:1,action:'publish',checked:true})
    const help=handle(lead,{kind:'help',action:'create',title:'Помощь со сверкой · учебный пример',body:'Ищем коллегу для сверки остатков в двух таблицах.',
      result:'Список расхождений по артикулам с расчётом.',slots:1,due:new Date(clock()+7*day).toISOString(),
      skills:[{name:example.skill,level:1}],minimum:1})
    handle(lead,{id:help.focus,v:1,action:'publish',checked:true})
  }
  return handle
}
