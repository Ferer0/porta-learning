import { DatabaseSync } from '../runtime.mjs'
import { randomInt } from '../runtime.mjs'
import { denied } from './access.mjs'
import { findDept } from '../mentor.mjs'
import { command, readBook, reportRows, recent, objections, score, passed } from '../proof-book.mjs'
import { exercise } from '../proof-tasks.mjs'

const invalid=()=>{throw new TypeError('INVALID_SKILL_ACTION')}
export function createProof(filename,team,clock=Date.now){
 if(!team)return {handle:denied,close(){}}
 const db=new DatabaseSync(filename)
 db.exec(`CREATE TABLE IF NOT EXISTS skill_proof(
  company TEXT NOT NULL, dept TEXT NOT NULL, owner TEXT NOT NULL, role TEXT NOT NULL, book TEXT NOT NULL,
  PRIMARY KEY(company,dept,owner,role)
 )`)
 const read=db.prepare('SELECT book FROM skill_proof WHERE company=? AND dept=? AND owner=? AND role=?')
 const write=db.prepare(`INSERT INTO skill_proof(company,dept,owner,role,book) VALUES(?,?,?,?,?)
  ON CONFLICT(company,dept,owner,role) DO UPDATE SET book=excluded.book`)
 const list=db.prepare('SELECT owner,role,book FROM skill_proof WHERE company=? AND dept=? ORDER BY owner,role')
 const roster=new Map(team.users.map(x=>[x.id,x.dept]))
 // Отдельная таблица позволяет открывать прежние журналы без миграции результатов.
 db.exec(`CREATE TABLE IF NOT EXISTS skill_appeal(
  id INTEGER PRIMARY KEY,company TEXT NOT NULL,dept TEXT NOT NULL,owner TEXT NOT NULL,role TEXT NOT NULL,
  round INTEGER NOT NULL,skill TEXT NOT NULL,reason TEXT NOT NULL,at INTEGER NOT NULL,
  decision TEXT NOT NULL DEFAULT 'pending',reviewed INTEGER, UNIQUE(company,dept,owner,role,round))`)
 // Снимок хранится независимо от сокращаемой истории. Исходный текст
 // сотрудника не сохраняется. Проверяющий получает только протокол критериев.
 db.exec(`CREATE TABLE IF NOT EXISTS skill_review_records(
  appeal INTEGER PRIMARY KEY, evidence TEXT NOT NULL, reviewer TEXT, assignment TEXT)`)
 const mine=db.prepare('SELECT * FROM skill_appeal WHERE company=? AND dept=? AND owner=? AND role=? ORDER BY id DESC')
 const queue=db.prepare('SELECT * FROM skill_appeal WHERE company=? AND dept=? ORDER BY id DESC')
 const lookup=db.prepare('SELECT * FROM skill_appeal WHERE company=? AND dept=? AND id=?')
 const record=db.prepare('SELECT * FROM skill_review_records WHERE appeal=?')
 const snapshot=db.prepare('INSERT OR IGNORE INTO skill_review_records(appeal,evidence) VALUES(?,?)')
 const reviewer=db.prepare('UPDATE skill_review_records SET reviewer=? WHERE appeal=?')
 const save=db.prepare('UPDATE skill_review_records SET assignment=? WHERE appeal=?')
 const protocol=row=>({round:row.round,at:row.at,score:score(row),tokens:row.tokens,assisted:row.assisted,misses:row.misses})
 const ownerBook=x=>readBook(read.get(x.company,x.dept,x.owner,x.role)?.book)
 const original=x=>recent(ownerBook(x)).find(r=>r.round===x.round&&r.skill===x.skill)
 function details(x){
  const saved=record.get(x.id),source=saved?JSON.parse(saved.evidence):original(x)
  const {company,dept,...item}=x
  return {...item,evidence:source?protocol(source):null,reviewer:saved?.reviewer||'',assignment:saved?.assignment?JSON.parse(saved.assignment):null}
 }
 const own=id=>mine.all(...id).map(details)
 const conflict=()=>{throw Error('REVIEW_CONFLICT')}
 const file=db.prepare('INSERT OR IGNORE INTO skill_appeal(company,dept,owner,role,round,skill,reason,at) VALUES (?,?,?,?,?,?,?,?)')
 const resolve=db.prepare("UPDATE skill_appeal SET decision=?, reviewed=? WHERE company=? AND dept=? AND owner<>? AND id=? AND decision='pending'")
 function handle(who,data){
  const {company,dept,owner}=who
  if(who.demo||team.company!==company||roster.get(owner)!==dept)denied()
  const {dept:scope,role,...request}=data
  if(scope!==dept||!findDept(dept)?.roles.includes(role))invalid()
  const now=clock()
  const allowed=who.report&&team.users.some(x=>x.id===owner&&x.dept===dept&&['manager','admin'].includes(x.rights))
  if(request.action==='report'){
   if(!allowed)denied()
   if(Object.keys(request).length!==1)invalid()
   const members=team.users.filter(x=>x.dept===dept&&x.rights==='employee').map(x=>x.id)
   const people=[]
   for(const item of list.iterate(company,dept)){
    if(roster.get(item.owner)!==dept)continue
    const rows=reportRows(readBook(item.book),now)
    if(rows.length)people.push({id:item.owner,role:item.role,rows})
   }
   const records=queue.all(company,dept).filter(x=>roster.get(x.owner)===dept).map(details)
   return {now,people,members,appeals:records.filter(x=>x.decision==='pending'),decisions:records.filter(x=>x.decision!=='pending')}
  }
  const id=[company,dept,owner,role]
  if(request.action==='read'){
   if(Object.keys(request).length!==1)invalid()
   return {now,book:readBook(read.get(...id)?.book),appeals:own(id)}
  }
  if(request.confirmed!==true)denied()
  const {confirmed,...op}=request
  db.exec('BEGIN IMMEDIATE')
  try{
   if(op.action==='resolve'||op.action==='assign-repeat'){
    if(!allowed)denied()
    if(Object.keys(op).length!==3||!Number.isSafeInteger(op.id))invalid()
    const item=lookup.get(company,dept,op.id)
    if(!item||item.owner===owner||roster.get(item.owner)!==dept)denied()
    if(!record.get(op.id)){
     const entry=original(item)
     if(!entry)conflict()
     snapshot.run(item.id,JSON.stringify(entry))
    }
    if(op.action==='resolve'){
     if(!['agree','repeat'].includes(op.decision))invalid()
     if(!resolve.run(op.decision,now,company,dept,owner,op.id).changes)conflict()
     reviewer.run(owner,item.id)
    }else{
     if(![1,3,7].includes(op.days))invalid()
     if(item.decision!=='repeat')conflict()
     const previous=details(item).assignment
     if(previous&&(previous.days!==op.days||previous.by!==owner))conflict()
     if(!previous)save.run(JSON.stringify({id:item.id,by:owner,at:now,days:op.days,due:now+op.days*86400000,
       status:'assigned',activeRound:null,results:[]}),item.id)
    }
    const assignment=details(item).assignment
    db.exec('COMMIT')
    return {now,ok:true,...(assignment?{assignment}:{})}
   }
   let book=readBook(read.get(...id)?.book)
   if(op.action==='contest'){
    const entry=recent(book).find(r=>r.round===op.round)
    if(Object.keys(op).length!==4||!entry||!entry.misses.length||op.serial!==book.serial||typeof op.reason!=='string'||!Object.hasOwn(objections,op.reason))invalid()
    const added=file.run(...id,entry.round,entry.skill,op.reason,now)
    if(!added.changes)conflict()
    snapshot.run(added.lastInsertRowid,JSON.stringify(entry))
   }else if(op.action==='take-repeat'){
    if(Object.keys(op).length!==3||!Number.isSafeInteger(op.id)||!Number.isSafeInteger(op.serial))invalid()
    const item=lookup.get(company,dept,op.id)
    if(!item||item.owner!==owner||item.role!==role)denied()
    const task=details(item).assignment
    if(!task||!['assigned','retry'].includes(task.status)||book.active)conflict()
    const prior=exercise(dept,JSON.parse(record.get(item.id).evidence))
    const previous=book.rows[item.skill]?.history.at(-1)
    const last=previous&&exercise(dept,previous)
    let distinct=false
    for(let i=0;i<32&&!distinct;i++){
     const next=command(book,dept,{action:'start',serial:op.serial,skill:item.skill},now,()=>randomInt(1,1000000001))
     const variant=exercise(dept,next.active)
     distinct=[prior,last].every(old=>!old||variant.answer!==old.answer&&variant.changed!==old.changed)
     if(distinct)book=next
    }
    if(!distinct)conflict()
    task.status='active';task.activeRound=book.active.round
    save.run(JSON.stringify(task),item.id)
    write.run(...id,JSON.stringify(book))
   }else{
    const before=book.active
    book=command(book,dept,op,now,()=>randomInt(1,1000000001))
    if(before&&!book.active){
     const link=own(id).find(x=>x.assignment?.activeRound===before.round)
     if(link){
      const task=link.assignment
      task.activeRound=null
      if(op.action==='submit'){
       const entry=book.rows[before.skill].history.at(-1)
       task.results.push(protocol(entry))
       task.status=passed(entry)?'passed':'retry'
      }else task.status=task.results.length?'retry':'assigned'
      save.run(JSON.stringify(task),link.id)
     }
    }
    write.run(...id,JSON.stringify(book))
   }
   const appeals=own(id)
   db.exec('COMMIT')
   return {book,now,appeals}
  }catch(err){
   db.exec('ROLLBACK')
   throw err
  }
 }
 return {handle,close:()=>db.close()}
}
