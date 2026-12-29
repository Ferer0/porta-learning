import {Buffer} from '../runtime.mjs'
import {fail} from './runtime.mjs'
export function createTransport({rt,access,roster,workspace,mode}){
  return async(req,res,send)=>{
    const endpoint=req.url.slice('/api/core/'.length)
    const here='http://'+req.headers.host
    if(req.method!=='POST'||req.headers.origin!==here||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(403)
    try{
      const data=[];let size=0
      for await(const part of req){size+=part.length;if(size>200000)return send(413);data.push(part)}
      const body=JSON.parse(Buffer.concat(data).toString('utf8'))
      if(!body||typeof body!=='object'||Array.isArray(body))throw fail(400,'Ожидался объект')
      if(endpoint==='start'){
        if(mode==='pilot'){
          let info
          try{
            info=body.code?access.login(body.code):access.require(req.headers['x-happy-session'])
          }catch{return send(401,{error:'Введите действующий код локального пилота',pilot:true})}
          const actor=rt.people.find(p=>p.id===info.account.id)
          if(!actor)return send(403)
          return send(200,{...info,key:info.key||req.headers['x-happy-session'],actor,people:rt.people,workspace,mode,features:rt.describe()})
        }
        const actor=rt.people.find(p=>p.id===(body.id||rt.people[0].id))
        if(!actor)throw fail(403,'Выберите локальный профиль')
        const info=roster.signIn(access,actor.id)
        return send(200,{...info,actor,people:rt.people,workspace,mode,features:rt.describe()})
      }
      const user=access.require(req.headers['x-happy-session']).account.id
      if(endpoint==='stop'){access.logout(req.headers['x-happy-session']);return send(200,{ok:true})}
      return send(200,await rt.run(endpoint,user,body))
    }catch(e){
      if(e.message==='LOGIN_REQUIRED')return send(401,{error:'Сеанс завершён. Откройте портал заново.'})
      if(e instanceof SyntaxError)return send(400,{error:'Ошибка формата данных'})
      const known=[400,403,404,409,413,422,429].includes(e.status)
      return send(known?e.status:500,{error:known?e.message:'Действие не завершено. Проверьте данные и обновите страницу.'})
    }
  }
}
