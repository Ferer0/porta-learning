import { DatabaseSync } from '../runtime.mjs'
import { randomUUID } from '../runtime.mjs'
import { cases } from '../casebook.mjs'
import { expertFields, expertAnswer, validTransfer } from '../expert-data.mjs'
import { denied } from './access.mjs'
import { findDept } from '../mentor.mjs'

const dayMs=86_400_000
const conflict=()=>{throw Error('REVIEW_CONFLICT')}
const validId=value=>typeof value==='string'&&/^[a-z0-9-]{8,60}$/i.test(value)
function exact(data,fields){
  if(Object.keys(data).some(k=>!['dept','mode','action','confirmed',...fields].includes(k)))
    throw new TypeError('INVALID_FIELDS')
}

export function createPilot(filename,company='demo',release='0.8'){
  const db=new DatabaseSync(filename,{timeout:1500})
  try{
    db.exec(`CREATE TABLE IF NOT EXISTS portal_owner (key INTEGER PRIMARY KEY CHECK(key=1),company TEXT NOT NULL) STRICT;`)
    db.prepare('INSERT OR IGNORE INTO portal_owner VALUES (1,?)').run(company)
    if(db.prepare('SELECT company FROM portal_owner').get().company!==company)throw Error('DATABASE_COMPANY')
    db.exec(`
    CREATE TABLE IF NOT EXISTS case_decisions(
      id TEXT NOT NULL, version INTEGER NOT NULL, status TEXT NOT NULL,
      reviewer TEXT NOT NULL, reviewedAt TEXT NOT NULL, PRIMARY KEY(id,version)) STRICT;
    CREATE TABLE IF NOT EXISTS expert_questions(
      id TEXT PRIMARY KEY, department TEXT NOT NULL, owner TEXT NOT NULL, thread TEXT NOT NULL,
      created INTEGER NOT NULL, task TEXT NOT NULL, attempt TEXT NOT NULL, expected TEXT NOT NULL,
      question TEXT NOT NULL, answer TEXT, answered INTEGER, responder TEXT, release TEXT NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS expert_list ON expert_questions(department,owner,created);
    CREATE TABLE IF NOT EXISTS pilot_events(
      id TEXT PRIMARY KEY, department TEXT NOT NULL, actor TEXT NOT NULL, day INTEGER NOT NULL,
      skill TEXT NOT NULL, repeated INTEGER NOT NULL, outcome TEXT NOT NULL, release TEXT NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS pilot_stats ON pilot_events(department,day);
    `)
    const decisions=dept=>dept==='warehouse'?db.prepare('SELECT * FROM case_decisions').all()
      .filter(row=>cases.some(c=>c.id===row.id&&c.version===row.version)):[]
    const publish=db.prepare(`INSERT INTO case_decisions VALUES(?,?,'published',?,?)
      ON CONFLICT(id,version) DO UPDATE SET status='published',reviewer=excluded.reviewer,reviewedAt=excluded.reviewedAt
      WHERE status='revoked'`)
    const revoke=db.prepare(`UPDATE case_decisions SET status='revoked',reviewer=?,reviewedAt=?
      WHERE id=? AND version=? AND status='published'`)
    const add=db.prepare(`INSERT INTO expert_questions(id,department,owner,thread,created,task,attempt,expected,question,release)
      VALUES(?,?,?,?,?,?,?,?,?,?)`)
    const answer=db.prepare(`UPDATE expert_questions SET answer=?,answered=?,responder=? WHERE id=? AND department=?
      AND answer IS NULL AND (owner<>? OR ?=1)`)
    // Эксперт видит очередь только своего отдела. Привязка к чату возвращается только автору.
    const mine=db.prepare(`SELECT id,thread,created,task,attempt,expected,question,answer,answered
      FROM expert_questions WHERE department=? AND owner=? ORDER BY created DESC LIMIT 100`)
    const queue=db.prepare(`SELECT id,created,task,attempt,expected,question FROM expert_questions
      WHERE department=? AND answer IS NULL AND (owner<>? OR ?=1) ORDER BY created LIMIT 100`)
    const record=db.prepare('INSERT OR IGNORE INTO pilot_events VALUES(?,?,?,?,?,?,?,?)')
    const expiry=db.prepare('DELETE FROM expert_questions WHERE created<?')
    const expireMetrics=db.prepare('DELETE FROM pilot_events WHERE day<?')
    const today=()=>Math.floor(Date.now()/dayMs)
    function purge(){
      expiry.run(Date.now()-90*dayMs)
      expireMetrics.run(today()-89)
    }
    purge()
    const cleanup=setInterval(purge,3600000)
    cleanup.unref?.()
    return {
      decisions,
      decide(who,data){
        exact(data,['id','version'])
        if(!who.expert||data.confirmed!==true)denied()
        const item=cases.find(c=>c.id===data.id&&c.version===data.version&&c.dept===who.dept)
        if(!item||!['publish','revoke'].includes(data.action))conflict()
        const stamp=new Date().toISOString(),reviewer=who.demo?'Эксперт демо':who.owner
        if(reviewer===item.author)denied()
        if(data.action==='publish'&&stamp.slice(0,10)>item.reviewBy)conflict()
        const result=data.action==='publish'?publish.run(item.id,item.version,reviewer,stamp):revoke.run(reviewer,stamp,item.id,item.version)
        if(!result.changes)conflict()
        return {decisions:decisions(who.dept)}
      },
      expert(who,data){
        const {dept,owner,demo}=who
        if(!owner)denied()
        let created
        if(data.action==='ask'){
          if(data.confirmed!==true)denied()
          exact(data,['task','attempt','expected','question','thread'])
          if(!validId(data.thread))throw new TypeError('BAD_THREAD')
          const f=expertFields(data)
          created=randomUUID()
          add.run(created,dept,owner,data.thread,Date.now(),f.task,f.attempt,f.expected,f.question,release)
        }else if(data.action==='reply'){
          if(!who.expert||data.confirmed!==true)denied()
          exact(data,['id','answer'])
          if(!validId(data.id)||!answer.run(expertAnswer(data.answer),Date.now(),demo?'Эксперт демо':owner,data.id,dept,owner,+demo).changes)conflict()
        }else if(data.action!=='list')throw new TypeError('BAD_ACTION')
        return {created,mine:mine.all(dept,owner),queue:who.expert?queue.all(dept,owner,+demo):[]}
      },
      event(who,data){
        if(!who.owner||data.confirmed!==true)denied()
        exact(data,['id','skill','outcome','repeated','role'])
        if(!validId(data.id)||!validTransfer(data)||(who.dept==='warehouse')===(data.skill==='check')||!findDept(who.dept).roles.includes(data.role))throw new TypeError('BAD_EVENT')
        record.run(data.id,who.dept,who.owner,today(),data.skill,+data.repeated,data.outcome,release)
      },
      stats(who,days){
        if(!who.report||![1,7,30].includes(days))denied()
        const args=[who.dept,today()-days+1,today(),release]
        const stats=db.prepare(`SELECT COUNT(DISTINCT actor) AS people,
          COUNT(DISTINCT actor) FILTER (WHERE repeated=1 AND outcome<>'hint') AS participants,
          COUNT(DISTINCT actor) FILTER (WHERE repeated=1 AND outcome='solo') AS independent,
          COUNT(*) FILTER (WHERE outcome='wrong') AS wrong, COUNT(*) FILTER (WHERE outcome='hint') AS hints,
          COUNT(*) FILTER (WHERE outcome='solo' AND repeated=1) AS successes
          FROM pilot_events WHERE department=? AND day BETWEEN ? AND ? AND release=?`).get(...args)
        const expert=db.prepare(`SELECT COUNT(*) AS questions, COUNT(answer) AS answered FROM expert_questions
          WHERE department=? AND created>=? AND created<? AND release=?`)
          .get(who.dept,args[1]*dayMs,(args[2]+1)*dayMs,release)
        return {...stats,...expert,days,release}
      },
      close(){clearInterval(cleanup);db.close()}
    }
  }catch(error){db.close();throw error}
}
