// The runtime knows nothing about HTTP, browser storage or a specific company.
export class PortalRuntime {
  #features=new Map()
  constructor({store,people,ports={},clock=Date.now}){
    if(!store||!people?.length) throw new TypeError('Нужны хранилище и пользователи')
    this.people=Object.freeze(people.map(x=>Object.freeze({...x})))
    this.context=Object.freeze({store,people:this.people,ports:Object.freeze({...ports}),clock})
  }
  use(id,init){
    if(!/^[a-z][a-z-]+$/.test(id)||this.#features.has(id))throw Error('Повтор модуля или неверное имя')
    const handler=init(this.context)
    if(typeof handler!=='function')throw TypeError('Нет обработчика модуля')
    this.#features.set(id,handler)
    return this
  }
  describe(){return [...this.#features.keys()]}
  async run(id,user,data={}){
    const who=this.people.find(p=>p.id===user)
    if(!who)throw fail(403,'Профиль недоступен')
    if(!this.#features.has(id))throw fail(404,'Модуль недоступен')
    if(!data||typeof data!=='object'||Array.isArray(data))throw fail(400,'Неверный формат запроса')
    return this.#features.get(id)(who,data)
  }
}
export const fail=(status,message)=>Object.assign(new Error(message),{status})
export function inTransaction(db,work){
  db.exec('BEGIN IMMEDIATE')
  try{const x=work();db.exec('COMMIT');return x}
  catch(e){db.exec('ROLLBACK');throw e}
}
export const canRead=(actor,entity)=>entity.owner===actor.id||entity.visibility==='company'||entity.visibility==='team'&&entity.dept===actor.dept
export const manages=(actor,user)=>actor.rights==='admin'||actor.rights==='manager'&&actor.dept===user.dept
export function planRate(target,actual){
  if(!Number.isFinite(target)||target<=0||!Number.isFinite(actual)||actual<0)return null
  return {percent:Math.round(actual/target*1000)/10,extra:Math.max(0,Math.round((actual-target)/target*1000)/10),state:actual===target?'Выполнено':actual<target?'Не выполнено':'Перевыполнено'}
}
export function funding({state,main,reserve,consent,budget,known,compatible}){
  if(state==='unknown'||state==='timeout')return {next:null,reason:'Сверить прошлый вызов'}
  if(state==='ok')return {next:main,reason:'Исходный источник доступен'}
  if(state!=='exhausted'||!reserve||reserve===main||!consent||!known||!compatible||!(budget>0))return {next:null,reason:'Нужны подтверждённая квота и согласие'}
  return {next:reserve,reason:'Резерв разрешён'}
}
