import {e} from './views.mjs'
import {icon as i} from './icons.mjs'
import {B,S,primary,group,field,warn,outbound,tag} from './teacher-tools.mjs'
import {vendors,sites} from './teacher-guide.mjs'
import {setupOptions} from './workshop-core.mjs'
import {additions,destinations,placement,sizeLimit,surveyIssue,textFor} from './instructions.mjs'

const option=(k,x)=>{
 const [title,values]=setupOptions[k]
 return `<label class="tc-field"><b>${title}</b><select data-tc="ws-option-${k}">${Object.entries(values).map(([v,n])=>`<option value="${v}" ${v===x[k]?'selected':''}>${n}</option>`).join('')}</select></label>`
}
const where=(k,selected)=>`<button type="button" class="in-target" data-act="tc-ws-dest" data-value="${k}" aria-pressed="${selected}">${i(destinations[k][2],19)}<span><b>${destinations[k][0]}</b><small>${destinations[k][1]}</small></span>${i('ChevronRight',16)}</button>`
const targets=selected=>`<div class="in-places" role="group" aria-label="Куда вставить инструкцию">${Object.keys(destinations).map(k=>where(k,k===selected)).join('')}</div>`
export function applicationPanel(x,vendor,role){
 const text=textFor(x,role),at=x.appliedAt?.[x.space]
 const target=x.space==='code'?'Codex':vendors[vendor]
 const tried=[0,1,2].filter(n=>['ok','retry'].includes(x.results[n]))
 const passed=tried.filter(n=>x.results[n]==='ok').length
 const state=at?'Применено вручную · по вашей отметке '+new Date(at).toLocaleString('ru-RU'):'Черновик · применение не отмечено'
 const proof=tried.length?'Проверено ответов — '+tried.length+' из 3. Нужный признак найден в '+passed+' из '+tried.length+'.':'Пробы ещё не проверены.'
 return `<div class="tc-note" id="tc-ws-application" tabindex="-1">
   <b>${e(target)} · ${e(state)}</b>
   <p>${e(proof)} Проверка текста не подтверждает состояние аккаунта.</p>
   ${at?S('ws-unapply','Снять отметку о применении','RotateCcw'):text.trim()?B('ws-applied','Я применил этот текст в '+target,'Check'):''}
   <small>Личная отметка относится к текущему тексту. При её изменении пробы нужно пройти заново.</small></div>`
}
export function setupHeader(x,name){
 return `<div class="in-heading"><div><h1>Инструкции для ${name}</h1><p>${['Ответьте на два вопроса для персональных подсказок или сразу выберите, куда нужен текст.','Отмечайте только то, что проверили в самом сервисе.','У каждого назначения свой текст. Правки в одном разделе не меняют остальные.','Сверьте ответы с примерами. Портал не видит настройки вашего аккаунта.'][x.step]}</p></div>
 <div role="group" class="in-steps" aria-label="Этапы настройки">${[[0,'Анкета'],[2,'Инструкции'],[1,'Настройки аккаунта'],[3,'Проверка ответов']].map(([step,label],j)=>`<button type="button" data-act="tc-ws-stage" data-value="${step}" ${x.step===step?'aria-current="step"':''}><span>${j+1}</span>${label}</button>`).join('')}</div></div>`
}
export function survey(x,role){
 return `<div class="in-layout in-intro"><section class="in-paper"><div class="in-pair">
 ${field('ws-daily','Какую задачу вы решаете чаще всего?',x.daily,'Например, сверяю заказы и остатки',2,80)}
 ${field('ws-goalSkill','Чему хотите научиться?',x.goalSkill,'Например, находить расхождения в таблицах',2,80)}</div>
 <div class="in-pair">${field('ws-position','Должность в этой задаче',x.position,role,1,80)}${option('material',x)}${option('goal',x)}${option('level',x)}</div>
 <details class="in-more" ${x.hobby?'open':''}><summary>Уточнить рекомендации</summary><div class="tc-inner in-pair">${['task','platform','tool','space'].map(k=>option(k,x)).join('')}
 ${field('ws-hobby','Хобби для учебного примера',x.hobby,'Необязательно, остаётся в анкете',1,80)}</div></details>
 ${warn}<div class="tc-line">${primary('ws-next','Подготовить инструкции','WandSparkles')}<small>Выберите сервис вверху страницы. У каждого сервиса своя анкета, инструкции и отметки.</small></div></section>
 <aside class="in-menu">${tag('Пять отдельных текстов','PencilLine')}<h2>Написать самостоятельно</h2>${targets('')}</aside></div>`
}
export function editor(x,d,role,plan){
 const key=x.space,[title,,glyph,help]=destinations[key],model=vendors[d.vendor]
 const saved=x.paperVersions?.[key]
 const value=textFor(x,role),own=Object.hasOwn(x.papers||{},key)
 const source=key==='code'?'https://developers.openai.com/codex/guides/agents-md/':d.vendor==='chatgpt'?{project:'https://help.openai.com/en/articles/10169521-projects-in-chatgpt',personal:'https://help.openai.com/en/articles/8096356-chatgpt-custom-instructions'}[key]:''
 return `<div class="in-layout"><aside class="in-menu">${tag('Куда нужен текст','Layers')}${targets(key)}
 <div class="in-profile"><b>${e(x.position||role)}</b><small>${e(x.daily||'Анкета не заполнена')}</small>${S('ws-stage','Изменить анкету','PencilLine','0')}</div></aside>
 <section class="in-paper"><div class="tc-line"><h2 id="tc-ws-active" tabindex="-1">${i(glyph,21)}${title}</h2><small id="tc-ws-kind">${own?'Ваш текст':value?'По вашей анкете':'Ручной ввод'}</small></div>
 <p>${help}</p>
 <div class="in-destination">${i('ArrowUpRight',17)}<span><b>Куда вставить</b> · ${e(placement(key,d.vendor,plan))}</span></div>
 <div class="in-actions">${B('ws-compose','Написать по вопросам','PencilLine')}${primary('ws-copy','Скопировать текст','Copy','instruction')}</div>
 <div class="in-copy"><label for="tc-ws-draft">Текст инструкции</label><small id="tc-ws-length">${value.length} / ${sizeLimit}</small>
 <textarea data-tc="ws-draft" id="tc-ws-draft" rows="8" maxlength="${sizeLimit}" placeholder="Напишите, что должен делать ИИ. Ниже можно добавить готовые правила." autocomplete="off">${e(value)}</textarea></div>
 <div id="tc-ws-example" ${value.trim()?'hidden':''}>${B('ws-example','Заполнить учебным примером','Lightbulb')}</div>
 <div class="in-chips"><small>Добавить правило</small>${additions[key].map(([label],j)=>S('ws-rule',label,'Plus',String(j))).join('')}</div>${warn}
 <div class="tc-line">${B('ws-download','Скачать .txt','Download')}${surveyIssue(x)?S('ws-stage','Заполнить анкету','UserRound','0'):S('ws-restore','Вернуть текст по анкете','RotateCcw')}</div>
 <details class="hm-saved-rule"><summary>Копия инструкции · ${saved?e(new Date(saved.at).toLocaleString('ru-RU')):'ещё не сохранена'}</summary>
 <p>Одна версия для «${title}» в ${e(model)} в этой вкладке. Для постоянного хранения скачайте файл.</p>
 ${saved?`<blockquote>${e(saved.text)}</blockquote>`:''}
 <div class="tc-line">${B('ws-save-paper',saved?'Обновить копию':'Сохранить копию','Copy')}${saved?B('ws-revert-paper','Вернуть копию','RotateCcw'):''}</div></details>
 ${applicationPanel(x,d.vendor,role)}
 <div class="in-route">${tag('Как применить','ArrowUpRight')}<p>Сохраните прежние правила. Откройте сервис и пройдите по указанному выше пути. Скопируйте текст и вставьте вручную. Если нужного пункта нет, используйте текст в начале отдельного чата.</p>
 ${group(key==='code'?'':outbound(sites[d.vendor],'Открыть сайт '+model),source?outbound(source,'Инструкция OpenAI'):'',S('ws-simulate','Предпросмотр','FileText'),B('ws-pair','Сравнить до и после','ChartNoAxesColumn'),S('ws-next','Проверить ответы','Check'),S('tab','Полный справочник','BookOpen','guide'))}</div>
 <small>Ничего не отправляется автоматически. Для использования в другой вкладке скачайте текст. Не вставляйте пароли и личные данные.</small></section></div>`
}
