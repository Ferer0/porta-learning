import { e } from './views.mjs'
import { row,ok,check,select,info,date } from './field-ui.mjs'
import { uuid,cleanText } from './exchange.mjs'
import { seats,createRoom,advance,readRoom,readDoc,readSpaceFile,summary,seat,cursorField,reviewable,equationConflict } from './room-state.mjs'
import { template,seed,draftInput,confirmInput } from './room-start.mjs'
import { rb,box,who,wrap,dashboard,roomPage,editorForm,createPreview,memberDialog,docSummary,handoffDialog,finishDialog,reviewWarnings,reviewPrompt } from './room-view.mjs'

const $=q=>document.querySelector(q)
const clone=x=>structuredClone(x)
const formValues=form=>Object.fromEntries(new FormData(form))
const tooOld=()=>Object.assign(Error('В пространстве появились изменения. Обновите его и проверьте состояние работы.'),{status:409})
const localUser=id=>Object.hasOwn(seats,id)
const maxFile=2400000
const draftError='Не сохранено. Проверьте длину полей, уберите контакты, ссылки, ключи и скрытые символы.'
export function installRooms({s,storage,post,modal,notice,render}){
  const team=!!s.account,cache=new Map()
  const close=()=>$('#dialog')?.close()
  const recoverable=v=>v.r?.owner===v.me&&v.r.editor!==v.me&&!v.r.finished&&
    (!team||['manager','admin'].includes(s.account.rights)||v.loaded&&!v.people.includes(v.r.editor))
  let st,task=Promise.resolve(),timer
  const get=(key,tab=true)=>{
    try{
      const data=(tab?storage||sessionStorage:localStorage).getItem(key)
      if(data)return JSON.parse(data)
    }catch{}
    return cache.get(key)
  }
  function put(key,value,tab=true){
    if(value===null)cache.delete(key)
    else cache.set(key,value)
    try{
      const store=tab?storage||sessionStorage:localStorage
      if(value===null)store.removeItem(key)
      else store.setItem(key,JSON.stringify(value))
      return true
    }catch{return false}
  }
  function setup(){
    const dept=s.thread.dept,base='mentor:rooms:12:'+dept+':'
    if(st?.base===base)return st
    const saved=get(base+'view')||{}
    st={dept,base,me:s.account?.id||(localUser(saved.me)?saved.me:'anna'),selected:uuid(saved.id)?saved.id:'',
      tab:['work','study','talk','history'].includes(saved.tab)?saved.tab:'work',filter:'all',cards:[],loaded:false,enter:false,
      people:team?[]:Object.keys(seats),r:null,draft:null,err:'',warning:'',remote:null}
    return st
  }
  function keep(v=st){put(v.base+'view',{id:v.selected,me:v.me,tab:v.tab})}
  const name=user=>who(user,team)
  const roomKey=(v,id)=>v.base+'room:'+id
  const draftKey=(v,type='doc')=>v.base+type+':'+v.selected+':'+v.me
  const call=(v,op,more={})=>post('rooms',{dept:v.dept,op,...more})
  function localRoom(v,id){
    const value=get(roomKey(v,id),false)
    if(!value)throw Error('Пространство недоступно в этом браузере.')
    return readRoom(value,v.dept)
  }
  function localSave(v,r){
    readRoom(r,v.dept)
    const key=roomKey(v,r.id)
    if(!put(key,r,false)){
      cache.delete(key)
      throw Error('Нет места для сохранения. Оставьте страницу открытой и скопируйте незавершённый текст.')
    }
  }
  function localList(v){
    const ids=new Set()
    const prefix=roomKey(v,'')
    try{
      for(let n=0;n<localStorage.length;n++){
        const key=localStorage.key(n)
        if(key?.startsWith(prefix))ids.add(key.slice(prefix.length))
      }
    }catch{}
    for(const key of cache.keys())if(key.startsWith(prefix))ids.add(key.slice(prefix.length))
    const cards=[]
    for(const id of ids)try{
      const r=localRoom(v,id)
      if(r.id===id&&seat(r,v.me))cards.push(summary(r,v.me))
    }catch{}
    return cards.sort((a,b)=>b.updated-a.updated)
  }
  async function load(v){
    if(team){
      const {people,cards}=await call(v,'list')
      v.cards=cards;v.people=people
    }else v.cards=localList(v)
    v.loaded=true;v.err=''
  }
  const read=(v,id,seq=0)=>team?call(v,'read',{id,seq}):localRoom(v,id)
  function savedText(v){
    return v.warning||(v.draft?'Сохраняем изменения…':v.r?'Сохранено · '+date(v.r.updated)+' · версия '+v.r.seq:'')
  }
  function saved(v){
    const node=$('#rm-saved')
    if(node&&st===v){node.textContent=savedText(v);node.classList.toggle('rm-warn',!!v.warning)}
  }
  function changed(v,more){
    v.remote=more
    const box=$('#rm-update')
    if(box&&st===v)box.innerHTML=info('Доступна более свежая версия. Сверьте её с открытой работой.')+rb('compare','Сверить изменения','','button','RefreshCw')
  }
  function draw(v,top=false){
    if(st!==v||s.page!=='rooms')return
    const pos=$('#content')?.scrollTop||0
    render()
    if($('#content'))$('#content').scrollTop=top?0:pos
  }
  function list(v){
    v.r=null;v.selected='';v.tab='work';v.draft=null;v.remote=null;v.left=null;v.err='';v.warning=''
    keep(v)
  }
  function show(v,r,tab='work'){
    if(st!==v)return
    v.r=r;v.selected=r.id;v.tab=tab==='study'&&r.spec.kind!=='lesson'?'work':tab
    v.draft=null;v.warning='';v.err='';v.remote=null;v.left=null
    const unfinished=get(draftKey(v))
    if(unfinished?.doc){
      try{
        const doc=readDoc(unfinished.doc,r.spec.steps.length)
        if(unfinished.revision===r.revision&&r.editor===v.me&&!r.offer&&!r.finished){
          v.draft=doc;v.warning='Восстановлен незаписанный текст. Нажмите «Сохранить сейчас».'
        }else if(JSON.stringify(doc)!==JSON.stringify(r.doc)){
          v.left=doc
          v.err='В этой вкладке есть более ранний неопубликованный текст. Откройте «Сверить изменения».'
        }
      }catch{put(draftKey(v),null)}
    }
    keep(v);close()
    if(s.page!=='rooms'){location.hash='rooms';return}
    draw(v,true)
  }
  function page(){
    const v=setup()
    const inner=!v.r?dashboard({me:v.me,team,cards:v.cards,filter:v.filter,loaded:v.loaded,error:v.err}):
      roomPage({r:v.draft?{...v.r,doc:v.draft}:v.r,me:v.me,team,tab:v.tab,saveState:savedText(v),answer:get(draftKey(v,'answer')),err:v.err,recoverable:recoverable(v)})
    return '<div class="fd rm-shell">'+inner+(v.r&&v.left?rb('compare','Сверить изменения','','button','History'):'')+'</div>'
  }
  function afterRender(){
    const v=setup()
    if(s.page!=='rooms'){v.enter=false;return}
    if(v.enter)return
    v.enter=true
    run(async()=>{
      if(v!==st)return
      try{
        await load(v)
        if(v.selected&&v.cards.some(c=>c.id===v.selected&&c.access==='active')){
          const r=await read(v,v.selected)
          if(v!==st||s.page!=='rooms'||$('#dialog')?.open)return
          if(!v.r)show(v,r,v.tab)
          else if(v.r.seq!==r.seq)changed(v,r)
          return
        }
        list(v);draw(v)
      }catch(err){
        v.err='Не удалось открыть пространство. Проверьте подключение и доступ к команде.'
        draw(v)
      }
    }).catch(()=>{})
  }
  function run(fn){
    const promise=task.then(fn)
    task=promise.catch(()=>{})
    return promise
  }
  // Для изменений документа проверяем отдельно и версию работы, и редактора.
  // Новое сообщение участника во время набора текста не уничтожает правку.
  async function mutate(v,r,action,input={}){
    const send=async current=>{
      if(team)return call(v,'change',{id:r.id,seq:current.seq,action,input})
      const change=()=>{
        const latest=localRoom(v,r.id)
        if(current.seq!==latest.seq)throw tooOld()
        let next=advance(latest,v.me,action,input,localUser)
        if(action==='invite')next=advance(next,input.id,'join',{},localUser)
        localSave(v,next)
        return next
      }
      return navigator.locks?.request?navigator.locks.request(roomKey(v,r.id),change):change()
    }
    // Несколько учеников могут отправить решения или пройти шаг одновременно.
    // Каждую попытку сверяем с исходным состоянием именно того, что меняется.
    const learner=room=>room.learners.find(x=>x.id===(['approve','revise'].includes(action)?input.id:v.me))
    const compatible=fresh=>{
      if(fresh.finished)return false
      if(action==='post')return true
      if(['study','submit','approve','revise'].includes(action)){
        return !!learner(r)&&fresh.spec.practice===r.spec.practice&&
          JSON.stringify(learner(fresh))===JSON.stringify(learner(r))
      }
      if(fresh.revision!==r.revision)return false
      if(['accept','refuse','cancel'].includes(action))return !!r.offer&&!!fresh.offer
      return fresh.editor===v.me&&!fresh.offer&&['save','mark','offer'].includes(action)
    }
    let next,base=r
    for(let i=0;;i++){
      try{next=await send(base);break}
      catch(err){
        if(err.status!==409)throw err
        const fresh=await read(v,r.id)
        if(fresh.seq<=base.seq||i>=5||!compatible(fresh)){
          changed(v,fresh);throw tooOld()
        }
        base=fresh
      }
    }
    if(v.selected===r.id&&!next.left){v.r=next;v.remote=null;v.err=''}
    return next
  }
  function cacheEdit(v){
    try{
      const clean=readDoc(v.draft,v.r.spec.steps.length)
      put(draftKey(v),{revision:v.r.revision,doc:clean})
      return true
    }catch{
      v.warning=draftError
      return false
    }
  }
  function buffer(v,doc,schedule=true){
    v.draft=doc;v.warning=''
    const safe=cacheEdit(v)
    saved(v)
    clearTimeout(timer)
    if(schedule&&safe)timer=setTimeout(()=>run(()=>flush(v)).catch(()=>{}),950)
  }
  async function flush(v,action='save',extra={}){
    if(!v.r||!v.draft&&action==='save')return
    const captured=v.draft||v.r.doc
    try{
      const doc=readDoc(captured,v.r.spec.steps.length)
      await mutate(v,v.r,action,{...extra,doc})
      if(v.draft===captured||!v.draft){
        v.draft=null;put(draftKey(v),null)
      }else cacheEdit(v)
      v.warning=''
      saved(v)
    }catch(err){
      v.warning=err instanceof TypeError?draftError:'Изменения не сохранены. '+err.message
      saved(v)
      throw err
    }
  }
  const canWrite=v=>v.r?.editor===v.me&&!v.r.offer&&!v.r.finished
  function input(field){
    const v=setup(),r=v.r
    if(field.form?.id==='rm-create'&&field.name==='text'&&v.build){
      Object.assign(v.build.doc,{text:field.value,focus:'text',cursor:field.selectionStart})
      return
    }
    if(field.form?.id==='rm-practice'&&field.name==='answer'&&r){
      try{cleanText(field.value,3000);put(draftKey(v,'answer'),field.value)}catch{put(draftKey(v,'answer'),null)}
      return
    }
    if(field.form?.id!=='rm-content'||!canWrite(v))return
    const d=clone(v.draft||r.doc),k=field.name
    if(['text','brief','next','blocker','deadline'].includes(k))d[k]=field.value
    else if(k==='stepNote')d.notes[d.step]=field.value
    else if(/^answer\d+$/.test(k))d.questions[Number(k.slice(6))].answer=field.value
    else return
    if(cursorField(d,k)!==undefined){
      d.focus=k;d.cursor=field.selectionStart??0
      if($('#rm-caret'))$('#rm-caret').textContent='Позиция '+(d.cursor+1)
    }
    buffer(v,d)
  }
  function caret(el){
    const v=st
    if(el?.form?.id==='rm-create'&&el.name==='text')return input(el)
    if(el?.form?.id!=='rm-content'||!canWrite(v))return
    const d=v.draft||v.r.doc
    if(el.value!==cursorField(d,el.name))return
    if(el.selectionStart===d.cursor&&el.name===d.focus)return
    input(el)
  }
  function focus(v){
    const d=v.draft||v.r?.doc
    if(!d)return
    const el=$('#rm-content')?.elements[d.focus]
    if(!el)return
    const details=el.closest('details')
    if(details)details.open=true
    el.focus({preventScroll:true})
    el.setSelectionRange(d.cursor,d.cursor)
    if(el.tagName==='TEXTAREA'&&el.scrollHeight>el.clientHeight){
      // Высота части текста до курсора зависит от реальной ширины и переноса строк.
      const probe=el.cloneNode(false)
      probe.removeAttribute('name');probe.removeAttribute('required')
      probe.setAttribute('aria-hidden','true');probe.tabIndex=-1
      Object.assign(probe.style,{position:'fixed',visibility:'hidden',left:'0',top:'0',height:'1px',minHeight:'0',maxHeight:'1px',width:el.clientWidth+'px',boxSizing:'border-box',border:'0',overflow:'hidden'})
      probe.value=el.value.slice(0,d.cursor)+'\u200b'
      el.after(probe)
      el.scrollTop=Math.max(0,probe.scrollHeight-el.clientHeight/2)
      probe.remove()
    }
    el.scrollIntoView({block:'center'})
  }
  function editForm(v){
    modal(v.build.spec.kind==='lesson'?'Групповой урок':'Новый рабочий процесс',editorForm(v.build,team))
  }
  async function start(v,source){
    const data=seed(s,source)
    const field=source.startsWith('brief-')?$('#question'):null
    const pending=!!field?.value.trim()
    if(team)await load(v)
    if(v!==st)return
    const people=v.people.filter(id=>id!==v.me)
    v.build={...data,people,pending,invite:team?[]:people.slice(0,2)}
    editForm(v)
  }
  function adjust(v,remove){
    const form=$('#rm-create')
    if(!form||!v.build)return
    const {spec,doc,invite}=draftInput(v.build,formValues(form))
    if(remove!==undefined){
      if(spec.steps.length<=1||!spec.steps[remove])return
      if((doc.done.includes(remove)||doc.notes[remove]||spec.steps[remove].guide)&&!window.confirm('Убрать этот шаг и его заметку из создаваемого пространства?'))return
      spec.steps.splice(remove,1);doc.notes.splice(remove,1)
      doc.done=doc.done.filter(i=>i!==remove).map(i=>i>remove?i-1:i)
      doc.step=Math.min(doc.step>remove?doc.step-1:doc.step,spec.steps.length-1)
    }else if(spec.steps.length<12){spec.steps.push({name:'',guide:'',check:''});doc.notes.push('')}
    v.build={...v.build,spec,doc,invite}
    editForm(v)
    $('#rm-create')?.elements['name'+(remove??spec.steps.length-1)]?.focus()
  }
  async function create(v){
    const {spec,doc,invite}=v.build
    let r
    if(team)r=await call(v,'create',{input:{spec,doc,invite}})
    else{
      r=createRoom(v.me,v.dept,{spec,doc,invite},localUser)
      for(const id of invite)r=advance(r,id,'join',{},localUser)
      localSave(v,r)
    }
    v.build=null
    show(v,r)
  }
  function members(v){
    modal('Участники пространства',memberDialog(v.r,v.me,team,v.people.filter(id=>!seat(v.r,id))))
  }
  function compare(v){
    const newer=v.remote||v.r,old=v.left||v.draft||v.r.doc
    modal('Сверить изменения',wrap(info('Открытая копия останется здесь до выбора версии. При переходе к свежей версии местный несохранённый текст будет отброшен.')+
      '<h3>В этой вкладке</h3>'+docSummary(v.r.spec,old)+row(rb('copy','Скопировать мой текст','','button','Copy'))+
      '<h3>Общая версия · '+newer.seq+'</h3>'+docSummary(newer.spec,newer.doc)+
      row(rb('latest','Перейти к общей версии','','primary'),rb('back','Отмена'))))
  }
  function toFile(r){
    const blob=new Blob([JSON.stringify({format:'happy-workspace-1',room:r})],{type:'application/json'})
    if(blob.size>maxFile)throw Error('Файл превышает лимит 2,4 МБ.')
    const link=document.createElement('a'),url=URL.createObjectURL(blob)
    link.href=url;link.download='Happy-Workspace-'+r.id.slice(0,8)+'-v'+r.seq+'.json';link.click()
    setTimeout(()=>URL.revokeObjectURL(url),20000)
  }
  async function openImport(v,file){
    if(!file||file.size>maxFile)throw Error('Выберите файл рабочего пространства до 2,4 МБ.')
    const r=readSpaceFile(await file.text(),v.dept)
    const current=get(roomKey(v,r.id),false)
    if(current&&current.seq>=r.seq)throw Error('В этом браузере уже есть эта или более новая версия. Откройте её в списке пространств.')
    v.upload=r
    modal('Принять пространство',`<form id="rm-import-confirm" class="fd rm-dialog"><h3>${e(r.spec.title)}</h3>
      ${info('Файл не подтверждает личность автора. Сверьте версию с отправителем. '+(current?'При открытии местная версия '+current.seq+' заменится версией '+r.seq+'.':'Будет открыта версия '+r.seq+'.'))}
      ${docSummary(r.spec,r.doc)}${select('member','Кто открывает',r.members.map(x=>[x,name(x)]),r.offer?.to||r.editor)}
      ${check('agree','Проверил источник, учебный отдел и состав работы. Открыть эту версию.',true)}${ok('Открыть пространство')}</form>`)
  }
  async function act(key,id){
    const v=setup()
    if(key==='back')return close()
    if(key==='new')return start(v,id)
    if(key==='include-draft'&&v.build?.pending){
      const f=$('#rm-create'),field=$('#question')
      if(!f||!field?.value.trim())return
      const next=draftInput(v.build,formValues(f))
      const prefix=next.doc.text?next.doc.text+'\n\n':''
      const body=prefix+field.value
      cleanText(body,16000,1)
      Object.assign(next.doc,{text:body,focus:'text',cursor:prefix.length+field.selectionStart})
      v.build={...v.build,...next,pending:false}
      editForm(v)
      const box=$('#rm-create').elements.text
      box.focus();box.setSelectionRange(next.doc.cursor,next.doc.cursor)
      return
    }
    if(key==='step-add')return adjust(v)
    if(key==='step-remove')return adjust(v,Number(id))
    if(key==='edit')return editForm(v)
    if(key==='tab'&&!v.r){v.filter=id;return draw(v)}
    if(key==='home'){
      if(v.r)await flush(v)
      list(v);v.filter='all';close()
      if(s.page==='rooms'){await load(v);draw(v,true)}
      else location.hash='rooms'
      return
    }
    if(!team&&key==='import'){
      return modal('Открыть файл пространства',`<form id="rm-import" class="fd rm-dialog">${info('Откройте JSON рабочего пространства Happy Mentor из своего учебного отдела. Используйте файлы только от знакомого отправителя.')}<label>Файл пространства<input type="file" name="file" accept=".json,application/json" required></label>${ok('Посмотреть перед приёмом')}</form>`)
    }
    if(!v.r){
      if(key==='refresh'){await load(v);return draw(v)}
      if(key==='open')return show(v,await read(v,id))
      if(key==='join'||key==='decline'){
        const card=v.cards.find(c=>c.id===id)
        if(!card)return
        const reply=seq=>call(v,'change',{id,seq,action:key,input:{}})
        let data,seq=card.seq
        for(let i=0;;i++){
          try{data=await reply(seq);break}
          catch(err){
            if(err.status!==409)throw err
            await load(v)
            const updated=v.cards.find(c=>c.id===id)
            if(updated?.access!=='invited'||updated.seq<=seq||i>=5){draw(v);throw tooOld()}
            seq=updated.seq
          }
        }
        if(!data.left)return show(v,data)
        await load(v);draw(v);return
      }
    }
    if(key==='identity'&&!team){
      await flush(v)
      const choices=v.r?v.r.members:v.people
      return modal('Передайте экран коллеге',wrap(info('Учебные профили работают за одним экраном без паролей. Для отдельных учётных записей нужен командный запуск.')+
        choices.map(id=>rb('switch',name(id)+(id===v.me?' · вы':v.r?.offer?.to===id?' · принять работу':v.r?.editor===id?' · ведёт':''),id,v.r?.offer?.to===id?'primary':'button','UserRound')).join('')))
    }
    if(key==='switch'&&!team&&localUser(id)){
      if(v.r&&!v.r.members.includes(id))return
      await flush(v)
      v.me=id;v.tab='work';v.filter='all';v.left=null;close();keep(v)
      if(v.r)show(v,localRoom(v,v.r.id))
      else{await load(v);draw(v)}
      return
    }
    if(!v.r)return
    if(key==='focus'||key==='focus-here')return focus(v)
    if(key==='copy')return navigator.clipboard.writeText((v.left||v.draft||v.r.doc).text).then(()=>notice('Текст скопирован.'))
    if(key==='compare')return compare(v)
    if(key==='latest'){
      const latest=await read(v,v.r.id)
      v.left=null;put(draftKey(v),null);show(v,latest,v.tab);return
    }
    if(key==='refresh'&&(v.left||v.remote))return compare(v)
    if(key==='save'){await flush(v);notice('Работа сохранена.');return}
    if(key==='mark'){
      return modal('Контрольная точка',`<form class="fd rm-dialog" id="rm-mark">${info('Сохранятся текст, место курсора, шаги, условия и вопросы. Вы сможете вернуться к этой версии из истории.')}
        ${box('label','Что зафиксировать?','Шаг '+(v.r.doc.step+1)+' · '+v.r.spec.steps[v.r.doc.step].name.slice(0,75),100,1,'required')}${ok('Сохранить версию','Pin')}</form>`)
    }
    if(key==='toggle'||key==='advance'){
      const d=clone(v.draft||v.r.doc),spec=v.r.spec
      if(!canWrite(v)){
        const a=spec.steps[Number(id)]
        if(a)return modal(a.name,wrap(info(a.guide||spec.title)+info(a.check||spec.criterion)+info(d.notes[id]||'У шага пока нет заметки.')))
        return
      }
      const last=d.step
      if(key==='toggle'){
        if(d.done.includes(last))d.done=d.done.filter(i=>i!==last)
        else{
          d.done.push(last)
          const next=spec.steps.findIndex((_,i)=>!d.done.includes(i))
          if(next>=0)d.step=next
        }
      }else if(spec.steps[Number(id)])d.step=Number(id)
      if(last!==d.step&&d.focus==='stepNote'){d.focus='text';d.cursor=d.text.length}
      if(last!==d.step&&d.next===spec.steps[last].name)d.next=spec.steps[d.step].name
      buffer(v,d,false);await flush(v);draw(v)
      if(innerWidth<800)$('.rm-sheet')?.scrollIntoView({block:'start'})
      return
    }
    await flush(v)
    const r=v.r
    switch(key){
      case 'refresh':{
        await load(v)
        const current=await read(v,r.id)
        show(v,current,v.tab);return
      }
      case 'list':list(v);await load(v);return draw(v,true)
      case 'tab':v.tab=id;keep(v);return draw(v)
      case 'members':if(team)await load(v);return members(v)
      case 'withdraw':await mutate(v,r,'withdraw',{id});draw(v);return members(v)
      case 'handoff':return modal('Передать работу',handoffDialog(r,team))
      case 'recover':
        if(!recoverable(v))return notice('Возврат роли недоступен. Обновите список участников.')
        return modal('Вернуть роль редактора',`<form id="rm-recover" data-editor="${e(r.editor)}" data-room="${e(r.id)}" data-seq="${r.seq}" class="fd rm-dialog">
          ${info('Текущий редактор · '+name(r.editor)+'. Сохраним копию документа и основание в журнале. Незавершённое предложение передачи будет отменено.')}
          ${box('reason','Почему нужно вернуть роль','',360,3,'required minlength="8"')}
          ${check('confirmed','Проверил, что редактор недоступен. Принимаю ответственность за документ.',true)}
          ${ok('Вернуть редактирование','RotateCcw')}</form>`)
      case 'cancel':case 'refuse':case 'accept':case 'reopen':
        await mutate(v,r,key);v.tab='work';keep(v);draw(v)
        if(key==='accept'){focus(v);notice('Работа принята. Вы продолжаете в том же документе.')}
        return
      case 'teach':return modal('Урок в этом пространстве',`<form id="rm-teach" class="fd rm-dialog">
        <h3>${e(r.spec.title)}</h3>
        ${info('Группа, задача, история, общий прогресс и место остановки сохранятся. Каждый участник отдельно пройдёт шаги плана, выполнит практику и получит отзыв коллеги.')}
        ${box('practice','Самостоятельное задание для каждого','',1400,4,'required minlength="5"','Дайте похожую задачу с новыми данными. Что проверить и как показать результат?')}
        ${info('Критерии проверки · '+r.spec.criterion)}
        ${check('ready','Для завершения потребуются минимум двое участников и принятая практика каждого. Отменить урок можно до первой учебной отметки.',true)}
        ${ok('Добавить урок','GraduationCap')}</form>`)
      case 'unteach':return modal('Отменить групповой урок?',`<form id="rm-unteach" class="fd rm-dialog">
        ${info('Самостоятельное задание будет убрано. Общий документ и отметки рабочего плана сохранятся.')}
        ${ok('Вернуться к рабочему процессу')}</form>`)
      case 'study':await mutate(v,r,'study',{step:Number(id)});return draw(v)
      case 'review':{
        const learner=r.learners.find(x=>x.id===id)
        if(!learner||id===v.me||!reviewable(learner))return
        const blocked=equationConflict(learner.answer)
        return modal('Проверка работы · '+name(id),`<form id="rm-review" data-id="${e(id)}" class="fd rm-dialog">
          ${info(r.spec.practice)}<b>Решение коллеги</b><p class="rm-pre">${e(learner.answer)}</p>
          ${info('Критерии · '+r.spec.criterion)}
          ${reviewPrompt(reviewWarnings(r.spec,learner.answer),blocked)}
          ${select('decision','Ваш вывод',[['','Выберите результат'],...(blocked?[]:[['approve','Принять решение']]),['revise','Вернуть на доработку']])}
          ${box('feedback','Что проверено и что стоит повторить','',600,3,'required minlength="5"')}
          ${ok('Отправить отзыв группе')}</form>`)
      }
      case 'finish':return modal('Завершение работы',finishDialog(r))
      case 'point':{
        const p=r.points.find(x=>x.seq===Number(id))
        if(!p)return
        return modal(p.label,wrap(docSummary(r.spec,p.doc,true)+(canWrite(v)?`<form id="rm-restore" data-id="${p.seq}">
          ${check('restore','Вернуться к этой версии. Текущий результат сохранится отдельной контрольной точкой.',true)}${ok('Восстановить документ','RotateCcw')}</form>`:'')))
      }
      case 'ask':return modal('Новый вопрос',`<form class="fd rm-dialog" id="rm-ask">
        ${box('ask','Что нужно выяснить?','',480,3,'required')}${check('blocking','Обязателен до завершения',false,true)}${ok('Добавить вопрос')}</form>`)
      case 'export':if(!team)return modal('Сохранить файл пространства',`<form id="rm-export" class="fd rm-dialog">
        <h3>${e(r.spec.title)} · версия ${r.seq}</h3>
        ${info('В файл войдут общий документ, план, вопросы, опубликованные решения и отзывы, сообщения, журнал и контрольные точки. Личные черновики и другие диалоги исключены.')}
        ${docSummary(r.spec,r.doc)}<small>Файл без шифрования. Новые правки в отдельных файлах автоматически не объединяются. Продолжайте по очереди из последней версии.</small>
        ${check('export','Проверил содержимое пространства и могу передать его участникам',true)}
        ${ok('Скачать JSON','Download')}</form>`)
    }
  }
  async function submit(form,data){
    const v=setup(),kind=form.id.slice(3)
    if(kind==='create'){
      const next=draftInput(v.build,data)
      if(next.spec.steps.some(x=>!x.name.trim()))throw Error('Укажите действие для каждого шага.')
      const input=confirmInput(next)
      v.build={...v.build,...input}
      return modal('Проверка пространства',createPreview(input,team))
    }
    if(kind==='confirm'&&data.ok)return create(v)
    if(kind==='import'&&!team)return openImport(v,form.elements.file.files[0])
    if(kind==='import-confirm'&&!team&&data.agree){
      const r=v.upload
      if(!r?.members.includes(data.member))return
      if(get(roomKey(v,r.id),false)?.seq>=r.seq)throw tooOld()
      localSave(v,r);v.me=data.member;v.upload=null;v.left=null;return show(v,r)
    }
    if(kind==='content'){await flush(v);return}
    if(!v.r)return
    const r=v.r
    if(kind==='offer'&&data.agree){
      await flush(v,'offer',{to:data.to,message:data.message})
      close();draw(v,true)
      if(!team)notice('Переключите участника сверху или сохраните файл для коллеги.')
      return
    }
    if(kind==='recover'){
      if(!data.confirmed||!recoverable(v)||form.dataset.room!==r.id||Number(form.dataset.seq)!==r.seq||r.editor!==form.dataset.editor)
        return notice('Проверьте текущего редактора и подтвердите возврат заново.')
      await mutate(v,r,'recover',{editor:r.editor,confirmed:true,reason:data.reason})
      v.tab='work';keep(v);close();draw(v,true);focus(v)
      return
    }
    if(kind==='mark')await flush(v,'mark',{label:data.label})
    else if(kind==='ask'){
      const d=clone(v.draft||r.doc)
      d.questions.push({ask:cleanText(data.ask,480,1),answer:'',blocking:!!data.blocking})
      buffer(v,d,false);await flush(v)
    }else if(kind==='invite'&&data.give){
      await mutate(v,r,'invite',{id:data.member});draw(v);return members(v)
    }else if(kind==='teach'&&data.ready){
      await mutate(v,r,'teach',{practice:data.practice})
      v.tab='study';keep(v)
    }else if(kind==='unteach'){
      await mutate(v,r,'unteach')
      v.tab='work';keep(v)
    }else if(kind==='practice'&&data.share){
      await mutate(v,r,'submit',{answer:data.answer})
      put(draftKey(v,'answer'),null)
    }else if(kind==='review'){
      if(!['approve','revise'].includes(data.decision))return
      const pending=r.learners.find(x=>x.id===form.dataset.id)
      if(!pending||!reviewable(pending))return notice('Статус изменился. Откройте решение ещё раз.')
      if(data.decision==='approve'&&equationConflict(pending.answer))return notice('Попросите коллегу исправить расчёт.')
      if(data.decision==='approve'&&!data.verified&&reviewWarnings(r.spec,pending.answer).length){
        form.elements.verified?.focus()
        return notice('Проверьте расхождения и подтвердите сверку или верните работу на доработку.')
      }
      await mutate(v,r,data.decision,{id:form.dataset.id,feedback:data.feedback})
    }else if(kind==='post')await mutate(v,r,'post',{text:data.text,step:Number(data.step)})
    else if(kind==='finish'&&data.ready)await mutate(v,r,'finish')
    else if(kind==='restore'&&data.restore){await mutate(v,r,'restore',{seq:Number(form.dataset.id)});v.tab='work';keep(v)}
    else if(kind==='export'&&!team&&data.export){toFile(r);close();return}
    else return
    close();draw(v,kind==='teach'||kind==='unteach')
    if(kind==='mark')notice('Версия сохранена в истории.')
    if(kind==='restore')focus(v)
  }
  // Опрос останавливается вне раздела. Открытая форма и ввод имеют приоритет.
  async function sync(){
    const v=st
    if(!v||document.hidden||s.page!=='rooms'||s.busy||v.draft||v.remote||v.left||$('#dialog')?.open)return
    try{
      if(!v.r){
        const old=JSON.stringify(v.cards)
        await load(v)
        if(v===st&&s.page==='rooms'&&!v.r&&!$('#dialog')?.open&&old!==JSON.stringify(v.cards))draw(v)
        return
      }
      const r=v.r,next=await read(v,r.id,r.seq)
      if(v!==st||v.r!==r||v.draft||s.page!=='rooms'||next.unchanged||next.seq===r.seq)return
      if($('#dialog')?.open||document.activeElement?.closest?.('.rm-shell form')||$('#rm-post textarea')?.value||$('#rm-practice textarea')?.value){
        changed(v,next);return
      }
      v.r=next;v.warning='';v.err='';draw(v)
    }catch{if(v===st){v.warning='Обновление недоступно. Проверьте подключение.';saved(v)}}
  }
  const handle=fn=>run(fn).catch(err=>{
    notice(err instanceof SyntaxError?'Проверьте формат файла пространства.':err instanceof TypeError?draftError:err.message==='PILOT_DENIED'?'Действие недоступно этому участнику.':err.message==='REVIEW_CONFLICT'?tooOld().message:err.message)
  })
  document.addEventListener('selectionchange',()=>caret(document.activeElement))
  window.addEventListener('pagehide',()=>{if(st?.draft)cacheEdit(st)})
  window.addEventListener('focus',()=>run(sync))
  setInterval(()=>run(sync),6000)
  return s.rooms={page,afterRender,input,action:(key,id)=>handle(()=>act(key.slice(3),id)),submit:(form,data)=>handle(()=>submit(form,data))}
}
