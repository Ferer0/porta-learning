import { e, btn, tool } from './views.mjs'
import { icon } from './icons.mjs'
import { categories, insertNote, normalizeNote } from './pocket.mjs'
import { safeVaultLink } from './privacy.mjs'
import { roleProfile } from './profile.mjs'

const currentProfile=s=>s.thread??s.state.profile??{}
function sample(s){
  const {dept,role}=currentProfile(s)
  const {goal,focus,example,check}=roleProfile(dept,role)
  return [
    {id:'task',title:goal,category:'Совет',text:focus},
    {id:'case',parentId:'task',title:'Учебный пример',category:'Совет',text:example},
    {id:'check',parentId:'task',title:'Как себя проверить',category:'Совет',text:check},
  ]
}
const canAddSample=(notes,rows)=>notes.length+rows.length<=200&&!rows.some(row=>notes.some(n=>n.text===row.text))
const categoryIcon=category=>['CodeXml','Lightbulb','SlidersHorizontal','LockKeyhole'][categories.indexOf(category)]??'Bookmark'
const fold=(value='')=>value.trim().toLowerCase().replaceAll('ё','е')
const matches=(note,query)=>fold(note.title+'\n'+note.text).includes(query)
const directReference=note=>note.category===categories[3]||
  /(?:1password\.(?:com|eu|ca)|bitwarden\.(?:com|eu))\b/i.test((note.title+' '+note.text).normalize('NFKC').replace(/\p{Cf}/gu,''))
export function isReference(note,notes){
  if(!Array.isArray(notes)||!note.parentId)return directReference(note)
  const byId=new Map(notes.map(n=>[n.id,n])),seen=new Set()
  let current=note
  while(current){
    if(directReference(current)||seen.has(current.id))return true
    if(!current.parentId)return false
    seen.add(current.id)
    current=byId.get(current.parentId)
  }
  return true
}
const element=id=>globalThis.document?.getElementById(id)
const closeDialog=()=>element('dialog')?.close()
function graphState(s){
  const ui=s.graph??={focus:'',query:'',category:''}
  const {dept,role}=currentProfile(s)
  if(ui.dept!==undefined&&(ui.dept!==dept||ui.role!==role))Object.assign(ui,{focus:'',query:'',category:''})
  return Object.assign(ui,{dept,role})
}

// Связи в хранилище идут вверх. Для экрана и экспорта строим обратный
// индекс, сохраняя один и тот же порядок ячеек в графе, чате и копии.
function indexNotes(notes){
  const byId=new Map(notes.map(note=>[note.id,{note,children:[],size:1,private:isReference(note)}]))
  const roots=[]
  for(const node of byId.values()){
    const parent=byId.get(node.note.parentId)
    if(parent)parent.children.push(node)
    else roots.push(node)
  }
  function count(node){
    for(const child of node.children){
      // Дочернюю запись закрытой ветки нельзя унести в чат в обход родителя.
      if(node.private)child.private=true
      node.size+=count(child)
    }
    return node.size
  }
  roots.forEach(count)
  return {byId,roots}
}
function walk(root,visit,depth=0){
  visit(root,depth)
  for(const child of root.children)walk(child,visit,depth+1)
}

// Не переносим ссылки на хранилища, включая ссылки в обычных заметках.
// Выбираем только поля закладки. Личные данные не входят в запрос к модели.
function portableBranch(root){
  const nodes=[]
  function add(node,parentId){
    if(node.private)return
    const item={id:node.note.id,...normalizeNote(node.note)}
    if(parentId)item.parentId=parentId
    nodes.push(item)
    for(const child of node.children)add(child,item.id)
  }
  add(root)
  return nodes
}
function branchText(nodes){
  const labels=new Map(),numbers=new Map()
  return nodes.map(({id,parentId,title,text})=>{
    const order=(numbers.get(parentId)??0)+1
    numbers.set(parentId,order)
    const label=(labels.get(parentId)??'')+order+'.'
    labels.set(id,label)
    return `${label} ${title}\n${text}`
  }).join('\n\n')
}

