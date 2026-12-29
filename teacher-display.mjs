import { e } from './views.mjs'
import { icon as i } from './icons.mjs'
import { directory, vendors, links } from './teacher-guide.mjs'
import { lessons, quiz, sequence, progress, questionFor, findLesson, reminder, focusHints, localPrompt } from './teacher-core.mjs'
import { recommend,roleCase,tasks,currentVariant } from './teacher-logic.mjs'
import { B,primary,S,group,note,outbound,fold,box,tag,field,warn,selections,providers,settings,economy } from './teacher-tools.mjs'
import { proofPage,proofBanner,reportPage } from './proof-view.mjs'
import { manages } from './proof.mjs'
import { workshopView } from './workshop-view.mjs'
export const tabs={home:'Уроки по ИИ',setup:'Мои инструкции',talk:'Тренажёр диалога',lab:'Сравнение ответов ИИ',proof:'Проверка навыков ИИ',guide:'Справочник настроек',cost:'Калькулятор расходов',create:'Создание урока'}
export const noDraft='Используйте только вымышленные условия. Не вставляйте секреты и личные данные.'
const dateFormat=ms=>new Date(ms).toLocaleDateString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
export const titleFor=t=>t?'Урок · '+t.name:'Свободный вопрос'
const picks=(key,values,selected=-1)=>`<div class="tc-picks">${values.map((v,n)=>`<button type="button" class="tc-pick" data-act="tc-${key}" data-value="${n}" aria-pressed="${selected===n}"><span class="tc-n">${n+1}</span>${e(v)}</button>`).join('')}</div>`
const formula=`<svg class="tc-illustration" viewBox="0 0 220 170" aria-hidden="true">
 <defs><radialGradient id="t-glow"><stop stop-color="#6af5df" stop-opacity=".33"/><stop offset="1" stop-color="#7ac6ff" stop-opacity="0"/></radialGradient><linearGradient id="t-star" x2=".8" y2="1"><stop stop-color="#efffff"/><stop offset=".48" stop-color="#7bf9db"/><stop offset="1" stop-color="#649afa"/></linearGradient></defs>
 <circle fill="url(#t-glow)" cx="109" cy="85" r="83"/>
 <g stroke="#82ddff" fill="none" stroke-width="1"><ellipse cx="110" cy="85" rx="97" ry="39" transform="rotate(-25 110 85)" opacity=".8"/><ellipse cx="110" cy="85" rx="88" ry="55" transform="rotate(32 110 85)" opacity=".49"/><circle cx="110" cy="85" r="66" stroke-dasharray="3 7" opacity=".6"/></g>
 <path fill="url(#t-star)" d="M109 36 Q116 76 156 85 Q116 91 109 134 Q101 91 64 85 Q101 77 109 36Z"/>
 <path fill="#dcfffb" d="M159 32 Q161 47 176 50 Q161 52 159 67 Q156 52 142 50 Q156 47 159 32Z"/>
 <circle cx="38" cy="94" r="5" fill="#7ef6d4"/><circle cx="179" cy="136" r="3" fill="#fdc792"/><circle cx="169" cy="26" r="2" fill="#9adfff"/></svg>`
