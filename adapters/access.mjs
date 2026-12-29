import { createHash, randomBytes } from '../runtime.mjs'


import { findDept } from '../mentor.mjs'

export const digest=value=>createHash('sha256').update(value).digest('hex')
const tag=/^[a-z][a-z0-9-]{1,39}$/
const userHash=/^[a-f0-9]{64}$/
export const denied=()=>{throw Error('PILOT_DENIED')}

// Один запуск обслуживает одну компанию. Роли выдаёт владелец сервера.
export function accessPolicy(team){
  if(team===undefined)return null
  if(typeof team?.company!=='string'||!tag.test(team.company)||!Array.isArray(team.users)||!team.users.length)
    throw Error('INVALID_PILOT')
  const ids=new Set(),users=new Map(),sessions=new Map()
  for(const row of team.users){
    if(!row||typeof row.id!=='string'||!tag.test(row.id)||ids.has(row.id)||!findDept(row.dept)||
       !['employee','expert','manager','admin'].includes(row.rights)||typeof row.digest!=='string'||!userHash.test(row.digest)||users.has(row.digest))
       throw Error('INVALID_ACCOUNT')
    ids.add(row.id)
    users.set(row.digest,{id:row.id,dept:row.dept,rights:row.rights,company:team.company,progressId:digest('porta-progress|'+team.company+'|'+row.id).slice(0,32)})
  }
  const clean=()=>{for(const [key,value] of sessions)if(value.until<=Date.now())sessions.delete(key)}
  return {
    company:team.company,
    login(token){
      clean()
      if(typeof token!=='string'||!/^[a-zA-Z0-9_-]{32,100}$/.test(token))denied()
      const account=users.get(digest(token))
      if(!account||sessions.size>=2000)denied()
      const key=randomBytes(32).toString('base64url'),until=Date.now()+8*3600000
      sessions.set(digest(key),{account,until})
      return {key,account,until}
    },
    require(key,dept){
      const session=key&&sessions.get(digest(key))
      if(!session||session.until<=Date.now())throw Error('LOGIN_REQUIRED')
      if(dept!==undefined&&session.account.dept!==dept)denied()
      return session
    },
    logout(key){if(key)sessions.delete(digest(key))}
  }
}


// Демо остаётся доступным в прежнем виде. Псевдоним в нём не удостоверяет личность.
export function principal(account,header,data){
  const code=account?digest(account.company+'|'+account.id).slice(0,12):header
  const pro=data.mode==='pro'
  const rights=account?.rights
  const owner=account?.id||(/^[a-f0-9]{12}$/.test(code)?'demo-'+code:'')
  return {owner,code,company:account?.company||'demo',dept:data.dept,
    expert:account?rights==='expert':pro,
    admin:account?rights==='admin':pro,
    report:account?['admin','manager'].includes(rights):pro,
    demo:!account}
}
