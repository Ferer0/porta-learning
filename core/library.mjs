import {randomUUID} from '../runtime.mjs'
import {fail,inTransaction,canRead} from './runtime.mjs'
import {line,choice,safeLink} from './check.mjs'
export function createLibrary({store:db,clock,people}){
 db.exec(`CREATE TABLE IF NOT EXISTS pn_books(id TEXT,v INTEGER,content TEXT NOT NULL,PRIMARY KEY(id,v)) STRICT;
 CREATE TABLE IF NOT EXISTS pn_pubs(id TEXT PRIMARY KEY,live INTEGER,head INTEGER,revoked INTEGER) STRICT;
 CREATE TABLE IF NOT EXISTS pn_reviews(id TEXT, v INTEGER, actor TEXT, event TEXT, at INTEGER) STRICT;`)
 const item=(id,v)=>JSON.parse(db.prepare('SELECT content FROM pn_books WHERE id=? AND v=?').get(id,v)?.content||'null')
 return (a,b)=>inTransaction(db,()=>{
  const now=clock()
  const all=db.prepare('SELECT * FROM pn_pubs ORDER BY rowid DESC').all()
  const reviewer=x=>a.rights==='admin'||x.visibility==='team'&&a.dept===x.dept&&['expert','manager'].includes(a.rights)
  if(b.action==='list'){
   const term=line(b.term).toLowerCase(),rows=[]
   for(const p of all){
    if(p.revoked)continue
    for(const v of new Set([p.head,p.live])){
     if(!v)continue
     const x=item(p.id,v),mine=x.owner===a.id,live=p.live===v,review=reviewer(x)
     if(!mine&&!(live&&canRead(a,x))&&!(review&&!live&&x.visibility!=='private'))continue
     if(![x.title,x.excerpt,x.edition,x.service].join(' ').toLowerCase().includes(term))continue
     const event=db.prepare("SELECT actor,at FROM pn_reviews WHERE id=? AND v=? AND event='approve' ORDER BY rowid DESC LIMIT 1").get(x.id,v)
     rows.push({...x,review:event||null,live,editable:mine&&p.head===v,canRevoke:mine||a.rights==='admin'&&x.visibility!=='private',canApprove:!live&&review&&!mine})
    }
   }
   return {rows,now}
  }
  const p=all.find(x=>x.id===b.id&&!x.revoked),old=p&&item(p.id,p.head)
  if(b.id&&!p)throw fail(404,'Материал недоступен')
  const event=(id,v,act)=>db.prepare('INSERT INTO pn_reviews VALUES(?,?,?,?,?)').run(id,v,a.id,act,now)
  if(b.action==='save'){
    if(old&&old.owner!==a.id)throw fail(403,'Редактирует владелец')
    if(old&&p.head!==Number(b.v))throw fail(409,'Версия уже обновлена')
    const x={id:b.id||randomUUID(),v:(p?.head||0)+1,owner:a.id,dept:a.dept,at:now,kind:choice(b.kind,['book','change']),
      title:line(b.title,130,true),service:line(b.service,140,true),edition:line(b.edition,80,true),
      link:safeLink(b.link),excerpt:line(b.excerpt,4000,true),visibility:choice(b.visibility,['private','team','company'])}
    if(old&&(old.visibility!==x.visibility||old.kind!==x.kind))throw fail(422,'Для другой аудитории отзовите материал и создайте отдельную запись')
    db.prepare('INSERT INTO pn_books VALUES(?,?,?)').run(x.id,x.v,JSON.stringify(x))
    const local=x.visibility==='private'
    db.prepare('INSERT INTO pn_pubs VALUES(?,?,?,0) ON CONFLICT(id) DO UPDATE SET head=excluded.head,live=excluded.live').run(x.id,local?x.v:p?.live||0,x.v)
    event(x.id,x.v,'save')
    return {id:x.id,v:x.v}
  }
  if(!old)throw fail(404,'Материал недоступен')
  if(b.action==='approve'&&reviewer(old)&&old.owner!==a.id&&old.visibility!=='private'){
    if(p.head!==Number(b.v)||p.live===p.head)throw fail(409,'Состояние уже изменилось')
    db.prepare('UPDATE pn_pubs SET live=head WHERE id=?').run(p.id)
  }else if(b.action==='revoke'&&(old.owner===a.id||a.rights==='admin'&&old.visibility!=='private')){
    if(Number(b.v)!==p.head&&Number(b.v)!==p.live)throw fail(409,'Обновите список')
    db.prepare('UPDATE pn_pubs SET live=NULL,revoked=1 WHERE id=?').run(p.id)
  }else throw fail(403,'Действие недоступно')
  event(p.id,p.head,b.action)
  return {ok:true}
 })
}
