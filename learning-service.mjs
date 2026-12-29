import {Buffer} from './runtime.mjs'
import { createBoard } from './adapters/board.mjs'
import { createServer } from './runtime.mjs'



import { createDemoMemory } from './adapters/demo-memory.mjs'
import { createExperience } from './adapters/experience.mjs'
import { createBridge } from './adapters/bridge.mjs'
import { isConnectionRoute, handleConnection } from './adapters/connections.mjs'



import { providerBudget, voiceReceipts, explainRequest } from './adapters/coaching.mjs'
import { createUsage } from './adapters/usage.mjs'
import { reviewRequest } from './adapters/work-review.mjs'
import { teacherRequest, labRequest } from './adapters/teacher.mjs'
import { createProof } from './adapters/proof.mjs'
import { learnRequest } from './adapters/learn.mjs'
import { accessPolicy, principal, denied } from './adapters/access.mjs'
import { createRooms } from './adapters/rooms.mjs'
import { createField } from './adapters/field.mjs'
import { createPilot } from './adapters/pilot.mjs'
import { knowledgeProvider } from './adapters/knowledge-provider.mjs'
import { searchCheck } from './scripts/measure-pilot.mjs'
import { searchKnowledge } from './knowledge.mjs'
import { findDept, serverTutor } from './mentor.mjs'
import { riskReason } from './privacy.mjs'
import { getLesson } from './state.mjs'

const demoExpert = 'demo-expert'