function hero(d,s){
 const n=progress(d.rows),l=findLesson(recommend(d)),tested=d.answers.length===quiz.length
 const hasStarted=Object.values(d.rows).some(r=>r.active)
 const next=lessons.find(x=>d.rows[x.id]?.active===true)
 const first=next||l
 const fresh=!tested&&!hasStarted&&!n.passed
 const label=next?'Продолжить урок':n.due.length?'Повторить на новых данных':n.passed===lessons.length?'Тренироваться ещё':'Начать урок'
 return `<section class="study-focus"><div>${tag(s.thread.role+' · '+(d.mode==='new'?'По шагам':'Кратко'),'GraduationCap')}
  <h1>${fresh?'Как поставить задачу ИИ':e(first.name)}</h1>
  <p>${fresh?'Составьте запрос на своём примере и научитесь замечать пропуски в ответе.':e(first.goal)}</p>
  ${group(primary('lesson',fresh?'Начать первый урок':label,'Play',fresh?'start':first.id),S('diagnose',fresh?'Подобрать урок':'Проверить уровень','Target'))}</div>
  <div class="study-progress">${formula}<div><b>${n.passed} <small>из ${lessons.length}</small></b><small>Тем пройдено</small></div></div></section>
  <div class="study-choices">${[['setup','SlidersHorizontal','Настроить ИИ','Написать правила для чата или проекта'],['talk','MessagesSquare','Уточнить запрос','Исправить ответ в диалоге'],['lab','ChartNoAxesColumn','Сравнить ответы','Найти расхождения и проверить расходы']].map(([id,g,title,desc])=>`<button type="button" data-act="tc-tab" data-value="${id}">${i(g,20)}<span><b>${title}</b><small>${desc}</small></span>${i('ChevronRight',16)}</button>`).join('')}</div>`
}
function roadmap(d){
 const ordered=d.answers.length===quiz.length?sequence(d.answers):lessons.map(t=>t.id)
 const n=progress(d.rows)
 return box('Темы уроков',`<div class="tc-line"><span>Самопроверки · ${n.passed} из ${lessons.length}</span>${selections('mode',{new:'По шагам',pro:'Кратко'},d.mode,'Подача')}</div>
  <progress max="${lessons.length}" value="${n.passed}" aria-label="Пройденные темы"></progress>
  ${d.answers.length===quiz.length?`<p>Верных ответов при входе — ${quiz.filter((q,k)=>d.answers[k]===q[1]).length} из ${quiz.length}. Темы с затруднениями идут первыми. Порядок можно изменить, открыв любой урок.</p>`:'<p>Пять вопросов помогут выбрать первый урок. Можно начать с любой темы.</p>'}
  ${ordered.map((id,k)=>{
    const l=findLesson(id),r=d.rows[id],due=n.due.includes(id)
    const info=r?.active?'Продолжить':due?'Пора повторить':r?.passed>=3?'Два повторения':r?.passed?'Повторить '+dateFormat(r.at+(r.passed===1?86400000:604800000)):l.minutes+' мин'
    return `<button type="button" data-act="tc-lesson" data-value="${id}" class="tc-pathrow ${due?'tc-due':''}"><span>${r?.passed?i('CircleCheck',19):String(k+1).padStart(2,'0')}</span><span>${e(l.name)}<small>${e(info)}${r?.misses?' · были ошибки':''}</small></span>${i('ChevronRight',18)}</button>`
   }).join('')}
   <small>План повторений — через сутки и через неделю после первой отсроченной попытки. Время местное. Статус показывает прохождение самопроверки.</small>
   ${group(`<a href="#ai" class="tc-link">Три практикума с разбором ${i('ArrowRight',15)}</a>`,S('records','Мой прогресс','History'))}`,'Route')
}
function diagnostic(d){
 const idx=d.temp.length,q=quiz[idx]
 if(!q)return box('Начальная проверка',B('cancel','Вернуться'))
 return `<div class="tc-title"><div>${tag('Вопрос '+(idx+1)+' из '+quiz.length,'Target')}<h1>С чего лучше начать?</h1></div>${S('cancel','Выйти','X')}</div>
 ${box(q[0],`<progress max="${quiz.length}" value="${idx}" aria-label="Проверка уровня"></progress>${picks('test',q[2])}
  <small>Первый подход помогает подобрать порядок уроков. На допуск к рабочим задачам он не влияет.</small>${idx?S('prev','Предыдущий вопрос','ArrowLeft'):''}`,'GraduationCap')}`
}
function exchange(entry){
 const guide=directory.find(x=>x.id===entry.ref)
 return `<article class="tc-message"><small>${e(entry.service)} · ${e(entry.name)}</small>
  <p class="tc-mine">${e(entry.text)}</p>
  <div class="tc-tag">${i('Sparkles',16)}${e(entry.via)}</div>${entry.issue?note('Что произошло',entry.issue,'tc-warm'):''}
  <p>${e(entry.point)}</p><p>${e(entry.action)}</p><strong>${e(entry.question)}</strong>
  ${guide?group('<small>Сервис вопроса · '+e(entry.service)+' / инструкция · '+e(vendors[guide.vendor])+'</small>',S('card','Настройка · '+vendors[guide.vendor],'SlidersHorizontal',entry.ref),outbound(links[guide.ref],'Справка · '+vendors[guide.vendor])):''}
  ${entry.target?S('tab','Открыть упражнение','ArrowRight',entry.target):''}
  ${entry.meter?`<small>${e(entry.meter)}</small>`:''}</article>`
}
function teacher(d,s,l){
 const id=l?.id||'start',pending=d.pending
 const log=d.log.filter(x=>x.topic===id&&x.vendor===d.vendor)
 return box('Вопрос по уроку',`<small>${l?e(l.name):'Про '+vendors[d.vendor]+' или работу с ИИ'} · ${s.status.online&&s.status.teacher?'OpenAI по подтверждению':'локальные подсказки'}</small>
 ${log.length>1?fold('Предыдущие ответы ('+(log.length-1)+')',log.slice(0,-1).map(exchange).join('')):''}
 <div id="tc-response" tabindex="-1" aria-live="polite">${log.length?exchange(log.at(-1)):'<p>Я помогу улучшить запрос и объясню, как проверить результат. Могу дать другую задачу для практики.</p>'}</div>
 ${selections('task',tasks,d.task,'Режим преподавателя')}
 ${field('text',d.task==='review'?'Ваш учебный запрос':d.task==='ask'?'Ваш вопрос':'Что хотите потренировать?',d.text,d.task==='review'?'Напишите задание для ИИ…':d.task==='ask'?'Когда лучше начать новый чат?':'Например, проверку расчёта по сводке…',3)}
 ${!l&&d.task==='ask'?group(S('preset','Как настроить память?','','memory'),S('preset','Как расходовать меньше токенов?','','tokens')):''}
 <small>${noDraft} ${d.continued?'Локально доступна предыдущая реплика. Онлайн можно передать до двух последних пар сообщений этой темы и сервиса после проверки.':'Каждый вопрос обрабатывается отдельно.'} Модель не видит экран.</small>
 ${group(S('ws-memory',d.continued?'Не учитывать прошлый ответ':'Учитывать прошлый ответ','MessagesSquare'))}
 <p hidden id="tc-error" tabindex="-1" role="alert"></p>
 ${pending?note('Жду ответ OpenAI','Сформирован один запрос. Повторной отправки не будет.'):group(primary('local',d.task==='review'?'Разобрать локально':d.task==='drill'?'Получить задание':'Получить подсказку','MessageCircle'),B('online','Спросить OpenAI','Sparkles'))}
 <small>Локально — по правилам и справочнику. Для свободного разбора через OpenAI нужен сервер с ключом. Выбранный сервис определяет тему занятия.</small>
 ${log.length?S('clearlog','Очистить обсуждение','Trash2'):''}`,'Bot','tc-coach')
}
function worked(t){
 return `<p>${e(t.example)}</p>${note('Пример запроса',t.ask)}${note('Возможный результат',t.result,'tc-good')}${note('Типичная ошибка',t.trap,'tc-warm')}${S('copy','Скопировать пример','Copy','example')}`
}
function practice(t,r,d,s){
 const n=r.runs||0,control=r.step===4
 const q=questionFor(t,n+(control?1:0))
 const [title,facts,criterion]=roleCase(s.thread.dept,currentVariant(r))
 if(r.step===5)return box('Самопроверка завершена',`${note('Результат',r.pure?'Вопросы пройдены без ошибочного выбора и дополнительных подсказок.':'Вы разобрали затруднение. На повторении попробуйте обойтись без подсказок.','tc-good')}
 ${r.writing?note('Ваша инструкция',r.writing)+note('Что проверить в ответе',criterion):''}
 <p>Для подтверждения навыка решите похожую задачу с другими данными. Объясните коллеге, откуда взялся каждый факт и что вы исправили. Содержание свободного ответа проверяет человек.</p>
 ${group(primary('tab','Проверить навык','Target','proof'),B('next','Следующий урок','ArrowRight'),B('retry','Другое задание','RotateCcw'),S('copy','Текст для разбора','Copy','peer'))}
 <a class="tc-link" href="#ai">Перейти к практике с ответом из ИИ-чата ${i('ArrowRight',16)}</a>`,'CircleCheck')
 if(r.step===3&&!r.ready){
  const marks=r.examined?localPrompt(r.writing):null
  return box('Ваш запрос для '+title,`<p>${e(facts)}</p>
   <p>${e(focusHints[t.id])}</p>${field('writing','Сформулируйте инструкцию своими словами',r.writing,'Что сделать, для кого и как проверить результат?',4)}
   ${marks?`<div id="tc-marks">${note('Признаки хорошего запроса · '+marks.count+' из 6',marks.gaps[0]?.hint||'Все шесть признаков найдены. Проверьте, как запрос поведёт себя на неполных данных.')}
   <div class="tc-chips">${marks.marks.map(x=>`<span class="${x.ok?'yes':''}">${i(x.ok?'Check':'CircleMinus',14)}${x.label}</span>`).join('')}</div></div>`:''}
   <small>Сверка по словам может ошибаться. Кнопка «К преподавателю» переносит текст в поле вопроса без отправки.</small>${warn}
   ${group(primary('inspect','Проверить запрос','ScanText'),S('move','К преподавателю','MessagesSquare'),S('copy','Скопировать с данными','Copy','writing'))}
   ${marks?primary('commit','Перейти к практике','ArrowRight'):''}`,'PencilLine')
 }
 const good=r.choice===q.key
 return box(control?'Новая ситуация':'Попробуйте сами',`<p class="tc-lead">${e(q.question)}</p>${picks('pick',q.choices,r.choice)}
 <div id="tc-verdict" tabindex="-1" aria-live="polite">${r.choice<0?'':good?note('Верно',q.reason,'tc-good'):note('Попробуйте ещё раз',r.feedback,'tc-warm')}</div>
 ${r.helpText?note('Подсказка',r.helpText):''}${good?primary('pass',control?'Завершить самопроверку':'Решить другую задачу','ArrowRight'):S('hint','Попросить подсказку','Lightbulb')}`,'Target')
}
function lesson(d,s){
 const t=findLesson(d.lesson),r=d.rows[t.id],pro=d.mode==='pro',phase=['Разбор','Разбор','Пример','Практика','Новая ситуация','Итог'][r.step]
 const view=r.step<=2?box(pro?'Три действия':t.steps[r.step],`<p>${e(t.terms)}</p>
  ${pro?`<ol>${t.steps.map(x=>`<li>${e(x)}</li>`).join('')}</ol>`:''}
  ${r.step===2||pro?worked(t):fold('Посмотреть пример',worked(t))}
  ${t.id==='start'?B('tab','Первые 5 настроек','SlidersHorizontal','guide'):['context','cost'].includes(t.id)?B('tab','Потренироваться на расходах','ChartNoAxesColumn','cost'):''}
  ${r.helpText?note('Ещё одно объяснение',r.helpText):''}
  ${group(primary('advance',pro||r.step===2?'Написать свой запрос':'Следующий шаг'),S('hint','Объяснить проще','Lightbulb'))}
  ${!pro&&r.step?S('previous','Назад','ChevronLeft'):''}`,'BookOpen'):practice(t,r,d,s)
 return `<div class="tc-line">${S('overview','Все уроки','ArrowLeft')}${selections('mode',{new:'По шагам',pro:'Кратко'},d.mode,'Подача')}</div>
  <div>${tag(phase+' · '+(r.step+1)+' / 6','GraduationCap')}<h1>${e(t.name)}</h1></div>
  <p>${e(t.goal)}</p><progress value="${r.step+1}" max="6" aria-label="Этап урока"></progress>
  <div class="tc-grid"><div class="tc-stack">${view}${r.step>0&&r.step<5?S('revisit','Вернуться к разбору','BookOpenText'):''}</div>${teacher(d,s,t)}</div>`
}