function meta({note,size}){
  const title=note.category===categories[3]?'Хранилище':note.category
  return `<span class="graph-meta">${icon(categoryIcon(note.category),15)}${e(title)}
    ${size>1?`<span title="Вложенных ячеек — ${size-1}">${icon('Network',14)}${size-1}</span>`:''}</span>`
}
export function memoGraph(clips,memos){
  const linked=new Map(memos.filter(m=>m.sourceClip).map(m=>[m.sourceClip,m]))
  const items=clips.map(c=>{
    const row=linked.get(c.id)
    const source=c.topic||'Из чата'
    return `<article class="hm-card hint-node" id="tip-clip-${e(c.id)}" tabindex="-1">
      <small>${icon('Network',16)} Личный черновик · ${e(source)}</small>
      <p class="hm-pre">${e(c.text)}</p>
      <div class="hm-line">${btn('hub-clip','Уточнить в чате','MessagesSquare','button',c.id)}
        ${btn('hub-repeat-clip','Повторить','RotateCcw','button',c.id)}
        ${btn('hub-remove','Удалить фрагмент','Trash2','plain',c.id)}</div>
      <div class="hint-child">${row?btn('memo-open',row.title,'BookOpen','button',row.id)+btn('memo-edit','Изменить','PencilLine','plain',row.id)
        :btn('hub-to-memo','Оформить памятку','PencilLine','primary',c.id)}</div>
    </article>`
  })
  return items.length?`<section class="hm-branches"><h3>Из чатов · ${items.length}</h3>
    <div class="hm-grid" aria-label="Граф личных памяток">${items.join('')}</div></section>`:''
}
function shortcuts(node){
  const {id,title}=node.note
  return `<div class="graph-shortcuts">${btn('graph-add','Ячейка','Plus','graph-plus',id,`aria-label="Добавить ячейку к «${e(title)}»"`)}
    ${node.private?'':tool('graph-copy',`Копировать ветку «${title}»`,'Copy',id)+tool('graph-chat',`Открыть ветку «${title}» в новом чате`,'MessagesSquare',id)}</div>`
}
function card(node,example){
  const {id,title,text}=node.note
  const body=`${meta(node)}<b>${e(title)}</b><span class="graph-excerpt">${node.private?'Открывается только здесь':e(text.slice(0,200))}</span>`
  return `<article class="graph-card">${example?`<div class="graph-face">${body}</div>`:
    `<button type="button" class="graph-face" data-act="graph-open" data-value="${e(id)}" aria-label="Открыть ветку «${e(title)}»">${body}</button>${shortcuts(node)}`}</article>`
}

