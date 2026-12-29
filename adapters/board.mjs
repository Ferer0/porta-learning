import {offerFor,changeReview,canMark} from '../catalog-rules.mjs'
import { DatabaseSync } from '../runtime.mjs'
import { randomUUID } from '../runtime.mjs'
import { riskReason } from '../privacy.mjs'
import { skillsList,sections,obstacles,trends } from '../team-rules.mjs'
import { denied } from './access.mjs'

const requireValid=ok=>{if(!ok)throw new TypeError('INVALID_BOARD')}
function clean(v,max=160){
 requireValid(typeof v==='string'&&v.trim().length>0&&v.length<=max&&!riskReason(v)&&!/[<>\p{Cf}]/u.test(v))
 return v.trim()
}
const demoUsers=['student','colleague','lead','admin'].map(id=>({id,rights:({lead:'manager',admin:'admin'})[id]||'employee'}))
export function createBoard(filename,team){
 const db=new DatabaseSync(filename)
 db.exec(`CREATE TABLE IF NOT EXISTS hm_board (tenant TEXT, id TEXT, body TEXT NOT NULL, PRIMARY KEY (tenant,id));
 CREATE TABLE IF NOT EXISTS hm_memo_checks (tenant TEXT,dept TEXT,source TEXT,body TEXT NOT NULL, PRIMARY KEY (tenant,dept,source));
 CREATE TABLE IF NOT EXISTS hm_volunteers (tenant TEXT, actor TEXT, body TEXT NOT NULL, PRIMARY KEY (tenant,actor));
 CREATE TABLE IF NOT EXISTS hm_signals (tenant TEXT, department TEXT, actor TEXT, section TEXT, kind TEXT, at INTEGER);
 CREATE INDEX IF NOT EXISTS hm_signals_period ON hm_signals(tenant,department,at)`)
 function execute(account,who,q,records){
  const demo=!team
  if(!demo&&!account)denied()
  const users=demo?demoUsers:team.users
  const user=users.find(u=>u.id===(demo?(q.as||'student'):account.id))
  if(!user||(!demo&&q.as))denied()
  const {id,rights}=user, admin=rights==='admin',lead=admin||rights==='manager'
  const tenant=demo?'sample':team.company
  // Отметки о сверке отделены от текста, поиска и публикации памяток.
  if(['memo-info','memo-flag','memo-verify'].includes(q.action)){
   const dept=who.dept
   if(!records||(!demo&&dept!==user.dept)||!records.published(dept).some(x=>x.id===q.id&&x.dept===dept&&x.status==='published'))denied()
   const row=db.prepare('SELECT body FROM hm_memo_checks WHERE tenant=? AND dept=? AND source=?').get(tenant,dept,q.id)
   const review=row?JSON.parse(row.body):{}
   if(q.action==='memo-info')return {review}
   const verify=q.action==='memo-verify'
   if(q.confirmed!==true||verify&&(!who.expert||!demo&&rights!=='expert'))denied()
   const updated=changeReview({kind:'lesson',author:id,review},{...q,action:verify?'verify':'flag',version:q.id.slice(-8)},id,Date.now())
   db.prepare('INSERT OR REPLACE INTO hm_memo_checks VALUES(?,?,?,?)').run(tenant,dept,q.id,JSON.stringify(updated))
   return {review:updated}
  }
  const canSee=p=>p.author===id||p.to.includes(id)
  const list=()=>db.prepare('SELECT body FROM hm_board WHERE tenant=? ORDER BY rowid DESC').all(tenant).map(r=>JSON.parse(r.body))
  const rows=list()
  const p=rows.find(p=>p.id===q.id&&canSee(p))
  const now=Date.now()
  if(q.action==='signal'||q.action==='trends'){
   requireValid([7,30,90].includes(q.days))
   if(q.action==='signal'){
    requireValid(Object.hasOwn(sections,q.section)&&Object.hasOwn(obstacles,q.kind)&&q.confirmed===true)
    db.prepare('INSERT INTO hm_signals VALUES(?,?,?,?,?,?)').run(tenant,who.dept,id,q.section,q.kind,now)
   }
   const data=db.prepare('SELECT actor,section,kind,at FROM hm_signals WHERE tenant=? AND department=? AND at>=?').all(tenant,who.dept,now-q.days*86400000)
   return trends(data.filter(x=>lead||x.actor===id),q.days,now)
  }
  if(q.action==='volunteer'||q.action==='unlist'){
   if(q.confirmed!==true)denied()
   if(q.action==='volunteer'){
    const card=offerFor(id,q.values,now)
    db.prepare('INSERT OR REPLACE INTO hm_volunteers VALUES(?,?,?)').run(tenant,id,JSON.stringify(card))
   }else db.prepare('DELETE FROM hm_volunteers WHERE tenant=? AND actor=?').run(tenant,id)
  }else if(q.action==='publish'){
   const k=q.kind
   requireValid(['project','lesson','brief','help','skill'].includes(k)&&q.confirmed===true)
   if((k==='brief'&&!admin)||(['help','skill'].includes(k)&&!lead))denied()
   const targeted=['brief','skill'].includes(k)
   const to=targeted?q.to:users.map(u=>u.id)
   requireValid(Array.isArray(to)&&to.length&&to.every(v=>users.some(u=>u.id===v)))
   const rec={id:randomUUID(),kind:k,title:clean(q.title),body:clean(q.body,8000),author:id,at:now,to:[...new Set(to)],status:{}}
   if(targeted){
    rec.expect=clean(q.expect,500)
    requireValid([0,1,3,7].includes(q.interval))
    rec.interval=q.interval
    if(q.due){requireValid(/^\d{4}-\d\d-\d\d$/.test(q.due)&&Number.isFinite(Date.parse(q.due)));rec.due=q.due}
   }
   if(k==='help'){
    requireValid(Array.isArray(q.tags)&&q.tags.length>0&&q.tags.every(t=>skillsList.includes(t))&&[1,2,3].includes(q.level))
    rec.tags=[...new Set(q.tags)];rec.level=q.level
   }
   if(k==='lesson'){rec.expect=clean(q.expect,500);rec.pending=!admin}
   db.prepare('INSERT INTO hm_board VALUES(?,?,?)').run(tenant,rec.id,JSON.stringify(rec))
  }else if(q.action!=='list'){
   if(!p)denied()
   const status=p.status[id]||{}
   if(q.action==='flag'||q.action==='verify'){
    if(!canMark(p)||q.confirmed!==true||q.action==='verify'&&p.author!==id)denied()
    p.review=changeReview(p,q,id,now)
   }else if(q.action==='approve'&&p.kind==='lesson'&&admin)p.pending=false
   else if(q.action==='accept'&&p.kind==='help'&&p.author===id){
    if(p.task||!p.status[q.member]?.when)denied()
    p.task={responsible:q.member,creator:id,observer:id,when:p.status[q.member].when}
   }else if(p.kind==='help'&&id!==p.author&&!p.task&&!status.when){
    if(q.action==='hide')p.status[id]={hidden:true}
    else if(q.action==='respond'){
     if(!p.tags.every(t=>[1,2,3].includes(q.levels?.[t])&&q.levels[t]>=p.level)||q.confirmed!==true)denied()
     p.status[id]={when:clean(q.when,100),free:q.free===true,levels:p.tags.map(t=>q.levels[t]),at:now}
    }else denied()
   }else if(['brief','skill'].includes(p.kind)&&p.to.includes(id)&&!status.done){
    if(q.action==='start'||q.action==='read')p.status[id]={...status,started:status.started||now,seen:now}
    else if(q.action==='finish'&&status.started&&q.confirmed===true)p.status[id]={...status,done:now}
    else denied()
   }else denied()
   db.prepare('UPDATE hm_board SET body=? WHERE tenant=? AND id=?').run(JSON.stringify(p),tenant,p.id)
  }
  const volunteers=db.prepare('SELECT actor,body FROM hm_volunteers WHERE tenant=? ORDER BY rowid DESC').all(tenant)
   .filter(x=>users.some(u=>u.id===x.actor)).map(x=>JSON.parse(x.body))
  return {demo,id,admin,lead,volunteers,users:lead?users.map(u=>u.id):[],now,
   rows:list().filter(x=>canSee(x)&&(!x.pending||admin||x.author===id)).map(x=>{
    const {status,to,task,...base}=x
    const mine=status[id]||{}
    const due=to.includes(id)&&['brief','skill'].includes(x.kind)&&!mine.done&&(!mine.seen||x.interval>0&&now-mine.seen>=86400000*x.interval)
    return {...base,mine,assigned:to.includes(id),dueNow:due,closed:!!task,
     ...(x.author===id?{status,to,task}:task?.responsible===id?{task}:{})}
   })}
 }
 return {execute,close:()=>db.close()}
}
