import {inTransaction,fail} from './runtime.mjs'
import {line} from './check.mjs'
const day=86400000
const lessons=[
 [18,15,12,20,'сверка накладной'],
 [37,31,9,15,'отгрузка со склада'],
 [29,21,6,12,'корректировка остатков'],
 [44,32,8,7,'повторная приёмка']
]
export function createCourse({store:db,clock}){
 db.exec('CREATE TABLE IF NOT EXISTS pn_course(owner TEXT PRIMARY KEY,doc TEXT NOT NULL) STRICT')
 return (a,b)=>inTransaction(db,()=>{
  const now=clock()
  const r=JSON.parse(db.prepare('SELECT doc FROM pn_course WHERE owner=?').get(a.id)?.doc||'null')||{v:0,round:0,stage:'start',help:false,level:'',history:[]}
  const current=()=>lessons[r.round%lessons.length]
  if(b.action!=='read'){
   if(b.v!==r.v)throw fail(409,'Шаг уже изменился. Обновите маршрут.')
   if(b.action==='start'&&r.stage==='start'){
    if(!['fixed','bound','missing'].includes(b.probe))throw fail(422,'Выберите запрос')
    r.level=b.probe==='bound'?'ready':'basic';r.stage='try';r.started=now
   }else if(b.action==='hint'&&r.stage==='try'&&!r.help)r.help=true
   else if(b.action==='again'&&['review','guided','later','done'].includes(r.stage)){
    if(r.stage==='later'&&now<r.due)throw fail(409,'Срок независимой проверки ещё не наступил')
    if(['guided','later','done'].includes(r.stage))r.round++
    if(r.stage==='later')r.transfer=true
    if(r.stage==='done')r.transfer=false
    r.stage='try';r.help=false
   }else if(b.action==='attempt'&&r.stage==='try'){
    const [plan,actual,qty,limit]=current()
    const result=line(b.result,90,true),offer=line(b.offer,120,true),claim=line(b.claim,100,true)
    const clean=x=>x.toLowerCase().replace(/\s+/gu,'').replace(/−/g,'-').replace(/\.$/,'')
    const reasons=[]
    if(clean(result)!==plan+'-'+actual+'='+(plan-actual))reasons.push('Количество. Нужно вычесть фактическое количество из ожидаемого и проверить равенство.')
    if(!new RegExp('^'+qty+'пар(?:ы|а)?[,]?скидкадо'+limit+'%$').test(clean(offer)))reasons.push('Предложение. Проверьте число пар, единицы и верхнюю границу скидки. Дополнительные свойства требуют источника.')
    if(clean(claim)!=='уточнить')reasons.push('Гарантия. Если в источнике нет сведений, нужно запросить подтверждение.')
    const pass=!reasons.length
    const n=r.v+1
    r.history.push({n,round:r.round,task:current(),at:now,help:r.help,result,offer,claim,reasons,pass,transfer:!!r.transfer})
    r.stage=!pass?'review':r.help?'guided':r.transfer?'done':'later'
    if(r.stage==='later')r.due=now+7*day
    if(r.stage==='done')r.completed=now
   }else throw fail(409,'Недоступное действие для текущего шага')
   r.v++
   db.prepare('INSERT INTO pn_course VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET doc=excluded.doc').run(a.id,JSON.stringify(r))
  }
  return {...r,now,task:current(),history:r.history.slice(-60)}
 })
}