// В обзоре держим начало широкой ветки на экране. Внутри неё,
// при поиске и при копировании доступны все уровни и все ячейки.
function treeItem(node,example,levels,extend=false){
  const children=levels?node.children.slice(0,3):[]
  const rows=children.reduce((count,n)=>count+Math.max(1,n.children.length),0)
  const deep=levels===2&&rows<=4&&children.some(child=>child.children.length)
  const items=children.map(child=>treeItem(child,example,deep?1:0))
  const more=levels&&node.children.length>children.length
  if(extend||more){
    const button=extend?btn('graph-add','Продолжить ветку','Plus','graph-card graph-slot',node.note.id):
      btn('graph-open','Показать всю ветку','ArrowRight','graph-card graph-slot',node.note.id)
    items.push(`<li class="graph-item">${button}</li>`)
  }
  return `<li class="graph-item${items.length?' graph-fork':''}${deep?' graph-deep':''}">${card(node,example)}
    ${items.length?`<ul class="graph-kids">${items.join('')}</ul>`:''}</li>`
}
export function noteList(notes,query='',category='Все'){
  const q=fold(query),filter=category&&category!=='Все'
  const hits=[...indexNotes(notes).byId.values()].filter(({note})=>
    (!filter||note.category===category)&&matches(note,q))
  const status=`<div class="graph-status"><span role="status">Закладок — ${hits.length}</span>
    ${q||filter?btn('graph-reset','Сбросить','X','plain'):''}</div>`
  if(!hits.length)return status+`<p class="graph-nothing">${notes.length?'Совпадений нет. Измените запрос или категорию.':'Здесь появятся ваши закладки. Нажмите «Добавить» или сохраните ответ наставника.'}</p>`
  return status+`<div class="graph-read">${hits.map(node=>{
    const {id,title}=node.note
    return `<article class="graph-entry" data-depth="0">
      <div class="between">${meta(node)}<div class="row">
        ${node.private?'':tool('graph-chat','Открыть в чате «'+title+'»','MessagesSquare',id)}
        ${tool('graph-edit','Изменить «'+title+'»','PencilLine',id)}
        ${node.private?'':tool('graph-copy-text','Копировать «'+title+'»','Copy',id)}
        ${tool('graph-delete','Удалить «'+title+'»','Trash2',id)}
      </div></div>
      <h3>${btn('graph-open',title,'ArrowUpRight','plain',id)}</h3>${fullText(node)}
    </article>`
  }).join('')}</div>`
}
function overview(s){
  const {query,category}=graphState(s)
  const {notes}=s.state
  if(s.graph.flat)return noteList(notes,query,category)
  const example=!notes.length
  const rows=sample(s)
  const {roots,byId}=indexNotes(example?rows:notes)
  const q=fold(query)
  const filter=!example&&(q||category)
  const hits=filter?[...byId.values()].filter(({note})=>(!category||note.category===category)&&matches(note,q)):roots
  const addExample=canAddSample(notes,rows)?btn('graph-example','Добавить пример','Plus','button'):''
  const status=example?`<b>Пример ветки</b>${addExample}`:
    filter?`<span role="status">Найдено — ${hits.length}</span>${btn('graph-reset','Сбросить','X','plain')}`:
    `<span>${icon('Network',17)}Веток — ${roots.length}</span><span>Закладок — ${notes.length}</span>${addExample}`
  return `<div class="graph-status">${status}</div>
    ${hits.length?`<ul class="graph-map" aria-label="${filter?'Результаты поиска':'Карта закладок'}">${hits.map(node=>filter?`<li>${card(node,false)}</li>`:treeItem(node,example,2,notes.length===1)).join('')}</ul>`:
    '<p class="graph-nothing">Совпадений нет. Измените запрос или выберите другую категорию.</p>'}`
}
function filters({query,category}){
  return `<div class="graph-filters"><label class="graph-search">${icon('Search',18)}
    <input id="graph-query" type="search" aria-label="Поиск по закладкам" placeholder="Поиск по закладкам" value="${e(query)}" maxlength="160" autocomplete="off"></label>
    <div role="group" aria-label="Категория закладки" class="graph-pills">${['',...categories].map((c,j)=>
      btn('graph-filter',['Все','Команды','Советы','Настройки','Хранилище'][j],'','graph-pill',c,`aria-pressed="${category===c}"`)).join('')}</div></div>`
}
function fullText(node){
  const {text,category}=node.note
  const url=category===categories[3]&&safeVaultLink(text)
  return url?`<a class="external" href="${e(url)}" target="_blank" rel="noopener noreferrer">Открыть хранилище ${icon('ExternalLink',16)}</a>`:
    `<p class="response">${e(text)}</p>`
}
function entry(node,depth,byId){
  const {title,id,parentId}=node.note
  const above=byId.get(parentId)
  const heading=depth?`<h3><button type="button" data-act="graph-open" data-value="${e(id)}">${e(title)}${icon('ArrowUpRight',17)}</button></h3>`:
    `<h1 id="graph-heading" tabindex="-1">${e(title)}</h1>`
  return `<article class="graph-entry" data-depth="${Math.min(depth,3)}">
    ${depth>1?btn('graph-open',above.note.title,'CornerDownLeft','graph-parent',parentId):''}
    ${meta(node)}${heading}${fullText(node)}
    ${depth?shortcuts(node):`<div class="graph-controls row">
      ${btn('graph-add','Добавить ячейку','Plus','button',id)}
      ${destinations(node,byId,true).length?btn('graph-attach','Прикрепить','Link','button',id):''}
      ${parentId||node.size<byId.size?btn('graph-move','Перенести','Workflow','button',id):''}
      ${tool('graph-edit','Изменить ячейку','PencilLine',id)}
      ${node.private?'':tool('graph-copy-text','Копировать только текст ячейки','Copy',id)}
      ${tool('graph-delete','Удалить ячейку','Trash2',id)}</div>`}
    </article>`
}
function branch(s,root,byId){
  const {category,query}=graphState(s)
  const {id,parentId}=root.note
  const parent=byId.get(parentId)
  const entries=[]
  let hasPrivate=false
  walk(root,(node,depth)=>{
    if(node.private)hasPrivate=true
    entries.push(entry(node,depth,byId))
  })
  return `<div class="graph-trail">
    ${btn('graph-back',category||fold(query)?'К результатам':'Все ветки','ArrowLeft','plain')}
    ${parent?icon('ChevronRight',15)+btn('graph-open',parent.note.title,'','graph-parent',parentId):''}</div>
    <div class="graph-status"><span>${icon('Network',18)}Ячеек в ветке — ${root.size}</span>
    ${root.private?'':`<div class="row">${btn('graph-copy','Копировать ветку','Copy','button',id)}${btn('graph-chat','В новый чат','MessagesSquare','primary',id)}</div>`}</div>
    ${hasPrivate?'<p class="graph-hint">Ячейки со ссылками на хранилища и их ветки остаются здесь. Они не попадут в копию или чат.</p>':''}
    <div class="graph-read">${entries.join('')}</div>`
}
export function graphView(s){
  const ui=graphState(s)
  const {notes}=s.state
  const byId=ui.focus&&indexNotes(notes).byId
  const current=byId&&byId.get(ui.focus)
  if(current)return `<section class="graph">${branch(s,current,byId)}</section>`
  const {dept,role,mode}=currentProfile(s)
  const {goal}=roleProfile(dept,role)
  return `<section class="graph"><div class="between graph-head">
    <h1 id="graph-heading" tabindex="-1">Закладки</h1>${btn('graph-add','Добавить','Plus','primary')}</div>
    <div class="graph-pills" role="group" aria-label="Вид закладок">
      ${btn('graph-view','Карта','Network','graph-pill','tree',`aria-pressed="${!ui.flat}"`)}
      ${btn('graph-view','Список','Bookmark','graph-pill','list',`aria-pressed="${!!ui.flat}"`)}
    </div>
    <p class="graph-hint">${ui.flat?'Ищите по заголовку или тексту. Нажмите на название, чтобы открыть всю ветку.':mode==='pro'?
      `Для задачи «${e(goal)}» объедините в ветку рабочий приём, спорный случай и проверку результата.`:
      `Сохраните подсказку по задаче «${e(goal)}». Добавьте к ней две ячейки с примером и проверкой.`}</p>
    ${notes.length?filters(ui):''}
    <div id="graph-results" class="graph-board">${overview(s)}</div>
    <p class="graph-foot">${icon('Lock',15)}Личные записи остаются в этом браузере. Наставник не отправляет их модели.</p></section>`
}

