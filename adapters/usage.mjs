import { AsyncLocalStorage } from '../runtime.mjs'
import { createHash } from '../runtime.mjs'
import { DatabaseSync } from '../runtime.mjs'
import { findDept } from '../mentor.mjs'

const dayMs=86_400_000
const invalid=()=>{throw new TypeError('INVALID_USAGE')}
const only=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key))
const identity=['dept','role','mode']
const scopes=['total','department','profile']
const validLimit=n=>n===null||Number.isInteger(n)&&n>=0&&n<=99_999
const validRate=n=>n===null||Number.isFinite(n)&&n>0&&n<=1_000_000&&n===Number(n.toFixed(6))

// Старые клиенты без кода браузера образуют один профиль на должность в отделе.
function actor({dept,role,mode},code){
  if(!findDept(dept)?.roles.includes(role)||!['new','pro'].includes(mode))invalid()
  if(code!==undefined&&(typeof code!=='string'||!/^[a-f0-9]{12}$/.test(code)))invalid()
  const profile=code?createHash('sha256').update(JSON.stringify([dept,role,code])).digest('hex').slice(0,12):''
  return {dept,role,profile}
}

const stats=`COUNT(*) calls, COUNT(tokens) measured, COALESCE(SUM(tokens),0) tokens,
  COUNT(*) FILTER (WHERE status='failed') failed, COUNT(*) FILTER (WHERE status='rejected') rejected,
  COUNT(*) FILTER (WHERE status='pending') pending,
  COUNT(*) FILTER (WHERE operation IN ('transcribe','speak')) audio`
const own='dept=:dept AND role=:role AND profile=:profile'
const range='day BETWEEN :start AND :end'

