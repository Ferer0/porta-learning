import {departments} from '../knowledge.mjs'
import {randomBytes} from '../runtime.mjs'
import {digest} from '../adapters/access.mjs'
export function directory(solo=false){
  const people=[
   ['anna','Анна Волкова','warehouse',0,'employee'],['ivan','Иван Белов','warehouse',1,'employee'],
   ['maya','Майя Орлова','warehouse',2,'manager'],['oleg','Олег Миронов','warehouse',2,'expert'],
   ['rita','Маргарита Ли','management',0,'admin'],
   ...departments.filter(d=>d.id!=='warehouse').map(d=>['demo-'+d.id,'Специалист · '+d.name,d.id,0,'employee'])
  ].map(([id,name,dept,n,rights])=>({id,name,dept,role:departments.find(d=>d.id===dept).roles[n],rights}))
  return solo?[{...people[0],id:'personal',name:'Личный профиль'}]:people
}
export function roster(company,people,issue){
  const seeds=new Map()
  const users=people.map(p=>{
    const seed=randomBytes(32).toString('base64url')
    seeds.set(p.id,seed)
    issue?.(p,seed)
    return {...p,digest:digest(seed)}
  })
  return {team:{company,users},signIn:(access,id)=>access.login(seeds.get(id))}
}