export function noteForm(s,note,parent){
  const {dept,role}=currentProfile(s)
  const {goal,check,focus}=roleProfile(dept,role)
  return `<form id="graph-note" data-id="${e(note?.id)}" data-parent="${e(parent?.id)}" autocomplete="off">
    ${parent?`<p class="muted">В ветке «${e(parent.title)}»</p>`:''}
    <label>Название<input name="title" maxlength="100" required value="${e(note?.title)}" placeholder="${parent?'Как себя проверить':e(goal)}"></label>
    <fieldset class="graph-types"><legend>Категория</legend><div>${categories.map(category=>`
      <label><input type="radio" name="category" value="${e(category)}" ${category===(note?.category??categories[1])?'checked':''}>
      ${icon(categoryIcon(category),17)}${e(category)}</label>`).join('')}</div></fieldset>
    <label>Текст или ссылка<textarea name="text" rows="5" required maxlength="6500" placeholder="${e(parent?check:focus)}">${e(note?.text)}</textarea></label>
    <p class="muted">Не вводите пароли и личные данные. Для хранилища укажите HTTPS-ссылку на запись 1Password или Bitwarden без параметров и якоря.</p>
    <button class="primary" type="submit">Сохранить</button></form>`
}
function destinations(node,byId,attach){
  const excluded=new Set()
  if(attach){
    for(let n=node;n;n=byId.get(n.note.parentId))excluded.add(n.note.id)
    for(const child of node.children)excluded.add(child.note.id)
  }else{
    walk(node,n=>excluded.add(n.note.id))
    excluded.add(node.note.parentId)
  }
  return [...byId.values()].filter(n=>!excluded.has(n.note.id))
}
function picker(node,byId,attach){
  const {id,title,parentId}=node.note
  const options=destinations(node,byId,attach)
  const detach=!attach&&parentId
  if(!options.length&&!detach)return ''
  return `<form id="${attach?'graph-attach':'graph-move'}" data-id="${e(id)}">
    <p>${attach?`Выберите закладку, которую нужно перенести вместе с её веткой в «${e(title)}».`:
      `К какой закладке прикрепить «${e(title)}» вместе со всей веткой?`}</p>
    ${options.length?'<input type="search" id="graph-pick-query" aria-label="Найти закладку" placeholder="Найти закладку" autocomplete="off" maxlength="160">':''}
    <div class="graph-picker">
      ${detach?`<label><input type="radio" name="target" value="" required><span>Сделать отдельной веткой</span></label>`:''}
      ${options.map(({note})=>`<label><input type="radio" name="target" value="${e(note.id)}" required>
        <span>${e(note.title)}<small>${e(byId.get(note.parentId)?.note.title||note.category)}</small></span></label>`).join('')}
      <p class="muted" id="graph-no-match" hidden>Совпадений нет.</p></div>
    <button type="submit" class="primary">${attach?'Прикрепить':'Перенести'}</button></form>`
}
export function installGraph({s,modal,notice,persist,render,copy,openBranch}){
  const {state}=s
  const ui=graphState(s)
  let deleting
  function show(focus=''){
    ui.focus=focus
    render()
    element('graph-heading')?.focus({preventScroll:true})
  }
  function save(focus,message){
    closeDialog()
    if(!focus){ui.query='';ui.category=''}
    // Уведомление об ошибке хранилища должно остаться видимым.
    notice(message)
    persist()
    show(ui.flat&&!ui.focus?'':focus)
  }
  function results(){
    const area=element('graph-results')
    if(area)area.innerHTML=overview(s)
  }
  function action(act,val=''){
    if(!act?.startsWith('graph-'))return false
    if(act!=='graph-remove')deleting=undefined
    switch(act){
      case 'graph-close':closeDialog();return true
      case 'graph-back':show();return true
      case 'graph-view':ui.flat=val==='list';show();return true
      case 'graph-reset':ui.query='';ui.category='';show();return true
      case 'graph-filter':
        if(!val||categories.includes(val)){
          ui.category=val
          for(const pill of globalThis.document?.querySelectorAll('[data-act="graph-filter"]')??[])pill.setAttribute('aria-pressed',String(pill.dataset.value===val))
          results()
        }
        return true
      case 'graph-example':{
        const rows=sample(s)
        if(!canAddSample(state.notes,rows))return true
        const draft={notes:[...state.notes]}
        for(const row of rows)insertNote(draft,{...row,parentId:row.parentId?draft.notes[0].id:''})
        state.notes=draft.notes
        save('','Пример добавлен в закладки.')
        return true
      }
    }
    const {byId}=indexNotes(state.notes)
    const node=byId.get(val)
    if(!node){
      if(act==='graph-add'&&!val)modal('Новая закладка',noteForm(s))
      else notice('Закладка уже недоступна.')
      return true
    }
    const {note}=node
    switch(act){
      case 'graph-open':show(val);break
      case 'graph-add':modal('Новая ячейка',noteForm(s,null,note));break
      case 'graph-copy':
      case 'graph-chat':{
        const nodes=portableBranch(node)
        if(!nodes.length)notice('Ссылки на хранилища нельзя переносить в чат или копию ветки.')
        else if(act==='graph-copy')copy(branchText(nodes))
        else {ui.focus=val;openBranch(nodes)}
        break
      }
      case 'graph-copy-text':
        if(!node.private)copy(normalizeNote(note).text)
        break
      case 'graph-edit':modal('Изменить закладку',noteForm(s,note,byId.get(note.parentId)?.note));break
      case 'graph-attach':
      case 'graph-move':{
        const attach=act==='graph-attach'
        const html=picker(node,byId,attach)
        if(html)modal(attach?'Прикрепить закладку':'Перенести ветку',html)
        else notice('Нет других подходящих закладок. Сначала добавьте отдельную ветку.')
        break
      }
      case 'graph-delete':
        deleting=note
        modal('Удалить ячейку?',`<p>Удалить «${e(note.title)}»?${node.children.length?' Вложенные ячейки сохранятся и поднимутся на уровень выше.':''}</p>
          <div class="row">${btn('graph-close','Отмена')}${btn('graph-remove','Удалить ячейку','Trash2','danger',val)}</div>`)
        break
      case 'graph-remove':
        if(deleting!==note)break
        deleting=undefined
        state.notes=state.notes.filter(n=>n.id!==val)
        for(const child of node.children){
          if(note.parentId)child.note.parentId=note.parentId
          else delete child.note.parentId
        }
        save(note.parentId||'',node.children.length?'Ячейка удалена. Вложенные записи сохранены.':'Ячейка удалена.')
        break
      default:return false
    }
    return true
  }
  function submit(form,data){
    if(!['graph-note','graph-attach','graph-move'].includes(form.id))return false
    const {id,parent}=form.dataset
    if(form.id==='graph-note'){
      const {title,category,text}=data
      const note={title,category,text}
      if(!id)note.parentId=parent
      if(!insertNote(state,note,id))notice('Такая запись уже есть в закладках.')
      else save(id||parent||'',id?'Изменения сохранены.':parent?'Ячейка добавлена в ветку.':'Закладка добавлена.')
    }else{
      const {byId}=indexNotes(state.notes)
      const node=byId.get(id)
      const attach=form.id==='graph-attach'
      const {target}=data
      const valid=node&&((!attach&&target===''&&node.note.parentId)||destinations(node,byId,attach).some(n=>n.note.id===target))
      if(!valid){notice('Выберите другую закладку.');return true}
      const source=attach?byId.get(target).note:node.note
      const parentId=attach?id:target
      if(insertNote(state,{...source,parentId},source.id))save(parentId,parentId?'Ветка прикреплена.':'Теперь это отдельная ветка.')
      else notice('Такая запись уже есть в закладках.')
    }
    return true
  }
  function input(field){
    if(field.id==='graph-query'){
      ui.query=field.value
      results()
      return true
    }
    if(field.id!=='graph-pick-query')return false
    const query=fold(field.value)
    const {byId}=indexNotes(state.notes)
    let count=0
    for(const radio of field.form.querySelectorAll('input[name="target"]')){
      if(!radio.value)continue
      const node=byId.get(radio.value)
      const match=node&&matches(node.note,query)
      radio.closest('label').hidden=!match
      radio.disabled=!match
      if(match)count++
      else radio.checked=false
    }
    field.form.querySelector('#graph-no-match').hidden=count>0
    return true
  }
  return {action,submit,input}
}
