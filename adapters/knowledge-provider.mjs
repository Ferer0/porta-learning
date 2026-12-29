import { toKnowledge } from '../contributions.mjs'
import { caseKnowledge } from '../casebook.mjs'
import { findDept } from '../mentor.mjs'
import { riskReason } from '../privacy.mjs'

// Адаптер получает только разрешённую область. Сырой запрос, диалоги,
// упражнения и личная память ему не передаются. Проверяем ответ заново.
export function knowledgeProvider({records,pilot,provider}){
  async function additions(scope){
    if(!provider||!findDept(scope.dept)?.roles.includes(scope.role))return {cards:[]}
    const {company,dept,role}=scope
    const signal=AbortSignal.timeout(2500)
    try{
      const data=await Promise.race([
        Promise.resolve().then(()=>provider.read({company,dept,role,signal})),
        new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('TIMEOUT')),{once:true}))
      ])
      if(data?.company!==company||data?.dept!==dept||!Array.isArray(data.records)||data.records.length>200)
        throw Error('SCOPE')
      const latest=new Map()
      for(const row of data.records){
        if(row?.company!==company||row.dept!==dept||typeof row.id!=='string'||
          !Number.isSafeInteger(row.version)||row.version<1||row.version>999999||!['published','revoked','pending'].includes(row.status))
          throw Error('INVALID_SCOPE')
        const previous=latest.get(row.id)
        if(previous?.version===row.version)throw Error('AMBIGUOUS_VERSION')
        if(!previous||previous.version<row.version)latest.set(row.id,row)
      }
      const cards=[]
      for(const row of latest.values()){
        if(row.status!=='published'||(row.role!=='all'&&row.role!==role)||!Number.isSafeInteger(row.expires)||row.expires<=Date.now()||
          typeof row.reviewer!=='string'||!row.reviewer.trim()||typeof row.author!=='string'||!row.author.trim()||row.author===row.reviewer)continue
        const [card]=toKnowledge([row],dept)
        if(!card)continue
        const policy=row.authority==='policy'&&/^[a-z][a-z0-9.-]{1,63}$/.test(row.ruleKey||'')&&
          typeof row.ruleKey==='string'&&['required','forbidden'].includes(row.decision)
        cards.push({...card,id:'e-ext-'+row.id.slice(2)+'-v'+row.version,external:true,version:row.version,expires:row.expires,
          ...(typeof row.owner==='string'&&/^[\p{L} ]{3,60}$/u.test(row.owner)&&!riskReason(row.owner)?{owner:row.owner.trim()}:{}),
          ...(policy?{authority:'policy',ruleKey:row.ruleKey,decision:row.decision}:{}),
          source:(policy?'Регламент компании · ':'Память отдела · ')+card.title+' · Версия '+row.version})
      }
      return {cards}
    }catch{return {cards:[],unavailable:true}}
  }
  async function read({company,dept,role}){
    const external=await additions({company,dept,role})
    const decisions=pilot.decisions(dept)
    return {extra:[...toKnowledge(records.published(dept),dept),...caseKnowledge(decisions,dept,role),...external.cards],
      decisions,external}
  }
  return {read}
}
