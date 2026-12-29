import {DatabaseSync} from './runtime.mjs'




import {directory,roster} from './core/directory.mjs'
import {PortalRuntime} from './core/runtime.mjs'
import {createTransport} from './core/http.mjs'
import {createJournal} from './core/journal.mjs'
import {createLibrary} from './core/library.mjs'
import {createCourse} from './core/course.mjs'
import {createSignals} from './core/signals.mjs'
import {createBoard} from './core/board.mjs'
import {createLearningService} from './learning-service.mjs'


function settings(env){
 const workspace=env.PORTA_WORKSPACE||'studio',mode=env.PORTA_MODE||'demo'
 if(!/^[a-z][a-z0-9-]{1,28}$/.test(workspace)||!['personal','demo','pilot'].includes(mode))throw Error('Проверьте PORTA_WORKSPACE и PORTA_MODE')
 return {workspace,mode,filename:'portal'}
}
export function createPortal({filename=':memory:',workspace='studio',mode='demo',clock=Date.now,ports={},profiles=directory(mode==='personal')}={}){
 settings({PORTA_WORKSPACE:workspace,PORTA_MODE:mode})
 const store=new DatabaseSync(filename)
 try{
  store.exec("PRAGMA busy_timeout=4000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS pn_space(id INTEGER PRIMARY KEY, workspace TEXT NOT NULL, mode TEXT NOT NULL) STRICT;")
  store.prepare("INSERT OR IGNORE INTO pn_space VALUES(1,?,?)").run(workspace,mode)
  const info=store.prepare("SELECT * FROM pn_space WHERE id=1").get()
  if(info.mode!==mode||info.workspace!==workspace)throw Error('Эта база принадлежит другому пространству или режиму')
  const keys=roster(workspace,profiles,mode==='pilot'?ports.issue:undefined)
  const rt=new PortalRuntime({store,people:profiles,clock,ports})
    .use('board',({store,people})=>createBoard(store,people,{clock,seed:mode==='demo'}))
    .use('course',createCourse).use('signals',createSignals).use('journal',createJournal).use('library',createLibrary)
  const server=createLearningService({filename,team:keys.team,model:ports.model,speech:ports.speech,provider:ports.knowledge,
    portal:access=>createTransport({rt,access,roster:keys,workspace,mode})})
  server.once('close',()=>store.close())
  return server
 }catch(e){store.close();throw e}
}
