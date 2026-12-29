import { callCore } from './portal-api.mjs'

const kinds={project:'Проект',lesson:'Урок',mini:'Мини-урок',experience:'Опыт коллег',help:'Заявка на помощь',brief:'Главное ТЗ'}
const status={draft:'Черновик',review:'На проверке',returned:'На доработке',live:'Опубликовано',revoked:'Отозвано',
  sent:'Назначено',active:'В работе',paused:'Пауза',pending:'На проверке',passed:'Подтверждено',retry:'Повторить',cancelled:'Отменено',
  accepted:'Участие подтверждено',withdrawn:'Отозван',rejected:'Отклонён'}
const reasons={personal:'Личная практика',brief:'Главное ТЗ',skill:'По поручению'}
const escape=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch])
const date=n=>n?new Date(n).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}):'Без срока'
const has=(p,r)=>[p.rights].flat().includes(r)
const courses=['lesson','mini','experience']
const open=a=>!['passed','cancelled'].includes(a.status)
const dt=n=>new Date(n-new Date(n).getTimezoneOffset()*60000).toISOString().slice(0,16)
const btn=(action,label,val='',style='')=>`<button type="button" class="${style}" data-pn="${action}" data-val="${escape(val)}">${escape(label)}</button>`
const submit=label=>`<button type="submit" class="pb-go">${escape(label)}</button>`
const row=(...body)=>`<div class="pb-row">${body.join('')}</div>`
const field=(name,title,value='',max=2500,area=true,optional=false,placeholder='')=>`
  <label>${escape(title)}${area?`<textarea name="${name}" maxlength="${max}" placeholder="${escape(placeholder)}" ${optional?'':'required'}>${escape(value)}</textarea>`:
  `<input name="${name}" value="${escape(value)}" maxlength="${max}" placeholder="${escape(placeholder)}" ${optional?'':'required'}>`}</label>`
