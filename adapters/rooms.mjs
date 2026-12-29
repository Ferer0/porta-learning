import { DatabaseSync } from '../runtime.mjs'
import { denied } from './access.mjs'
import { exact,requireValid as ok,uuid } from '../exchange.mjs'
import { advance,createRoom,seat,summary } from '../room-state.mjs'

// Индекс участников отделён от общих материалов. Заголовок приглашения
// доступен адресату, содержимое работы — только после принятия.
export function createRooms(filename,team){
  if(!team)return {handle:denied,close(){}}
  const db=new DatabaseSync(filename)
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS workroom(
      company TEXT,dept TEXT,id TEXT PRIMARY KEY,seq INTEGER,updated INTEGER,content TEXT);
    CREATE TABLE IF NOT EXISTS workroom_access(
      company TEXT,dept TEXT,person TEXT,room TEXT,card TEXT,PRIMARY KEY(company,dept,person,room));
    CREATE INDEX IF NOT EXISTS room_link ON workroom_access(room);`)
  const people=new Map(team.users.map(x=>[x.id,x.dept]))
  const managers=new Set(team.users.filter(x=>['manager','admin'].includes(x.rights)).map(x=>x.id))
  const query=db.prepare('SELECT seq,content FROM workroom WHERE company=? AND dept=? AND id=?')
  const index=db.prepare('SELECT card FROM workroom_access WHERE company=? AND dept=? AND person=?')
  const membership=db.prepare('SELECT 1 FROM workroom_access WHERE company=? AND dept=? AND person=? AND room=?')
  const update=db.prepare('UPDATE workroom SET seq=?,updated=?,content=? WHERE company=? AND dept=? AND id=? AND seq=?')
  const add=db.prepare('INSERT INTO workroom VALUES(?,?,?,?,?,?)')
  const drop=db.prepare('DELETE FROM workroom_access WHERE company=? AND dept=? AND room=?')
  const entry=db.prepare('INSERT INTO workroom_access VALUES(?,?,?,?,?)')
  const conflict=()=>{throw Error('REVIEW_CONFLICT')}
  function write(r,old){
    const args=[team.company,r.dept,r.id]
    const body=JSON.stringify(r)
    db.exec('BEGIN IMMEDIATE')
    try{
      if(!old)add.run(...args,r.seq,r.updated,body)
      else if(!update.run(r.seq,r.updated,body,...args,old.seq).changes)conflict()
      drop.run(...args)
      for(const uid of [...r.members,...r.invited]){
        entry.run(team.company,r.dept,uid,r.id,JSON.stringify(summary(r,uid)))
      }
      db.exec('COMMIT')
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  function handle(who,data){
    const {company,dept,owner}=who
    const allowed=id=>people.get(id)===dept
    if(who.demo||company!==team.company||!allowed(owner)||data?.dept!==dept)denied()
    const {op,id,seq}=data
    const shape=(...keys)=>exact(data,['dept','op',...keys])
    const scope=[company,dept,owner]
    if(op==='list'){
      shape()
      return {people:[...people.keys()].filter(allowed),cards:index.all(...scope).map(v=>JSON.parse(v.card)).sort((a,b)=>b.updated-a.updated)}
    }
    if(op==='create'){
      shape('input')
      const r=createRoom(owner,dept,data.input,allowed)
      ok(index.all(...scope).filter(x=>JSON.parse(x.card).owner===owner).length<120)
      write(r)
      return r
    }
    if(op==='read')shape('id','seq')
    else {ok(op==='change');shape('id','seq','action','input')}
    ok(uuid(id)&&Number.isSafeInteger(seq)&&seq>=0)
    if(!membership.get(...scope,id))denied()
    const record=query.get(company,dept,id)
    if(!record)denied()
    const r=JSON.parse(record.content)
    if(op==='read'){
      if(seat(r,owner)!=='active')denied()
      return r.seq===seq?{unchanged:true}:r
    }
    if(seq!==r.seq)conflict()
    // Если редактор ещё в отделе, одного статуса создателя недостаточно.
    if(data.action==='recover'&&allowed(r.editor)&&!managers.has(owner))denied()
    const next=advance(r,owner,data.action,data.input,allowed)
    write(next,r)
    return seat(next,owner)==='active'?next:{left:true}
  }
  return {handle,close:()=>db.close()}
}
