import { DatabaseSync } from '../runtime.mjs'
import { randomUUID } from '../runtime.mjs'
import { denied } from './access.mjs'
import { exact, invitation, publicExchange, requireValid, transition, uuid } from '../exchange.mjs'
import { checkEvent, checkFix, totals, day } from '../field-log.mjs'

export function createField(filename,team){
  if(!team)return {handle:denied,close(){}}
  const db=new DatabaseSync(filename)
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS field_exchange(
      company TEXT,dept TEXT,id TEXT PRIMARY KEY,src TEXT,dest TEXT,ts INTEGER,version INTEGER,body TEXT);
    CREATE INDEX IF NOT EXISTS field_by_dept ON field_exchange(company,dept,ts);
    CREATE TABLE IF NOT EXISTS field_event(
      company TEXT,dept TEXT,owner TEXT,id TEXT,ts INTEGER,level TEXT,subject TEXT,PRIMARY KEY(company,dept,owner,id));
    CREATE INDEX IF NOT EXISTS field_period ON field_event(company,dept,ts);
    CREATE TABLE IF NOT EXISTS field_fix(
      company TEXT,dept TEXT,subject TEXT,version INTEGER,body TEXT,PRIMARY KEY(company,dept,subject));`)
  let lastCleanup=0
  function cleanup(now){
    if(now-lastCleanup<3600000)return
    for(const table of ['field_exchange','field_event'])db.prepare('DELETE FROM '+table+' WHERE company=? AND ts<?').run(team.company,now-30*day)
    lastCleanup=now
  }
  const people=new Map(team.users.map(({id,dept,rights})=>[id,{id,dept,rights}]))
  function handle(who,data){
    const {company,dept,owner}=who,me=people.get(owner)
    if(who.demo||company!==team.company||me?.dept!==dept)denied()
    const {op}=data,now=Date.now()
    cleanup(now)
    const scope=[company,dept]
    const shape=(...keys)=>exact(data,['dept','op',...keys])
    const match=id=>people.get(id)?.dept===dept
    const allowed=r=>match(r.from)&&match(r.to)&&(r.kind!=='observe'||people.get(r.to).rights==='expert')
    const view=row=>publicExchange(row,owner)
    const conflict=()=>{throw Error('REVIEW_CONFLICT')}
    function report(){
      if(!['manager','admin'].includes(me.rights))denied()
      const events=db.prepare('SELECT owner,ts AS time,level,subject FROM field_event WHERE company=? AND dept=? AND ts>=?').all(...scope,now-30*day)
      const changes=db.prepare('SELECT body FROM field_fix WHERE company=? AND dept=?').all(...scope).map(r=>JSON.parse(r.body))
      return totals(events,changes,true,now)
    }
    switch(op){
      case 'list':{
        shape()
        const users=[...people.values()].filter(p=>p.dept===dept&&p.id!==owner).map(p=>({id:p.id,observer:p.rights==='expert'}))
        const rows=db.prepare(`SELECT body FROM field_exchange WHERE company=? AND dept=? AND (src=? OR dest=?)
          AND ts>=? ORDER BY ts DESC`).all(...scope,owner,owner,now-30*day).map(r=>JSON.parse(r.body)).filter(allowed)
        return {users,rows:rows.map(view)}
      }
      case 'create':{
        shape('kind','payload','to')
        const {kind,to}=data
        if(owner===to||!allowed({from:owner,to,kind}))denied()
        const row={from:owner,to,kind,id:randomUUID(),version:1,stage:'offered',payload:invitation(kind,data.payload),time:now}
        const n=db.prepare('SELECT count(*) AS n FROM field_exchange WHERE company=? AND dept=? AND src=? AND ts>?').get(...scope,owner,now-day)
        requireValid(n.n<60)
        db.prepare('INSERT INTO field_exchange VALUES(?,?,?,?,?,?,?,?)').run(...scope,row.id,owner,to,now,1,JSON.stringify(row))
        return view(row)
      }
      case 'move':{
        shape('id','version','action','input')
        const {id,version,action,input}=data
        requireValid(uuid(id)&&Number.isSafeInteger(version))
        const r=db.prepare('SELECT body FROM field_exchange WHERE company=? AND dept=? AND id=? AND (src=? OR dest=?) AND ts>=?').get(...scope,id,owner,owner,now-30*day)
        if(!r)denied()
        const row=JSON.parse(r.body)
        if(!allowed(row))denied()
        if(version!==row.version)conflict()
        const next={...transition(row,owner,action,input),time:now}
        const update=db.prepare('UPDATE field_exchange SET version=?,ts=?,body=? WHERE company=? AND dept=? AND id=? AND version=?')
        if(!update.run(next.version,now,JSON.stringify(next),...scope,id,version).changes)conflict()
        return view(next)
      }
      case 'record':{
        shape('event')
        const ev=checkEvent(data.event)
        const cap=db.prepare('SELECT count(*) AS n FROM field_event WHERE company=? AND dept=? AND owner=? AND ts>?').get(...scope,owner,now-day)
        requireValid(cap.n<1500)
        db.prepare('INSERT OR IGNORE INTO field_event VALUES(?,?,?,?,?,?,?)').run(...scope,owner,ev.id,now,ev.level,ev.subject)
        return {ok:true}
      }
      case 'report':shape();return report()
      case 'fix':{
        shape('fix')
        if(!['manager','admin'].includes(me.rights))denied()
        const f=checkFix(data.fix)
        const signal=report().signals.find(r=>r.subject===f.subject)
        if(!signal||f.version!==(signal.fix?.version||0))conflict()
        const same=f.state==='closed'&&signal.fix?.state==='testing'
        const next={...f,version:f.version+1,time:same?signal.fix.time:now}
        const stmt=db.prepare(`INSERT INTO field_fix VALUES(?,?,?,?,?) ON CONFLICT(company,dept,subject)
          DO UPDATE SET version=excluded.version,body=excluded.body WHERE field_fix.version=?`)
        if(!stmt.run(...scope,f.subject,next.version,JSON.stringify(next),f.version).changes)conflict()
        return report()
      }
      default:throw new TypeError('INVALID_OP')
    }
  }
  return {handle,close:()=>db.close()}
}
