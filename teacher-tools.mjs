import {feedPanel} from './guide-feed.mjs'
import { e, btn } from './views.mjs'
import { icon as icon } from './icons.mjs'
import { directory, vendors, sites, categories, links, checked, rates, plans, walkthrough, searchTerms } from './teacher-guide.mjs'
import { prices, expenses, baseCosts, leanCosts, compactFacts, keep, pack } from './teacher-core.mjs'
import { instructions } from './teacher-logic.mjs'
export const B=(kind,label,glyph='',val='',style='')=>btn('tc-'+kind,label,glyph,'tc-button '+style,val)
export const primary=(kind,label,icon='ArrowRight',val='')=>B(kind,label,icon,val,'tc-primary')
export const S=(kind,label,icon='',val='')=>B(kind,label,icon,val,'tc-small')
export const group=(...x)=>`<div class="tc-group">${x.join('')}</div>`
export const note=(title,body,style='')=>`<div class="tc-note ${style}"><b>${e(title)}</b><p>${e(body)}</p></div>`
export const outbound=(url,label)=>`<a class="tc-link" href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)}${icon('ExternalLink',14)}</a>`
export const fold=(title,text,open=false)=>`<details ${open?'open':''}><summary>${e(title)}</summary><div class="tc-inner">${text}</div></details>`
export const box=(title,body,glyph='BookOpen',extra='')=>`<section class="tc-box ${extra}"><h2>${icon(glyph,20)}${e(title)}</h2>${body}</section>`
export const tag=(label,glyph='Sparkles')=>`<div class="tc-tag">${icon(glyph,16)}${e(label)}</div>`
export const field=(k,label,val,ph='',rows=3,max=850)=>`<label class="tc-field"><b>${e(label)}</b><textarea id="tc-${k}" data-tc="${k}" rows="${rows}" maxlength="${max}" placeholder="${e(ph)}" autocomplete="off">${e(val)}</textarea></label>`
export const warn=`<p hidden id="tc-warn" role="alert" tabindex="-1"></p>`
export const selections=(key,opts,value,title)=>`<div class="tc-tabs" role="group" aria-label="${e(title)}">${Object.entries(opts).map(([v,n])=>`<button type="button" aria-pressed="${value===v}" data-act="tc-${key}" data-value="${e(v)}">${e(n)}</button>`).join('')}</div>`
export const providers=d=>selections('vendor',vendors,d.vendor,'Изучаемый сервис')
export const directorySet=(d)=>{
 const terms=searchTerms(d.query)
 return directory.filter(x=>{
  if(x.vendor!==d.vendor)return false
  if(!terms.length)return d.filter==='all'||d.filter==='start'&&x.priority||x.group===d.filter
  const index=[x.title,x.path,x.action,x.check,categories[x.group]].join(' ').toLowerCase().replaceAll('ё','е')
  return terms.every(w=>index.includes(w))
 })
}
export function settingsRows(d){
 const list=directorySet(d)
 return `<p class="tc-faint">${list.length?'Найдено пунктов — '+list.length:'Ничего не найдено. Попробуйте «лимит», «обучение» или «память».'}</p>`+(!list.length?S('filter','Очистить поиск и показать все','RotateCcw','all'):'')+list.map((x,n)=>`<details class="tc-setting" id="tc-${x.id}" ${d.ref===x.id||(!d.ref&&n===0&&d.filter==='start'&&!d.query)?'open':''}>
   <summary><span>${d.marks.includes(x.id)?icon('CircleCheck',19):String(n+1).padStart(2,'0')}</span>${e(x.title)}</summary>
   <div class="tc-inner"><b class="tc-path">${e(x.path)}</b><p>${e(x.action)}</p>
   <p><strong>Как проверить. </strong>${e(x.check)}</p>
   ${group(`<button type="button" class="tc-button" data-act="tc-mark" data-value="${x.id}" aria-pressed="${d.marks.includes(x.id)}">${icon('Check',16)}${d.marks.includes(x.id)?'Проверено':'Отметить проверенным'}</button>`,outbound(links[x.ref],'Справка · '+vendors[x.vendor]))}</div></details>`).join('')
}
export function checkCaption(d){
 const set=directory.filter(x=>x.vendor===d.vendor)
 return 'Ваши отметки · первые пункты '+set.filter(x=>x.priority&&d.marks.includes(x.id)).length+' из '+set.filter(x=>x.priority).length+' · всего '+set.filter(x=>d.marks.includes(x.id)).length+' из '+set.length
}
export const styleOptions={learn:'Учусь с нуля',fast:'Работаю быстро',audit:'Проверяю факты'}
export function settings(d,role){
 const name=vendors[d.vendor],p=walkthrough[d.vendor]
 return `<div class="tc-title"><div>${tag('Справочник · '+checked,'SlidersHorizontal')}<h1>Справочник настроек ${name}</h1></div>${outbound(sites[d.vendor],'Открыть '+name)}</div>
  ${feedPanel(d.vendor)}<p>Проверьте сначала пять пунктов для своей учётной записи. «Проверено» означает вашу отметку в справочнике. Портал не меняет настройки аккаунта. Если пункта нет, откройте мастер и отметьте это в плане настройки. Названия меню и доступность функций зависят от версии, плана, региона и правил компании.</p>
  ${group(B('tab','Открыть мастер настройки','SlidersHorizontal','setup'))}
  ${fold('Короткие примеры для общих настроек',`<p>Это общие примеры. Для своего текста выберите «Мои инструкции». Там есть отдельные редакторы для Гида, чата и проекта.</p>${selections('style',styleOptions,d.style,'Вид инструкции')}<p class="tc-path">${e(instructions(role,d.style))}</p>${group(primary('copy','Скопировать инструкцию','Copy','settings'),S('lesson','Пройти урок','Play','assistant'))}`)}
  ${fold('Первый диалог · '+p.title,`<p>${e(p.how)}</p>${note('Вставьте в новый чат',p.prompt)}${group(S('copy','Скопировать пример','Copy','demo'),outbound(links[p.ref],'Справка '+name))}${note('Ориентир для сверки',p.expected,'tc-good')}${note('Типичная ошибка',p.error,'tc-warm')}${note('Теперь попробуйте сами',p.practice)}${fold('Сверить своё решение','<p>'+e(p.key)+'</p>')}`)}
  <div class="tc-box tc-stack"><div class="tc-line"><b id="tc-counter">${checkCaption(d)}</b>${S('unmark','Сбросить отметки','RotateCcw')}</div>
  <input id="tc-search" type="search" data-tc="search" aria-label="Поиск по настройкам" value="${e(d.query)}" placeholder="Поиск по всем настройкам ${name}">
  ${selections('filter',{start:'Первые 5',all:'Все',...categories},d.query?'':d.filter,'Раздел справки')}
  <div id="tc-list" aria-live="polite">${settingsRows(d)}</div></div>
  ${group(primary('lesson','К уроку по настройкам','ArrowRight','start'),B('tab','Оптимизация','ChartNoAxesCombined','cost'),outbound(plans[d.vendor],'Планы '+name))}`
}
const money=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:7}).format(n)
export function totals(d){
 const a=expenses(d.prices,d.base),b=expenses(d.prices,d.lean)
 if(!a||!b)return note('Проверьте цифры','Укажите неотрицательные числа. Токены и число задач должны быть целыми. Сумма чтения и записи кэша не превышает общий вход. Вызовов на задачу от 1 до 100.','tc-warm')
 const diff=a.total-b.total
 return `<div class="tc-metrics"><div><small>Исходно</small><strong>${money(a.total)}</strong></div><div><small>После правки</small><strong>${money(b.total)}</strong></div><div><small>${diff<0?'Удорожание':'Экономия'}</small><strong>${money(Math.abs(diff))}</strong>${a.total?' · '+Math.abs(diff/a.total*100).toLocaleString('ru-RU',{maximumFractionDigits:1})+'%':''}</div></div>
 <p>За принятый результат с учётом повторов — ${money(a.unit)} и ${money(b.unit)}. Суммы выше рассчитаны на ${d.prices.count} задач.</p>
 ${fold('Как получились суммы',`<p>Обычный вход = вход всего − чтение кэша − запись кэша. Умножьте каждую из четырёх групп токенов на её ставку и разделите на миллион. Прибавьте плату за инструменты, умножьте на число одинаковых вызовов и задач.</p>${[a,b].map((x,i)=>`<p>${i?'После правки':'Исходно'} за вызов — вход ${money(x.part[0])}, выход ${money(x.part[1])}, чтение ${money(x.part[2])}, запись ${money(x.part[3])}, прочее ${money(d[i?'lean':'base'].fee)}. Итого ${money(x.one)}.</p>`).join('')}`)}`
}
const amount=(d,k,n,label,id='')=>`<label><span>${label}</span><input type="number" value="${d[k][n]??''}" min="0" step="${(k==='prices'&&n!=='count'||n==='fee')?'any':'1'}" inputmode="decimal" aria-label="${e(id+' '+label)}" data-tc="${k}.${n}"></label>`
const trackPrice=(d,k,name)=>`<div class="tc-math"><h3>${name}</h3>${Object.entries({input:'Вход всего',output:'Выход всего',read:'Из входа в кэше',write:'Из входа в запись',fee:'Прочее за вызов, $',again:'Вызовов на задачу'}).map(([n,l])=>amount(d,k,n,l,name)).join('')}</div>`
export function packPreview(d){
 const result=pack(d.keep)
 return `<div class="tc-note"><b>${result.text.length} знаков · убрано ${result.saved}</b><p>${e(result.text)||'Выберите строки, которые нужно сохранить.'}</p></div>
 <small>Это длина текста в знаках. Точное число токенов зависит от модели и разбиения текста.</small>
 ${d.checked?result.missing.length?note('Верните существенные строки','Пропущены строки '+result.missing.map(k=>k+1).join(', ')+'. Сверьте цель, условия, исключения и контроль.','tc-warm'):result.extra.length?note('Смысл сохранён','Можно убрать ещё '+result.extra.length+' лишних строк. Проверьте устаревшие условия и обсуждение оформления.','tc-warm'):note('Краткая версия готова','Все ограничения сохранены. В новом чате попросите повторить условия, затем проверьте ответ по исходнику.','tc-good'):''}`
}
export function economy(d){
 const math=box('Сравнить расходы API',`<p>Ставки условные, в долларах за миллион токенов. Подставьте значения для выбранной модели. Расход подписки по этой формуле не рассчитывается.</p>
  ${group(...Object.entries(vendors).map(([k,v])=>outbound(links[rates[k]],v+' · цены API')))}
  <div class="tc-rates">${Object.entries({entry:'Вход, $',answer:'Выход, $',cache:'Чтение, $',warm:'Запись, $',count:'Задач'}).map(([n,l])=>amount(d,'prices',n,l)).join('')}</div>
  <div class="tc-duo">${trackPrice(d,'base','Исходно')}${trackPrice(d,'lean','После правки')}</div>
  <div id="tc-result" aria-live="polite">${totals(d)}</div>
  <small>Если провайдер показывает чтение и запись отдельно от обычного входа, сначала сложите эти категории для поля «Вход всего». Выход включает оплачиваемые токены рассуждения, если они уже вошли в отчёт. Выберите подходящую ставку длинного контекста. Разные тарифы считайте отдельно. Не учитываются налоги и конвертация.</small>
  ${group(S('defaults','Вернуть учебные цифры','RotateCcw'),`<a href="#usage" class="tc-link">Расходы этого портала ${icon('ArrowRight',14)}</a>`)}`,'ChartNoAxesCombined')
 return `<div class="tc-title"><div>${tag('Контекст и токены','Layers')}<h1>Калькулятор расходов на ИИ</h1></div>${S('lesson','К уроку','Play','cost')}</div>
 <p>Сравнивайте стоимость одинаково хороших результатов. Сначала уберите повторы, потом ограничьте ответ и только затем меняйте модель.</p>
 ${fold('С чего начать в '+vendors[d.vendor],`<p>${e(directory.find(x=>x.vendor===d.vendor&&x.priority&&x.group==='cost').action)}</p>${B('limit','Показать настройку лимита','SlidersHorizontal')}`)}
 ${box('Что взять в новый чат?',`<p>Подготовьте короткое задание о новой акции. Снимите отметки у лишних строк. Сохраните цель, действующие условия, исключения и проверку.</p>
 <div class="tc-duo"><div>${compactFacts.map((x,n)=>`<label class="tc-pick"><input type="checkbox" data-tc="keep" value="${n}" ${d.keep.includes(n)?'checked':''}><span>${n+1}. ${e(x)}</span></label>`).join('')}</div>
 <div class="tc-stack"><div id="tc-packed" aria-live="polite">${packPreview(d)}</div>${group(primary('pack','Проверить отбор','ListChecks'),S('copy','Скопировать','Copy','context'),S('restore','Вернуть все','RotateCcw'))}</div></div>`,'FileText')}
 ${math}
 ${box('Настройки модели для разработчика',`<p>Обычный пользователь задаёт формат словами. В API названия и поддержка параметров зависят от модели. Начните со значений по умолчанию и меняйте по одному.</p>
 ${fold('Длина ответа и усилие',`<p>max_output_tokens в Responses или max_tokens в Messages задаёт верхнюю границу, если параметр поддерживается. Оставьте запас для рассуждения. Слишком низкий предел может оборвать ответ. Проверьте причину завершения. Для простых преобразований сравните базовое и пониженное усилие.</p>${outbound(links.f5,'Рассуждение в OpenAI')}`)}
 ${fold('Температура и top_p',`<p>Температура влияет на разнообразие формулировок, top_p ограничивает набор вероятных продолжений. Для сравнения зафиксируйте остальные условия. Не меняйте оба параметра одновременно. Некоторые модели их не принимают. Низкое значение не гарантирует фактологичность или одинаковый ответ.</p>${outbound(links.apis1,'Параметры Responses')}`)}
 ${fold('Кэш и длинный контекст',`<p>Повторяемые инструкции ставьте в начало, переменные данные ближе к концу. Сверьте условия кэширования конкретной модели и фактические попадания в отчёте. В некоторых тарифах платная запись кэша выгодна только при повторном использовании. Кэш не заменяет краткое задание. Для Grok здесь указан каталог моделей. Условия кэширования требуют отдельной проверки.</p>${group(outbound(links.P1,'OpenAI · кэширование'),outbound(links.r3,'Claude · кэширование'),outbound(links.P3,'Grok · модели и цены'))}`)}
 ${fold('Как узнать число токенов',`<p>До отправки используйте счётчик выбранной модели, после — фактические поля usage. Учитывайте служебные инструкции, историю, инструменты, рассуждение и файлы. Не загружайте секреты в публичные счётчики.</p>${group(outbound(links.l0,'Что такое токен'),outbound(links.P4,'Подсчёт в Claude'),outbound(links.l7,'Учёт в OpenAI'))}`)}`,'SlidersHorizontal')}`
}