const check=(name,title,value='1',checked=false,required=false)=>`<label class="pb-check"><input type="checkbox" name="${name}" value="${escape(value)}" ${checked?'checked':''} ${required?'required':''}>${escape(title)}</label>`
const select=(key,title,values,current)=>`<label>${escape(title)}<select name="${key}">${Object.entries(values).map(([v,label])=>`<option value="${escape(v)}" ${v===String(current)?'selected':''}>${escape(label)}</option>`).join('')}</select></label>`
const moment=(name,title,n)=>`<label>${title}<input type="datetime-local" name="${name}" value="${dt(n)}" required></label>`
const point=(label,content)=>`<div class="pb-point"><strong>${escape(label)}</strong><p>${escape(content)}</p></div>`
const form=(action,body,id='')=>`<form data-pn-form="${action}" data-val="${escape(id)}">${body}</form>`
const section=(label,body,expanded=false)=>`<details ${expanded?'open':''}><summary>${escape(label)}</summary>${body}</details>`
const byId=(people,id)=>people.find(p=>p.id===id)?.name||'Бывший сотрудник'
const levels={1:'1 · Базовый',2:'2 · Рабочий',3:'3 · Экспертный'}
const roleLabel=p=>has(p,'manager')?'Руководитель':has(p,'admin')?'Администратор':has(p,'expert')?'Эксперт':'Сотрудник'
const persons=(people,name='people',picked=[])=>people.map(p=>check(name,p.name+' · '+p.role,p.id,picked.includes(p.id))).join('')
const relative=n=>Date.now()+n*86400000
function editor(kind,portal,c={}) {
  const {actor,people}=portal
  const help=kind==='help',brief=kind==='brief',project=kind==='project'
  const headings={help:'Чем нужно помочь',brief:'Текст главного ТЗ',project:'Назначение проекта'}
  const body=[
    brief?'<p>Опиши, что ты как администратор делаешь сейчас, что изменится для сотрудника и какой результат ты от него ждёшь. Укажи, как проверить этот результат.</p>':'',
    field('title','Название',c.title,120,false),
    field('body',headings[kind]||'Учебные факты и порядок действий',c.body,6000),
    help?'<small>Уведомление увидит весь офис. Включай только открытые сведения.</small>':
      row(select('scope','Кто увидит',brief?{all:'Вся компания',dept:'Мой отдел',group:'Выбранная группа'}:{all:'Вся компания',dept:'Мой отдел'},c.scope),
        select('level','Уровень',levels,c.level||1)),
    help?'':field('skill','Навык',c.skill,70,false,false,'Например, Сверка данных'),
    help||brief?moment('due','Срок',c.due>Date.now()?c.due:relative(7)):''
  ]
  if(help) body.push(
    field('result','Ожидаемый результат',c.result),
    row(btn('suggest','Предложить навыки по описанию'),'<small>Локальный подбор. Проверь требования.</small>'),
    field('requirements','Каждый навык с новой строки. Уровень от 1 до 3, звёздочка означает обязательный навык.',c.skills?.map(s=>s.name+' | '+s.level+(s.required?' | *':'')).join('\n')||'Сверка данных | 1 | *',1200),
    row(`<label>Сколько навыков из списка<input type="number" min="1" max="12" value="${c.minimum||1}" name="minimum" required></label>`,
      `<label>Свободных мест<input type="number" min="1" max="50" value="${c.slots||1}" name="slots" required></label>`),
    check('manual','Согласовывать отклики вручную. По умолчанию место выдаётся сразу после проверки.','1',c.manual),
    section('Наблюдатели задачи Bitrix24',persons(people.filter(p=>p.id!==actor.id),'watchers',c.watchers)||'Других сотрудников пока нет.')
  )
  if(brief) body.push(
    `<fieldset data-pb-group ${c.scope==='group'?'':'hidden'}><legend>Получатели</legend>${persons(people,'people',c.group?.map(p=>p.id))}</fieldset>`,
    `<p data-pb-self role="status" ${c.scope==='group'&&!c.group?.some(p=>p.id===actor.id)?'hidden':''}>Ты входишь в число получателей. Свою попытку нельзя проверить самостоятельно. Для независимой проверки нужен другой уполномоченный сотрудник. Если задание предназначено только коллегам, выбери «Выбранная группа» и не отмечай себя.</p>`,
    '<p>По тексту ТЗ и навыку портал подготовит мини-урок. Перед публикацией проверь и уточни каждый шаг.</p>',
    field('change','Что изменится',c.change,6000,true,true,'По умолчанию используется текст ТЗ'),
    field('prepare','К чему готовиться',c.prepare,2500,true,true,'Подготовить пример и сверить изменения'),
    field('task','Что нужно уметь',c.task,2500,true,true,'Показать самостоятельный результат и проверку')
  )
  if(project) body.push(field('spec','Техническое задание',c.spec,6000),field('launch','Как запустить проект',c.launch,600,false),
    field('access','Кто имеет право на запуск и изменение',c.access,600,false),
    field('guide','Гайд по шагам',c.guide,6000),'<small>Ручной режим. Для черновика можно открыть доступные автору материалы в наставнике из сохранённой карточки.</small>')
  if(courses.includes(kind)) body.push(field('example','Удачный пример',c.example),field('mistake','Частая ошибка и её последствия',c.mistake))
  if(!help && !brief)body.push(field('task','Задание для самостоятельной практики с изменённым условием',c.task))
  if(c.status==='live')body.push(check('revision','Заменить публикацию новой версией. До повторной проверки доступ закроется, текущие назначения отменятся.','1',false,true))
  body.push(row(submit(c.id?'Сохранить новую версию':'Создать черновик'),btn('back','Отмена')))
  return `<section class="pb-panel"><h2>${kinds[kind]} · ${c.id?'новая версия':'новый материал'}</h2>${form(c.id?'revise':'create',body.join(''),kind)}</section>`
}

