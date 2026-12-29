import {randomUUID} from '../runtime.mjs'
import {fail,inTransaction,manages,planRate} from './runtime.mjs'
import {line,choice,day,today,number} from './check.mjs'
const keyOf=x=>x.toLocaleLowerCase('ru').replace(/\s+/g,' ')
export function createJournal({store:db,people,clock}){
 db.exec(`CREATE TABLE IF NOT EXISTS pn_journal(id TEXT,owner TEXT NOT NULL, k TEXT NOT NULL, v INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(id,v)) STRICT;
 CREATE INDEX IF NOT EXISTS pn_records ON pn_journal(owner,k,v);`)
 const current=()=>db.prepare('SELECT body FROM pn_journal j WHERE v=(SELECT max(v) FROM pn_journal WHERE id=j.id) ORDER BY rowid DESC').all().map(r=>JSON.parse(r.body))
 const pick=(actor,x)=>x.owner===actor.id||x.share&&manages(actor,people.find(p=>p.id===x.owner)||{})
 return (a,b)=>inTransaction(db,()=>{
  const all=current(),now=clock(),date=today(now)
  if(b.action==='save'){
   const k=line(b.key,90,true),old=all.find(x=>x.owner===a.id&&(b.id?x.id===b.id:keyOf(x.key)===keyOf(k)))
   if(b.id&&!old)throw fail(404,'Запись недоступна')
   if(old&&old.v!==Number(b.v))throw fail(409,'Такая работа уже есть. Откройте её и добавьте источники к тому же результату.')
   if(old&&keyOf(old.key)!==keyOf(k))throw fail(409,'Код результата нельзя менять')
   const r={id:old?.id||randomUUID(),owner:a.id,dept:a.dept,key:k,v:(old?.v||0)+1,at:now,
    source:choice(b.source,['portal','bitrix','loose']),task:line(b.task,90,b.source!=='loose'),project:line(b.project,160),
    date:day(b.date),due:b.due?day(b.due):'',target:number(b.target),actual:number(b.actual),unit:line(b.unit,40,true),
    outcome:line(b.outcome,400,true),result:line(b.result,1200),blocker:line(b.blocker,400),next:line(b.next,400),
    refs:[...new Set(line(b.refs,1200).split('\n').map(x=>x.trim()).filter(Boolean))],
    status:choice(b.status,['planned','working','waiting','accepted']),share:b.share===true}
   if(r.status==='accepted'&&(!r.result||!r.refs.length))throw fail(422,'Для принятого результата нужны факт и ссылка или номер подтверждения')
   if(r.source==='loose'&&r.task)throw fail(422,'Для работы с номером выберите задачу портала или Bitrix24')
   db.prepare('INSERT INTO pn_journal VALUES(?,?,?,?,?)').run(r.id,a.id,keyOf(k),r.v,JSON.stringify(r))
   return {id:r.id,v:r.v}
  }
  if(b.action==='history'){
   if(!all.some(x=>x.id===b.id&&x.owner===a.id))throw fail(403,'История доступна автору')
   return {versions:db.prepare('SELECT body FROM pn_journal WHERE id=? ORDER BY v DESC').all(b.id).map(r=>JSON.parse(r.body))}
  }
  if(b.action!=='list')throw fail(400,'Неизвестная операция')
  const from=b.from?day(b.from):'0001-01-01',to=b.to?day(b.to):'9999-12-31'
  if(from>to)throw fail(422,'Начало позже конца периода')
  const rows=all.filter(x=>pick(a,x)&&x.date>=from&&x.date<=to&&(!b.owner||b.owner===x.owner)&&(!b.dept||x.dept===b.dept)&&(!b.term||JSON.stringify([x.outcome,x.project,x.refs,x.task]).toLowerCase().includes(line(b.term).toLowerCase())))
    .map(x=>({...x,rate:x.status==='accepted'?planRate(x.target,x.actual):null}))
  const alerts=[],threshold=Math.min(30,number(b.days??1))
  for(const x of all.filter(x=>x.owner===a.id&&x.status!=='accepted')){
    const delta=x.due?(Date.parse(x.due)-Date.parse(date))/86400000:Infinity
    const reasons=[delta<0?'Просрочено':delta<=threshold?'Близкий срок':'',x.status==='waiting'?'Ожидается ответ':''].filter(Boolean)
    if(reasons.length)alerts.push({id:x.id+'-'+x.v,key:x.key,label:reasons.join(' · '),due:x.due})
  }
  const totals=new Map()
  for(const x of rows){
   const sum=totals.get(x.unit)||{unit:x.unit,target:0,actual:0,count:0,unplanned:0}
   if(x.target>0){sum.target+=x.target;if(x.status==='accepted')sum.actual+=x.actual}
   else sum.unplanned++
   sum.count++
   totals.set(x.unit,sum)
  }
  return {date,rows,alerts,totals:[...totals.values()].map(t=>({...t,rate:planRate(t.target,t.actual)}))}
 })
}