export const fields=[
 ['skill','Какой один навык нужен?','Например, проверять обещания в макете',100],
 ['data','Учебные факты','Замените реальные сведения вымышленными',320],
 ['prompt','Пример запроса к ИИ','Укажите адресата, ограничения и вид ответа',420],
 ['example','Пример проверенного результата','Напишите короткий образец',370],
 ['pitfall','Как обычно ошибаются?','Как заметить опасное расхождение',250],
 ['rule','Критерий самопроверки','Как установить, что работа выполнена',190],
 ['other','Самостоятельная задача','Поменяйте данные и одно важное условие',480]]
function studio(d){
 return `<div>${tag('Новый урок','PenLine')}<h1>Создание урока</h1></div>
 <p>Покажите один удачный пример с ИИ, назовите ошибку и измените условие для самостоятельной практики. Проверьте текст перед использованием. Ничего не публикуется автоматически.</p>
 ${box('Материал занятия',`${group(B('fill','Пример для маркетолога','Lightbulb'),S('blank','Очистить поля','RotateCcw'))}
 <small>${noDraft} Эти поля не отправляются модели.</small><div class="maker-fields">${fields.map(([id,n,p,max])=>field('maker-'+id,n,d.maker[id]||'',p,id==='skill'?1:3,max)).join('')}</div>${warn}
 ${group(primary('preview','Проверить и собрать урок','BookOpenCheck'),B('save-lesson','Скачать JSON','Download'))}<div class="hm-line"><button class="button" data-act="hub-new" data-value="lesson">Отправить урок на проверку</button><a class="button" href="#projects">Открыть каталог проектов</a></div>`,'BookOpen')}
 ${note('Как провести в паре','Дайте ученикам вымышленную задачу. Каждый пишет свою инструкцию до показа чужой работы. Затем они сверяют факты и меняются ролями. Итоговое задание с другим условием каждый решает самостоятельно.')}`
}
export function html(d,s,info,p,w){
 const groupKeys=['proof','report'].includes(d.tab)?['proof',...(manages(s)?['report']:[])]:['setup','guide'].includes(d.tab)?['setup','guide']:d.tab==='cost'?['cost']:['home','talk','lab','create']
 const options=Object.fromEntries(groupKeys.map(k=>[k,tabs[k]||'Навыки отдела']))
 const lab=d.tab==='proof'||d.tab==='report'
 const home=()=>d.testing?diagnostic(d):d.lesson?lesson(d,s):hero(d,s)+`<div class="tc-grid tc-start">${roadmap(d)}<div class="tc-stack">${teacher(d,s,null)}${proofBanner(p,d)}</div></div>`
 const content=['setup','talk','lab'].includes(d.tab)?workshopView(d,s,p,w):d.tab==='proof'?proofPage(p,d,s):d.tab==='report'&&manages(s)?reportPage(p,s):d.tab==='guide'?settings(d,s.thread.role):d.tab==='cost'?economy(d):d.tab==='create'?studio(d):home()
 return `<div class="tc tc-shell"><div class="tc-top">${groupKeys.length>1?selections('tab',options,d.tab,'Раздел'):''}
 ${d.tab==='cost'?'<a class="button" href="#usage">← Расходы и лимиты API</a>':d.tab==='proof'||d.tab==='report'?'<a class="button" href="#skills">Карта навыков</a>':''}
 ${d.tab==='report'?'':`<div class="tc-line"><small>${['guide','setup'].includes(d.tab)?'Сервис':'Изучаю'}</small>${providers(d)}</div>`}</div>
 ${s.status.release&&!s.status.workshop||s.status.legacy?note('Сервер предыдущей версии','Для нового разбора через OpenAI запустите Start-Mentor.cmd версии 0.17 или новее и откройте адрес из нового окна.','tc-warm'):''}
 ${d.lesson&&d.tab!=='home'?S('continue','Вернуться к уроку «'+findLesson(d.lesson).name+'»','ArrowLeft'):''}
 ${content}
 ${lab?'':`<div class="tc-foot"><small id="tc-save">${e(info)}</small>${group(S('records','Перенос прогресса','History'),S('erase','Сбросить обучение','RotateCcw'))}</div>`}</div>`
}