function jobView(a,portal) {
  const {actor,people}=portal,own=actor.id===a.to
  const parts=[`<h4>${escape(own?reasons[a.reason]:byId(people,a.to))} · ${status[a.status]}</h4>
    <small>Выдано ${date(a.delivered)} · ${escape(byId(people,a.by))} · ${a.due?'до '+date(a.due):'без срока'}</small>`]
  if(a.opened)parts.push(`<small>Открыто ${date(a.opened)} · активное время ${Math.ceil(a.elapsed/60000)} мин ${a.closed?'· закрыто '+date(a.closed):''}</small>`)
  for(const [i,t] of a.attempts.entries()) {
    const title='Попытка '+(i+1)+' · '+(t.solo?'самостоятельная':'с помощью')+' · '+date(t.at)
    parts.push(section(title,point('Решение',t.answer)+point('Проверка',t.proof)+
      (t.graded?point((t.passed?'Зачёт':'Нужен повтор')+' · '+byId(people,t.by),t.comment):''),a.mark && !t.graded && t.solo))
  }
  if(open(a)) {
    if(own) {
      if(a.status==='active') parts.push(form('attempt',field('answer','Твоё решение','',4000)+field('proof','Расчёт, ссылка на результат или способ проверки','',1500)+
        check('solo','Выполнено самостоятельно, без подсказки')+'<small>Решение с помощью останется тренировкой. Зачёт требует независимой проверки.</small>'+
        row(submit('Сохранить попытку'),btn('pause','Пауза',a.id)),a.id))
      else if(a.status!=='pending') parts.push(btn('open',a.opened?'Продолжить':'Начать урок',a.id,'pb-go'))
      if(a.reason!=='personal')parts.push(section('Напоминания',form('frequency',
        select('days','Интервал',{0:'Отключить',1:'Каждый день',3:'Раз в три дня',7:'Раз в неделю'},a.frequency)+
        '<small>До трёх раз при открытии портала с 09:00 до 20:00 МСК. Во время проверки — пауза.</small>'+submit('Применить'),a.id)))
    }
    if(a.mark && a.status==='pending')parts.push(form('grade',field('comment','Обоснование решения','',1000)+
      select('decision','Оценка',{retry:'Вернуть на доработку',passed:'Подтвердить самостоятельное решение'})+submit('Записать оценку'),a.id))
    if(actor.id===a.by)parts.push(btn('cancel',own && a.reason==='personal'?'Отменить практику':'Отменить назначение',a.id,'pb-subtle'))
  }
  return `<section class="pb-job">${parts.join('')}</section>`
}

function requestView(c,view,portal) {
  const {actor,people}=portal
  const confirmed=c.proof.filter(x=>x.met).length
  const ready=confirmed>=c.minimum && c.proof.every(s=>!s.required||s.met)
  const mine=c.responses.find(x=>x.person===actor.id)
  const parts=[point('Результат',c.result),
    `<p>Свободно ${c.slotsLeft} из ${c.slots} · до ${date(c.due)} · ${c.manual?'Решение автора':'Автоматический допуск'}</p>
    <h3>${c.mine?'Требования':'Подтверждено '+confirmed+' из '+c.skills.length}</h3>
    <small>Нужно минимум ${c.minimum}, включая все обязательные навыки.</small>`]
  for(const s of c.proof) {
    parts.push(`<div class="pb-need"><strong>${escape(s.name)} · ${s.level}${s.required?' · обязательно':''}</strong>`)
    if(!c.mine){
      parts.push(`<small>${s.actual?'Подтверждён уровень '+s.actual+' · '+date(s.at):'Ещё нет самостоятельного зачёта'}</small>`)
      if(!s.met) {
        const match=view.cards.find(x=>x.status==='live' && x.kind!=='help' && x.skill.toLowerCase()===s.name.toLowerCase() && x.level>=s.level)
        parts.push(match?btn('pick','Открыть урок · '+match.title,match.id):btn('skill-help','Подготовиться с наставником',s.name))
      }
    }
    parts.push('</div>')
  }
  if(!c.mine && c.status==='live')parts.push(btn('mute',c.muted?'Вернуть заявку в каталог':'Скрыть заявку','','pb-subtle'))
  if(c.mine)parts.push(point('Наблюдатели',c.watchers.map(id=>byId(people,id)).join(', ')||'Не выбраны'))
  if(!c.mine && (!mine || mine.status==='withdrawn') && c.slotsLeft && c.due>Date.now()) {
    if(!ready)parts.push('<p>Подтверди недостающие навыки. Самооценки для допуска недостаточно.</p>')
    else parts.push(form('respond','<h3>Моя самооценка</h3>'+c.skills.map((s,i)=>select('level'+i,s.name,levels,c.proof[i].actual||1)).join('')+
      moment('start','Смогу начать',Math.min(Date.now()+3600000,c.due-60000))+
      check('consent','Помогу в свободное время. Согласен на передачу подтверждений автору и назначение задачи.','1',false,true)+submit(c.manual?'Отправить отклик':'Подтвердить участие')))
  }
  for(const r of c.responses) {
    const details=[`<h4>${escape(byId(people,r.person))} · ${r.status==='pending'?'Ожидает решения':status[r.status]}</h4>
      <p>Начало ${date(r.start)}</p>`]
    if(r.status!=='withdrawn')details.push(...r.proof.map((s,i)=>`<small>${escape(s.name)} · самооценка ${r.levels[i]} · подтверждено ${s.actual} ${s.at?'· '+date(s.at):''}</small>`))
    if(r.task)details.push(section('Черновик Bitrix24 · нет подключения',
      point('Постановщик',byId(people,r.task.author))+point('Исполнитель',byId(people,r.task.assignee))+
      point('Наблюдатели',r.task.watchers.map(id=>byId(people,id)).join(', ')||'Нет')+point('Задача',r.task.result)+
      `<small>До ${date(r.task.due)} · ключ ${escape(r.task.id)}. Во внешнюю систему не отправлено.</small>`,true))
    if(c.manual && c.status==='live'){
      if(c.mine && r.status==='pending')details.push(row(btn('accept','Принять',r.person,'pb-go'),btn('reject','Отклонить',r.person)))
      if(c.mine && r.status==='rejected')details.push(btn('reopen','Вернуть на рассмотрение',r.person))
      if(!c.mine && ['pending','rejected'].includes(r.status))details.push(btn('withdraw','Отозвать отклик'))
    }
    parts.push(`<div class="pb-job">${details.join('')}</div>`)
  }
  return parts.join('')
}

