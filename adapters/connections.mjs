import { riskReason } from '../privacy.mjs'
const manifest={"name":"porta-learning","version":"1.1.0-local","private":true,"type":"module","engines":{"node":">=24"},"scripts":{"start":"node server.mjs","test":"node --test","check":"node scripts/measure-pilot.mjs","backup":"node scripts/snapshot.mjs"}}

// Каждый клиент приходит к одному закрытому API. Адресов назначения,
// пользовательских команд и собственного хранилища у адаптеров нет.
const routes = new Set(['mentor/ask','mentor/webhook','mentor/rpc','mentor/mcp','mentor/screen'])
export const isConnectionRoute = route => routes.has(route)
const versionMCP = '2025-06-18'
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const only = (value,keys) => object(value) && Object.keys(value).every(key=>keys.includes(key))
const fail = error => ({status:400,body:{error}})
const rpc = (id,fields) => ({status:200,body:{jsonrpc:'2.0',id,...fields}})
const errorRPC = (id,code,message) => rpc(id,{error:{code,message}})
const validId = (id,authorization) => Number.isSafeInteger(id) ||
  (typeof id==='string' && /^[a-zA-Z0-9._-]{1,64}$/.test(id) &&
    !id.includes(authorization.slice(7)) && !riskReason(id))

const tool = {
  name:'mentor_ask',
  description:'Получить одну подсказку и источник. Задайте обезличенный вопрос с согласия сотрудника.',
  annotations:{readOnlyHint:true,openWorldHint:false},
  inputSchema:{
    type:'object',additionalProperties:false,required:['app','question'],
    properties:{
      app:{type:'string',enum:['1c','erp','web']},
      question:{type:'string',minLength:1,maxLength:500},
      context:{type:'string',maxLength:200},
    },
  },
}

function mcpControl(method,params,id) {
  if(method==='ping')return rpc(id,{result:{}})
  if(method==='tools/list')return rpc(id,{result:{tools:[tool]}})
  if(method!=='initialize')return errorRPC(id,-32601,'Метод недоступен.')
  if(!only(params,['protocolVersion','capabilities','clientInfo','_meta']) ||
    typeof params.protocolVersion!=='string' || !object(params.capabilities) ||
    typeof params.clientInfo?.name!=='string' || typeof params.clientInfo?.version!=='string')
    return errorRPC(id,-32602,'Проверьте параметры инициализации.')
  return rpc(id,{result:{
    protocolVersion:versionMCP,capabilities:{tools:{}},
    serverInfo:{name:manifest.name,version:manifest.version},
  }})
}

export async function handleConnection(bridge,route,{authorization,body,version}={}) {
  if(!isConnectionRoute(route))return {status:404,body:{error:'NOT_FOUND'}}
  if(route==='mentor/ask')return bridge.handle({authorization,body})
  if(route==='mentor/screen')return bridge.screen({authorization,body})
  const denied=bridge.authorize(authorization)
  if(denied)return denied
  if(route==='mentor/webhook'){
    if(!only(body,['event','data']) || body.event!=='mentor.ask')return fail('INVALID_EVENT')
    return bridge.handle({authorization,body:body.data})
  }

  const mcp=route==='mentor/mcp'
  if(mcp && version!==undefined && version!==versionMCP)return fail('UNSUPPORTED_VERSION')
  if(!only(body,['jsonrpc','id','method','params']) || body.jsonrpc!=='2.0' || typeof body.method!=='string')
    return errorRPC(null,-32600,'Нужен один запрос JSON-RPC 2.0.')

  const {id,method,params}=body
  // Уведомления не запускают поиск и не создают сессию на сервере.
  if(!Object.hasOwn(body,'id')){
    if(mcp && !['notifications/initialized','notifications/cancelled'].includes(method))
      return fail('INVALID_NOTIFICATION')
    return {status:202}
  }
  if(!validId(id,authorization))return errorRPC(null,-32600,'Некорректный идентификатор запроса.')
  if(mcp && method!=='tools/call')return mcpControl(method,params,id)
  if(!mcp && method!=='mentor.ask')return errorRPC(id,-32601,'Метод недоступен.')
  if(mcp && (!only(params,['name','arguments','_meta']) || params.name!==tool.name))
    return errorRPC(id,-32602,'Выберите инструмент mentor_ask.')

  // В поиск попадают только поля существующего контракта моста.
  const reply=await bridge.handle({authorization,body:mcp?params.arguments:params})
  if(reply.status===400)return errorRPC(id,-32602,'Проверьте app, question и context.')
  if(!mcp){
    if(reply.status===200)return rpc(id,{result:reply.body})
    return errorRPC(id,-32000,reply.status===422?'Уберите личные данные и секреты.':'Поиск временно недоступен.')
  }
  const isError=reply.status!==200
  const text=isError ? (reply.status===422?'Уберите личные данные и секреты.':'Поиск временно недоступен.') :
    JSON.stringify(reply.body)
  return rpc(id,{result:{content:[{type:'text',text}],isError}})
}