// Bound memory, read time, model requests and simultaneous connections in the demo.
export function createLearningService({model={enabled:false}, speech={enabled:false}, filename=':memory:', bridgeOptions={token:null,department:null,screenVersion:null,configuration:'unf'}, team, provider, portal} = {}) {
  const access=accessPolicy(team)
  const coreHttp=portal(access)
  const company=access?.company??'demo'
  const release='0.19'
  const proof=createProof(filename,team)
  const pilot=createPilot(filename,company,release)
  const field=createField(filename,team)
  const rooms=createRooms(filename,team)
  const board=createBoard(filename,team)
  const memory=createDemoMemory()
  const records=createExperience({filename,company})
  const knowledge=knowledgeProvider({records,pilot,provider})
  const bridge=createBridge({...bridgeOptions,retrieve:async(q,dept)=>{
    // Внешний мост видит только опубликованные памятки своего отдела, без персонального контекста.
    const {extra}=await knowledge.read({company,dept})
    return searchKnowledge(q,dept,extra)
  }})
  const usage=createUsage({filename,provider:providerBudget(model,speech)})
  const limitedModel=usage.provider
  const receipts=voiceReceipts(limitedModel)
  const server=createServer({requestTimeout:20_000,headersTimeout:10_000},async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; connect-src 'self'")
    res.setHeader('Permissions-Policy','camera=(self), microphone=(self), display-capture=(self), geolocation=()')
    res.setHeader('Cache-Control','no-store')
    const send=(code,payload)=>{
      if(res.destroyed) return
      if(code===202){res.writeHead(202);res.end();return}
      res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'})
      res.end(JSON.stringify(payload??{error:'UNAVAILABLE'}))
    }
    const here=req.headers.host
    if(!['127.0.0.1:'+req.socket.localPort,'localhost:'+req.socket.localPort].includes(here))return send(403)
    if(req.url.startsWith('/api/core/'))return coreHttp(req,res,send)
    if(req.url.startsWith('/api/')){
      if(req.method!=='POST')return send(405)
      const route=req.url.slice(8)
      if(!req.url.startsWith('/api/v1/'))return send(404)
      if(isConnectionRoute(route)){
        if(req.headers.origin!==undefined)return send(403)
      } else if(req.headers.origin!=='http://'+here)return send(403)
      if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))return send(415)
      try{
        const max=route==='board'?48000:route==='rooms'?350_000:route==='field'?80_000:route==='attachment'?3_040_000:route==='work-review'?96_000:route==='brief'||route==='brief-step'?36_000:route==='speak'?14_000:route==='teacher'?18000:['chat','learn'].includes(route)?24_576:['experience','expert'].includes(route)?10_240:4096
        if(Number(req.headers['content-length'])>max)return send(413)
        const chunks=[]
        let count=0
        for await(const part of req){count+=part.length;if(count>max)return send(413);chunks.push(part)}
        const data=JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if(!data || Array.isArray(data) || typeof data!=='object')return send(400)
        if(isConnectionRoute(route)){
          const {status,body}=await handleConnection(bridge,route,{authorization:req.headers.authorization,body:data,version:req.headers['mcp-protocol-version']})
          return send(status,body)
        }
        const key=req.headers['x-happy-session']
        let account
        if(access){
          if(route==='login')return send(200,access.login(data.token))
          if(route==='logout'){access.logout(key);return send(202)}
          const session=access.require(key,data.dept)
          if(route==='identity')return send(200,session)
          account=session.account
        }
        // Поиск по открытым материалам шести уроков. В команде требуется обычный сеанс.
        if(route==='references'){
          const {sectionId,query}=data
          if(!getLesson(sectionId)||typeof query!=='string'||query.length>300||!query.trim()||riskReason(query))return send(400)
          return send(200,{results:await memory.references(sectionId,query)})
        }
        const {dept}=data
        if(!findDept(dept))return send(400)
        const who=principal(account,req.headers['x-demo-profile'],data)
        const {code}=who
        if(route==='board')return send(200,board.execute(account,who,data,records))
        const reviewRows=()=>who.expert?records.forReview(dept):records.published(dept)
        if(route==='session'){
          const {external,decisions}=await knowledge.read({company,dept,role:data.role})
          return send(200,{version:4,release,memoReview:true,teacher:true,proof:true,workshop:true,learn:true,revision:true,workReview:true,trends:true,
            ...(who.expert||who.report?{counts:records.trends(dept)}:{}),
            access:{expert:who.expert,admin:who.admin,report:who.report},decisions,external,
            sound:limitedModel.sound,model:model.enabled?model.model:'',bridge:bridge.enabled,records:reviewRows()})
        }
        if(route==='proof')return send(200,proof.handle(who,data))
        if(route==='rooms')return send(200,rooms.handle(who,data))
        if(route==='field')return send(200,field.handle(who,data))
        if(route==='case')return send(200,pilot.decide(who,data))
        if(route==='expert'){
          if(typeof data.action==='string' && data.action.startsWith('gap-'))
            return send(200,{gaps:records.changeGap(who,data)})
          return send(200,{...pilot.expert(who,data),gaps:records.gaps(who)})
        }
        if(route==='practice-event'){pilot.event(who,data);return send(202)}
        if(route==='usage'||route==='usage-limits'){
          if(route==='usage-limits'&&!who.admin)denied()
          const report=usage.report(access?{...data,mode:who.admin?'pro':'new'}:data,code,route==='usage-limits')
          if(who.report){
            const cost=usage.departmentCost(dept,report.days)
            report.pilot={...pilot.stats(who,report.days),cost,search:searchCheck(dept)}
          }
          if(access&&!who.admin){
            for(const scope of ['department','total']){report.spent[scope]=0;report.limits[scope]=null}
            report.limits.revision=0
          }
          return send(200,report)
        }
        if(route==='trend'){
          if(data.confirmed!==true)return send(403)
          if(Object.keys(data).some(k=>!['dept','codes','confirmed'].includes(k)))return send(400)
          records.signal(dept,data.codes)
          return send(202)
        }
        if(route==='experience'){
          // При открытии и сверке упражнения проверяем доступность версии.
          // Ни решение ученика, ни его объяснение этому маршруту не нужны.
          if(data.action==='read'){
            if(typeof data.id!=='string' || Object.keys(data).some(k=>!['action','dept','id'].includes(k)))return send(400)
            const record=records.published(dept).find(r=>r.id===data.id&&r.interview)
            return send(200,{record:record??null})
          }
          // Выбор темпа сам по себе не даёт прав проверки в командном режиме.
          if(data.confirmed!==true||((!account||data.action!=='review')&&data.mode!=='pro'))return send(403)
          if(data.action==='submit') records.submit({title:data.title,steps:data.steps,check:data.check,
            dept,insight:data.insight,interview:data.interview,gap:data.gap},account?.id,who)
          else if(data.action==='review'){
            if(!who.expert||(!account&&data.reviewer!==demoExpert))return send(403)
            records.review(dept,data.id,data.status,account?.id)
          }else return send(400)
          return send(200,{records:reviewRows()})
        }
        const controller=new AbortController()
        res.once('close',()=>controller.abort())
        const measured=request=>usage.run(route,data,code,request)
        if(route==='teacher'||route==='lab'){
          if(!model.enabled||data.online!==true||data.confirmed!==true)return send(403)
          const {extra}=await knowledge.read({company,dept,role:data.role})
          const outcome=await usage.run('chat',data,code,()=>route==='lab'?labRequest(data,limitedModel,controller.signal,extra):teacherRequest(data,limitedModel,controller.signal,extra,[company,who.owner,model.model]),route)
          return send(200,outcome)
        }
        if(route==='learn'){
          if(!model.enabled||data.confirmed!==true||data.online!==true)return send(403)
          const {extra}=await knowledge.read({company,dept,role:data.role})
          // Урок и уточнения расходуют тот же лимит, что и обычный вопрос.
          const answer=await usage.run('chat',data,code,()=>learnRequest(data,limitedModel,controller.signal,extra),route)
          return send(200,answer)
        }
        if(route==='speak')return send(200,await measured(()=>receipts.speak(data,controller.signal)))
        if(route==='attachment'||route==='brief'||route==='brief-step'||route==='work-review'){
          if(data.online!==true||data.confirmed!==true||!model.enabled)return send(403)
          if(route==='work-review')return send(200,await measured(()=>reviewRequest(data,limitedModel,controller.signal)))
          const answer=await measured(()=>explainRequest(route,data,limitedModel,controller.signal))
          return send(200,receipts.issue(data,answer))
        }
        if(route!=='chat')return send(404)
        const {question,history=[],online=false}=data
        if(data.level!==undefined&&![0,1,2,3].includes(data.level))return send(400)
        if(typeof question!=='string'||!question.trim()||question.length>1024||riskReason(question))return send(422)
        if(!Array.isArray(history)||history.length>6||history.some(h=>!h||!['user','assistant'].includes(h.role)||typeof h.text!=='string'||h.text.length>1600||riskReason(h.text)))return send(422)
        const provider=online===true?limitedModel:{enabled:false}
        const {extra}=await knowledge.read({company,dept,role:data.role})
        const answer=await measured(()=>serverTutor(data,extra,provider,history,controller.signal))
        return send(200,receipts.issue(data,answer))
      }catch(error){
        if(error.message==='LOGIN_REQUIRED')return send(401)
        if(error.message==='PILOT_DENIED')return send(403)
        if(error.message==='USAGE_FORBIDDEN')return send(403)
        if(error.message==='REVIEW_CONFLICT'||error.message==='USAGE_CONFLICT')return send(409)
        return send(error instanceof SyntaxError||error instanceof TypeError?400:503)
      }
    }
    return send(404)
  })
  server.once('close',()=>{board.close();memory.close();records.close();usage.close();pilot.close();field.close();rooms.close();proof.close()})
  return server
}