function cardView(c,view,portal) {
  const {actor,people}=portal,live=c.status==='live',jobs=view.jobs.filter(a=>a.card===c.id)
  const parts=[`<div class="pb-meta">${kinds[c.kind]} · версия ${c.v} · ${status[c.status]}</div>
    <h2 tabindex="-1">${escape(c.title)}</h2>
    <small>${escape(byId(people,c.owner))} · ${date(c.published||c.at)} · ${c.scope==='all'?'Вся компания':c.scope==='dept'?'Отдел автора':'Выбранная группа'}</small>`]
  if(c.group)parts.push(point('Получатели',c.group.map(p=>byId(people,p.id)).join(', ')))
  parts.push(point(c.kind==='brief'?'Исходное ТЗ':'Описание',c.body))
  if(c.kind==='help')parts.push(requestView(c,view,portal))
  else {
    parts.push(`<div class="pb-meta">${escape(c.skill)} · ${levels[c.level]}</div>`)
    if(c.kind==='project')parts.push(point('Техническое задание',c.spec),point('Запуск',c.launch),point('Права',c.access),point('Гайд по шагам',c.guide))
    if(c.kind==='brief')parts.push(`<h3>Обязательный мини-урок · до ${date(c.due)}</h3>`,point('Что изменится',c.change),point('К чему готовиться',c.prepare))
    if(courses.includes(c.kind))parts.push(point('Удачный пример',c.example),point('Ошибка',c.mistake))
    parts.push(point(c.kind==='brief'?'Что нужно уметь':'Самостоятельное задание',c.task))
    if(c.kind==='project' && c.mine && c.status==='draft')parts.push(btn('ask-guide','Подготовить гайд с наставником'))
    if(live) {
      const mine=jobs.filter(a=>a.to===actor.id)
      parts.push(row(btn('ask','Спросить наставника'),c.audience && mine.every(a=>a.status==='cancelled')?btn('practice','Добавить личную практику','','pb-go'):''))
      if(has(actor,'manager') && c.kind!=='brief') {
        const eligible=people.filter(p=>p.dept===actor.dept && !jobs.some(a=>a.by===actor.id && a.reason==='skill' && a.to===p.id))
        parts.push(section('Назначить навык сотрудникам',eligible.length?form('assign',
          persons(eligible)+moment('due','Срок',relative(7))+submit('Назначить')):'Версия уже назначена всей группе.'))
      }
      parts.push(...jobs.map(a=>jobView(a,portal)))
      parts.push(section('Сообщить об устаревшем шаге',form('flag',field('text','Что нужно обновить','',500)+submit('Сообщить автору'))))
    }
  }
  if(c.feedback && c.mine)parts.push(point('Замечания проверяющего',c.feedback))
  if(c.mine && c.flags?.length)parts.push(section('Замечания к шагам · '+c.flags.length,c.flags.map(f=>point(byId(people,f.by),f.text)).join('')))
  if(c.mine && ['draft','returned'].includes(c.status) && courses.includes(c.kind)){
    const reviewers=people.filter(p=>p.id!==actor.id&&(has(p,'admin')||p.dept===actor.dept && has(p,'manager')))
    parts.push(reviewers.length?btn('submit','Передать на проверку','','pb-go'):'<small>Материал сохранён лично. Для публикации нужен другой сотрудник с правом проверки.</small>')
  }
  if(c.review || c.mine && c.status==='draft' && !courses.includes(c.kind)) {
    parts.push(form('publish',check('checked','Содержание, версия и круг получателей проверены','1',false,true)+submit('Опубликовать')))
    if(c.review)parts.push(section('Вернуть на доработку',form('return',field('feedback','Что доработать','',800)+submit('Вернуть автору'))))
  }
  if(c.mine && (c.kind!=='help' || c.status==='draft') && ['draft','returned','live'].includes(c.status))parts.push(btn('edit',live?'Создать новую версию':'Изменить черновик',c.id))
  if(live && (c.mine || courses.includes(c.kind) && (has(actor,'admin') || (has(actor,'manager') && actor.dept===c.dept))))parts.push(btn('revoke','Отозвать публикацию','','pb-subtle'))
  if(c.history?.length)parts.push(section('Предыдущие версии',c.history.map(x=>section('Версия '+x.v+' · '+x.title,
    point('Описание',x.body)+(x.guide?point('Гайд',x.guide):'')+point('Задание',x.task))).join('')))
  return `<section class="pb-panel pb-detail">${parts.join('')}</section>`
}