export function createUsage({filename=':memory:',provider}){
  const db=new DatabaseSync(filename,{timeout:1500})
  try{
    db.exec(`
      CREATE TABLE IF NOT EXISTS api_calls (
        id INTEGER PRIMARY KEY, started INTEGER NOT NULL, day INTEGER NOT NULL,
        dept TEXT NOT NULL, role TEXT NOT NULL, profile TEXT NOT NULL,
        operation TEXT NOT NULL CHECK(operation IN ('chat','attachment','brief','brief-step','work-review','transcribe','speak')),
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ok','failed','rejected')),
        tokens INTEGER CHECK(tokens>=0)
      ) STRICT;
      CREATE INDEX IF NOT EXISTS api_by_day ON api_calls(day,dept,role,profile);
      CREATE INDEX IF NOT EXISTS api_by_profile ON api_calls(dept,role,profile,day);
      CREATE TABLE IF NOT EXISTS hm_call_sections(call INTEGER PRIMARY KEY,section TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS api_settings (name TEXT PRIMARY KEY, value REAL NOT NULL) STRICT;
    `)
    const insert=db.prepare('INSERT INTO api_calls(started,day,dept,role,profile,operation) VALUES(?,?,?,?,?,?)')
    const finish=db.prepare('UPDATE api_calls SET status=?,tokens=? WHERE id=?')
    const cancel=db.prepare('DELETE FROM api_calls WHERE id=?')
    const read=db.prepare('SELECT value FROM api_settings WHERE name=?')
    const put=db.prepare('INSERT INTO api_settings VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value')
    const clear=db.prepare('DELETE FROM api_settings WHERE name=?')
    const count=db.prepare(`SELECT COUNT(*) total, COUNT(*) FILTER (WHERE dept=:dept) department,
      COUNT(*) FILTER (WHERE ${own}) profile FROM api_calls WHERE day=:day`)
    const totals=filter=>db.prepare(`SELECT ${stats} FROM api_calls WHERE ${range} ${filter}`)
    const journal=filter=>db.prepare(`SELECT started,dept,role,profile,operation,status,tokens,(SELECT section FROM hm_call_sections WHERE call=api_calls.id) section FROM api_calls
      WHERE ${range} ${filter} ORDER BY id DESC LIMIT 25`)
    const allTotals=totals(''),ownTotals=totals('AND '+own)
    const allCalls=journal(''),ownCalls=journal('AND '+own)
    const departments=db.prepare(`SELECT dept,${stats} FROM api_calls WHERE ${range} GROUP BY dept ORDER BY calls DESC,dept`)
    const profiles=db.prepare(`SELECT dept,role,profile,${stats} FROM api_calls WHERE ${range}
      GROUP BY dept,role,profile ORDER BY calls DESC,dept,role,profile LIMIT 101`)

    function transaction(work,write=true){
      db.exec(write?'BEGIN IMMEDIATE':'BEGIN')
      try{
        const result=work()
        db.exec('COMMIT')
        return result
      }catch(error){db.exec('ROLLBACK');throw error}
    }

    function names({dept,role,profile}){
      return {total:'total',department:'dept:'+dept,profile:'profile:'+JSON.stringify([dept,role,profile]),rate:'rate'}
    }
    function settings(who){
      const limits={revision:read.get('revision')?.value??0}
      for(const [key,name] of Object.entries(names(who)))limits[key]=read.get(name)?.value??null
      return limits
    }
    function configure(who,limits){
      if(!only(limits,[...scopes,'rate','revision'])||!scopes.every(k=>validLimit(limits[k]))||
        !validRate(limits.rate)||!Number.isSafeInteger(limits.revision)||limits.revision<0)invalid()
      if(limits.revision!==settings(who).revision)throw Error('USAGE_CONFLICT')
      for(const [key,name] of Object.entries(names(who))){
        if(limits[key]===null)clear.run(name)
        else put.run(name,limits[key])
      }
      put.run('revision',limits.revision+1)
    }

    function report(data,code,save=false){
      const who=actor(data,code)
      const keys=[...identity,...('days' in data?['days']:[]),...(save?['limits','confirmed']:[])]
      const {days=1,mode}=data
      if(save&&(mode!=='pro'||data.confirmed!==true))throw Error('USAGE_FORBIDDEN')
      if(!only(data,keys)||![1,7,30].includes(days))invalid()
      // Срезы и суммы должны описывать один снимок даже при втором процессе сервера.
      return transaction(()=>{
        if(save)configure(who,data.limits)
        const end=Math.floor(Date.now()/dayMs),period={start:end-days+1,end}
        const shared=mode==='pro',params=shared?period:{...period,...who}
        const rows=shared?profiles.all(period):[]
        return {
          week:who.profile?{start:new Date((end-6)*dayMs).toISOString().slice(0,10),end:new Date(end*dayMs).toISOString().slice(0,10),
            rows:db.prepare(`SELECT COALESCE(h.section,a.operation) section, ${stats} FROM api_calls a LEFT JOIN hm_call_sections h ON a.id=h.call WHERE ${own} AND ${range} GROUP BY COALESCE(h.section,a.operation) ORDER BY calls DESC,section`).all({...who,start:end-6,end})}:null,
          days,today:new Date(end*dayMs).toISOString().slice(0,10),enabled:provider.enabled,
          profile:who.profile,limits:settings(who),spent:count.get({...who,day:end}),
          totals:(shared?allTotals:ownTotals).get(params),recent:(shared?allCalls:ownCalls).all(params),
          departments:shared?departments.all(period):[],profiles:rows.slice(0,100),more:rows.length>100
        }
      },save)
    }

    // В транзакции только проверка остатка и запись попытки. Сеть не удерживает блокировку.
    // Незавершённый вызов после остановки процесса остаётся в расходе своего дня.
    function reserve(who,operation,section){
      return transaction(()=>{
        const now=Date.now(),day=Math.floor(now/dayMs)
        const limits=settings(who)
        if(scopes.some(key=>limits[key]!==null)){
          const spent=count.get({...who,day})
          if(scopes.some(key=>limits[key]!==null&&spent[key]>=limits[key]))return null
        }
        const id=insert.run(now,day,who.dept,who.role,who.profile,operation).lastInsertRowid
        if(section)db.prepare('INSERT INTO hm_call_sections VALUES(?,?)').run(id,section)
        return id
      })
    }

    // Все маршруты используют один ограничитель частоты и одну очередь разрешений на MP3.
    // Контекст связывает вызовы с запросом даже при параллельной работе нескольких вкладок.
    const context=new AsyncLocalStorage()
    const wrap=method=>async input=>{
      input.signal?.throwIfAborted()
      const ctx=context.getStore()
      // К этому моменту приложение приняло расшифровку. Не держим её счётчик
      // в памяти ещё один сетевой запрос, который может оборваться при перезапуске.
      if(method==='answer'&&ctx.calls[0]?.method==='transcribe'){
        const first=ctx.calls[0]
        finish.run('ok',first.tokens,first.id)
        ctx.calls.shift()
      }
      const operation=method==='answer'?ctx.route:method
      const id=reserve(ctx.who,operation,method==='answer'?ctx.section:null)
      if(id===null){
        ctx.blocked=true
        throw Error('DAILY_LIMIT')
      }
      const call={id,method,tokens:null}
      ctx.calls.push(call)
      const onUsage=(tokens,parts)=>{
        if(Number.isSafeInteger(tokens)&&tokens>=0)call.tokens=tokens
        input.onUsage?.(tokens,parts)
      }
      try{
        return await provider[method]({...input,onUsage})
      }catch(error){
        // Локальные проверки адаптера и минутный лимит предшествуют HTTP-запросу.
        const invalidAudio=method!=='answer'&&error instanceof TypeError&&['INVALID_AUDIO','INVALID_TEXT'].includes(error.message)
        if(call.tokens===null&&(error.message==='MODEL_BUSY'||invalidAudio)){
          cancel.run(id)
          ctx.calls.pop()
        }else call.status=error.issue==='output'||error.message==='REJECTED'?'rejected':'failed'
        throw error
      }
    }

    async function run(route,data,code,request,section){
      const ctx={route,section,who:actor(data,code),calls:[]}
      let result
      try{
        result=await context.run(ctx,request)
        return ctx.blocked?{...result,issue:'budget'}:result
      }finally{
        // Финальная проверка цитат, структуры или безопасности бывает уже после ответа модели.
        for(const call of ctx.calls){
          const accepted=call.method==='answer'?result?.provider==='openai':
            call.method==='speak'?!!result?.audio:!!result?.transcript
          finish.run(call.status??(accepted?'ok':'rejected'),call.tokens,call.id)
        }
      }
    }
    return {
      provider:{...provider,answer:wrap('answer'),transcribe:wrap('transcribe'),speak:wrap('speak')},
      departmentCost(dept,days){
        const end=Math.floor(Date.now()/dayMs)
        return db.prepare(`SELECT COUNT(*) calls, COUNT(tokens) measured, COALESCE(SUM(tokens),0) tokens
          FROM api_calls WHERE dept=? AND day BETWEEN ? AND ?`).get(dept,end-days+1,end)
      },
      report,run,close(){if(db.isOpen)db.close()}
    }
  }catch(error){db.close();throw error}
}
