// Narrow browser bindings for the local demo. Never sends API requests to the network.
const encoder=new TextEncoder(),decoder=new TextDecoder()
export class Buffer extends Uint8Array {
  static from(value,enc){
    if(typeof value==='string'){
      if(enc==='base64')return new Buffer(Uint8Array.from(atob(value),v=>v.charCodeAt(0)))
      if(enc==='hex')return new Buffer((value.match(/../g)||[]).map(x=>parseInt(x,16)))
      return new Buffer(encoder.encode(value))
    }
    return new Buffer(value)
  }
  static concat(chunks){
    const target=new Buffer(chunks.reduce((n,a)=>n+a.length,0))
    let off=0
    for(const chunk of chunks){target.set(chunk,off);off+=chunk.length}
    return target
  }
  toString(enc){
    if(enc==='hex')return Array.from(this,b=>b.toString(16).padStart(2,'0')).join('')
    if(enc==='base64'||enc==='base64url'){
      let s=''
      for(let i=0;i<this.length;i+=16384)s+=String.fromCharCode(...this.subarray(i,i+16384))
      const b=btoa(s)
      return enc==='base64url'?b.replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''):b
    }
    return decoder.decode(this)
  }
}
export const randomUUID=()=>crypto.randomUUID()
export const randomBytes=n=>crypto.getRandomValues(new Buffer(n))
export function randomInt(start,end){
  const n=end-start,max=Math.floor(4294967296/n)*n
  let value
  do value=crypto.getRandomValues(new Uint32Array(1))[0];while(value>=max)
  return start+value%n
}
const input=value=>typeof value==='string'?value:globalThis.CryptoJS.lib.WordArray.create(new Uint8Array(value))
function digest(alg,key){
  if(alg!=='sha256')throw Error('Unsupported digest')
  const h=key===undefined?globalThis.CryptoJS.algo.SHA256.create():globalThis.CryptoJS.algo.HMAC.create(globalThis.CryptoJS.algo.SHA256,input(key))
  return {update(v){h.update(input(v));return this},digest(enc){const s=h.finalize().toString();return enc==='hex'?s:Buffer.from(s,'hex')}}
}
export const createHash=alg=>digest(alg)
export const createHmac=(alg,key)=>digest(alg,key)
export function timingSafeEqual(a,b){
  if(a.length!==b.length)return false
  let diff=0
  for(let i=0;i<a.length;i++)diff|=a[i]^b[i]
  return diff===0
}
// API dispatch below is serialized even across tabs, so only one context is active.
export class AsyncLocalStorage{
  getStore(){return this.value}
  async run(value,fn){const old=this.value;this.value=value;try{return await fn()}finally{this.value=old}}
}
export const createServer=(options,request)=>({request,once(){}})
let db,SQL,dirty=false
export function loadDatabase(engine,bytes){
  SQL=engine
  const next=new engine.Database(bytes)
  next.exec('PRAGMA foreign_keys=ON')
  if(db)db.close()
  db=next
  dirty=false
}
export function exportChanges(){
  if(!dirty)return null
  const arr=db.export()
  db.exec('PRAGMA foreign_keys=ON')
  dirty=false
  return arr
}
function params(args){
 const first=args[0],value=v=>v===undefined?null:typeof v==='boolean'?Number(v):v
 if(args.length===1 && first && first.constructor===Object)
   return Object.fromEntries(Object.entries(first).map(([k,v])=>[/^[:@$]/.test(k)?k:':'+k,value(v)]))
 return args.map(value)
}
export class DatabaseSync {
 constructor(name){
   this.isOpen=true
   if(name===':memory:')this.own=new SQL.Database()
 }
 get raw(){return this.own||db}
 close(){if(this.own&&this.isOpen)this.own.close();this.isOpen=false}
 exec(text){
   if(!this.own&&!/^\s*(BEGIN(?: IMMEDIATE)?|COMMIT|ROLLBACK);?\s*$/i.test(text))dirty=true
   this.raw.exec(text.replace(/PRAGMA\s+journal_mode\s*=\s*WAL;?/ig,''))
 }
 prepare(sql){
   const execute=(mode,args)=>{
     const data=this.raw,stmt=data.prepare(sql)
     try{
       stmt.bind(params(args))
       if(mode==='run'){
         stmt.step()
         if(!this.own)dirty=true
         const changes=data.getRowsModified(),id=data.exec('SELECT last_insert_rowid()')[0].values[0][0]
         return {changes,lastInsertRowid:id}
       }
       if(mode==='get')return stmt.step()?stmt.getAsObject():undefined
       const result=[]
       while(stmt.step())result.push(stmt.getAsObject())
       return result
     }finally{stmt.free()}
   }
   return {all:(...a)=>execute('all',a),iterate:(...a)=>execute('all',a),get:(...a)=>execute('get',a),run:(...a)=>execute('run',a)}
 }
}
export async function dispatch(server,endpoint,options){
  const bytes=Buffer.from(options.body||'')
  const host='127.0.0.1:4640'
  const headers={...Object.fromEntries(new Headers(options.headers)),host,origin:'http://'+host,'content-length':String(bytes.length)}
  const req={headers,socket:{localPort:4640},method:options.method,url:endpoint,async *[Symbol.asyncIterator](){yield bytes}}
  let response,code=200
  const res={once(){},setHeader(){},writeHead(c){code=c},end(body){response=new Response(body,{status:code,headers:{'Content-Type':'application/json;charset=utf-8'}})}}
  await server.request(req,res)
  if(!response)throw Error('No response from learning module')
  return response
}