const tabs={all:'Каталог',todo:'Мои задания',own:'Мои публикации',review:'На проверку',help:'Помощь',hidden:'Скрытые',inbox:'Уведомления'}
const canCreate=(actor,kind)=>typeof kind==='string' && Object.hasOwn(kinds,kind) &&
  (kind==='brief'?has(actor,'admin'):kind!=='help'||has(actor,'manager'))
function boardEntry(actor,{tab='all',kind='',create=''}) {
  const valid=['review','own','todo','inbox','all','help'].includes(tab)
  const allowed=tab!=='review'||has(actor,'manager')||has(actor,'admin')
  if(!valid || !allowed || (create!==''&&!canCreate(actor,create)))
    return {tab:'all',kind:'',message:'Этот переход недоступен. Открыт доступный тебе каталог.'}
  return {tab,edit:create,kind:tab==='all'&&typeof kind==='string'&&Object.hasOwn(kinds,kind)?kind:''}
}
function render(view,portal) {
  const {actor}=portal
  const types=Object.keys(kinds).filter(k=>canCreate(actor,k))
  const pending=view.jobs.filter(a=>a.to===actor.id && open(a))
  const unread=view.notices.filter(n=>!n.read).length
  const nav=Object.keys(tabs).filter(key=>key!=='hidden' || view.cards.some(c=>c.muted)).map(key=>{
    const count=key==='todo'?pending.length:key==='inbox'?unread:0
    return btn('tab',tabs[key]+(count?' · '+count:''),key,key===view.tab?'pb-current':'')
  })
  const head=`<div class="pb-hero"><div><div class="pb-meta">Команда · ${roleLabel(actor)}</div><h1>Проекты и обучение</h1></div>
    ${row(btn('reload','Обновить'),btn('menu',view.menu?'Закрыть':'＋ Создать','','pb-go'))}</div>
    ${view.menu?row(...types.map(k=>btn('new',kinds[k],k))):''}
    <nav aria-label="Разделы каталога">${nav.join('')}</nav><p class="pb-alert" role="status">${escape(view.message)}</p>`
  if(view.edit)return head+editor(view.edit,portal,view.cards.find(c=>c.id===view.revise))
  if(view.tab==='inbox') return head+`<section class="pb-panel"><h2>Уведомления</h2><small>Внутри портала. Внешние push-уведомления не подключены.</small>${view.notices.map(n=>{
    const c=view.cards.find(c=>c.id===n.card)
    return `<article class="pb-job"><div class="pb-meta">${n.read?'Просмотрено':'Новое'} · ${date(n.at)}</div><h3>${escape(n.label)}</h3>
      ${row(btn('notice',c?.title||'Открыть',n.id),btn('hide','Скрыть',n.id,'pb-subtle'))}</article>`
  }).join('')||'<p>Новых уведомлений пока нет.</p>'}</section>`
  const list=view.cards.filter(c=>{
    if(view.tab==='todo')return pending.some(a=>a.card===c.id)
    if(view.tab==='own')return c.mine
    if(view.tab==='hidden')return c.muted
    if(view.tab==='review')return c.review || view.jobs.some(a=>a.card===c.id && a.mark && a.status==='pending')
    if(view.tab==='help')return c.kind==='help' && !c.muted && c.status==='live'
    return (!view.kind||c.kind===view.kind) && (c.status==='live' && !c.muted || view.focus===c.id)
  }).filter(c=>!view.query || [c.title,c.body,c.skill,c.guide,c.task,c.skills?.map(s=>s.name).join(' ')].join(' ').toLowerCase().includes(view.query.toLowerCase()))
  const active=list.find(c=>c.id===view.focus)||list[0]
  view.current=active?.id
  const search=form('search',row(field('q','Найти в каталоге',view.query,120,false,true,'Название, навык или шаг'),
    view.tab==='all'?select('kind','Тип материала',{'':'Все типы',...kinds},view.kind):'',submit('Найти'),view.query||view.kind?btn('reset','Сбросить'):''))
  if(!active)return head+search+`<section class="pb-panel"><h2>${view.query||view.kind?'Совпадений нет':'Здесь пока нет материалов'}</h2>
    <p>Открой каталог, создай свой урок или поделись опытом.</p>${row(btn('tab','Открыть каталог','all'),btn('new','Создать урок','lesson'))}</section>`
  const cards=list.map(c=>`<button type="button" class="pb-card" data-pn="pick" data-val="${escape(c.id)}" aria-pressed="${c===active}">
    <span>${kinds[c.kind]} · v${c.v}</span><strong>${escape(c.title)}</strong>
    <small>${c.status!=='live'?status[c.status]:c.kind==='help'?'Мест осталось '+c.slotsLeft+' из '+c.slots:escape(c.skill)}</small></button>`)
  return head+search+`<div class="pb-layout"><div class="pb-list">${cards.join('')}</div>${cardView(active,view,portal)}</div>`
}

export function boardPage(s) {
  return '<section class="pn-board" aria-busy="true"><p role="status">Загружаем каталог…</p></section>'
}

export function syncBoard(s) {
  const root=document.querySelector('.pn-board'),portal=s.portal
  if(!root || root.dataset.mounted)return
  root.dataset.mounted='true'
  // Забираем маршрут один раз. При сбое list он ждёт успешного повтора
  // в этом же экземпляре доски, после чего обычное обновление его не применяет.
  let entry=portal.adminBoard
  delete portal.adminBoard
  const view={cards:[],jobs:[],notices:[],tab:'all',kind:'',query:'',focus:entry?undefined:portal.boardFocus}
  delete portal.boardFocus
  let busy=false
  const draw=()=>{root.innerHTML=render(view,portal)}
  const go=(tab='all',focus)=>Object.assign(view,{tab,focus,edit:'',revise:'',menu:false,kind:'',query:''})
  const current=()=>view.cards.find(c=>c.id===(view.revise||view.current))
  async function send(action,body={}) {
    if(busy)return
    busy=true
    root.setAttribute('aria-busy','true')
    const c=current()
    try {
      const data=await callCore('board',{action,id:c?.id,v:c?.v,...body})
      if(!root.isConnected)return
      Object.assign(view,{cards:data.cards,notices:data.notices,jobs:data.jobs,message:''})
      if(action==='list'&&entry){
        Object.assign(view,boardEntry(portal.actor,entry))
        entry=null
      }
      else if(action==='read') go('all',body.id)
      else if(action==='create'||action==='revise')go('own',data.focus)
      else if(action==='mute')go('help')
      else if(action!=='list' && action!=='hide') {
        go('all',data.focus)
        view.message=action==='respond'?(c?.manual?'Отклик отправлен автору.':'Место закреплено. Подготовлен черновик Bitrix24.'):
          action==='flag'?'Автор получит замечание в портале.':'Изменения сохранены.'
      }
      draw()
    } catch(e) {
      const target=root.querySelector('.pb-alert')
      if(target){target.textContent=e.message;target.scrollIntoView({block:'nearest'})}
      else root.innerHTML=`<p role="alert">${escape(e.message)}</p>${btn('reload','Повторить')}`
    } finally {busy=false;root.setAttribute('aria-busy','false')}
  }
  root.addEventListener('change',ev=>{
    if(!['scope','people'].includes(ev.target.name))return
    const group=root.querySelector('[data-pb-group]')
    if(!group)return
    if(ev.target.name==='scope')group.hidden=ev.target.value!=='group'
    const warning=root.querySelector('[data-pb-self]')
    if(warning)warning.hidden=!group.hidden&&!Array.from(group.querySelectorAll('input:checked')).some(x=>x.value===portal.actor.id)
  })
  root.addEventListener('click',ev=>{
    ev.stopPropagation()
    const button=ev.target.closest('[data-pn]')
    if(!button || busy)return
    const action=button.dataset.pn,v=button.dataset.val,c=current()
    view.message=''
    switch(action) {
      case 'menu':view.menu=!view.menu;break
      case 'new':
        if(!canCreate(portal.actor,v)){view.message='Нет прав на создание этого материала.';break}
        view.edit=v;view.revise='';view.menu=false;break
      case 'edit':view.edit=c.kind;view.revise=c.id;break
      case 'back':view.edit='';view.revise='';break
      case 'tab':go(v);break
      case 'reset':go(view.tab);break
      case 'reload':return send('list')
      case 'pick':
        if(view.cards.some(x=>x.id===v) && button.classList.contains('pb-card'))view.focus=v
        else go('all',v)
        break
      case 'notice':return send('read',{notice:v,id:view.notices.find(n=>n.id===v)?.card})
      case 'hide':return send('hide',{notice:v})
      case 'suggest': {
        const fields=button.form.elements
        const src=[fields.title.value,fields.body.value,fields.result.value].join(' ')
        const skills=[[/таблиц|остат|свер|отчёт|excel/i,'Сверка данных'],[/1с|1c/i,'Работа в 1С'],[/файл|csv|json/i,'Разбор файлов'],[/баннер|макет/i,'Проверка макета'],[/запрос|ИИ|бот/i,'Работа с ИИ']].filter(([re])=>re.test(src)).map(([,name])=>name)
        const q=fields.requirements
        if(q.value && q.value!=='Сверка данных | 1 | *' && !confirm('Заменить текущий список предложенным?'))return
        q.value=(skills.length?skills:['Проверка результата']).map((name,i)=>name+' | 1'+(i?'':' | *')).join('\n')
        q.focus();return
      }
      case 'skill-help':return portal.ask('Подготовь самостоятельное задание по навыку «'+v+'». Объясни способ проверки, не подсказывая решение.')
      case 'ask-guide':return portal.ask('Предложи гайд по шагам, используя только эти данные. Уточни неизвестное.\n'+[c.title,c.body,c.spec,c.access,c.launch].join('\n'))
      case 'ask':return portal.ask('Объясни на другом примере. Дай мне выполнить шаг самому.\n'+[c.title,'Версия '+c.v,c.body,c.guide||c.example||c.prepare,c.task].join('\n'))
      case 'cancel':if(!confirm('Отменить это назначение и остановить его напоминания?'))return;return send(action,{job:v})
      case 'revoke':if(!confirm('Отозвать материал и остановить открытые назначения этой версии?'))return;return send(action)
      case 'accept':case 'reject':case 'reopen':return send(action,{person:v})
      case 'pause':case 'open':return send(action,{job:v})
      default:return send(action)
    }
    draw()
    if(action==='pick')root.querySelector('.pb-detail h2')?.focus()
  })
  root.addEventListener('submit',ev=>{
    ev.preventDefault();ev.stopPropagation()
    if(busy)return
    const f=ev.target,action=f.dataset.pnForm,data=new FormData(f),body=Object.fromEntries(data),c=current()
    if(action==='search') {
      view.query=body.q.trim();view.kind=body.kind||'';view.focus=undefined;draw();return
    }
    for(const key of ['people','watchers'])body[key]=data.getAll(key)
    for(const key of ['checked','manual','solo','consent'])body[key]=data.has(key)
    for(const key of ['due','start'])if(body[key])body[key]=new Date(body[key]).toISOString()
    if(action==='create'||action==='revise') {
      body.kind=f.dataset.val
      if(body.requirements)body.skills=body.requirements.split(/\r?\n/).filter(s=>s.trim()).map(line=>{
        const [name,level,marker]=line.split('|').map(s=>s.trim())
        return {name,level,required:marker==='*'}
      })
    }
    if(action==='respond')body.levels=c.skills.map((s,i)=>body['level'+i])
    if(action==='frequency')body.days=Number(body.days)
    if(['grade','attempt','frequency'].includes(action))body.job=f.dataset.val
    if(action==='grade'){
      body.attempt=view.jobs.find(a=>a.id===body.job).attempts.at(-1).id
      body.passed=body.decision==='passed'
    }
    send(action,body)
  })
  send('list')
}
