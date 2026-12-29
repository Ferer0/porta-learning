import { e } from './views.mjs'
import { link,card,line,grid } from './panels.mjs'
import { simulationPanel } from './usage-simulation.mjs'
const operations={teacher:'Преподаватель',lab:'Лаборатория',learn:'Личный урок',chat:'Чат и прежние обращения',attachment:'Вложения',brief:'Редактор ТЗ','brief-step':'Разбор шага','work-review':'Проверка работы по ТЗ',transcribe:'Распознавание',speak:'Озвучка'}
const hints={teacher:'Сначала сформулируйте, на каком шаге застряли. Повтор теории доступен в учебном режиме.',lab:'Сначала прогоните учебный пример. Для сравнения меняйте один параметр, оставляя критерии одинаковыми.',learn:'Откройте сохранённый урок, прежде чем создавать такой же.',chat:'В длинном чате составьте сводку из цели, проверенных фактов и нерешённого вопроса.',attachment:'Обрежьте пустые поля, сохранив заголовки и единицы измерения.',brief:'Устраните противоречия в локальном режиме до проверки моделью.','brief-step':'Приложите только проверяемый шаг и его критерий.','work-review':'Проверьте арифметику локально, передайте модели неоднозначные фрагменты.',transcribe:'Проверьте качество записи до повторной отправки.',speak:'Для черновика выберите голос устройства.'}
export function simulateLimit(first,reason,consent,context){
 const next=first==='api'?'chat':'api'
 if(!['api','chat'].includes(first)||consent!==true||reason!=='limit')return {stopped:true}
 return {next,context}
}
export function weeklyFocus(rows){
 const measured=rows.filter(r=>r.measured>0&&r.tokens>0)
 const total=measured.reduce((sum,r)=>sum+r.tokens,0)
 const top=measured.sort((a,b)=>b.tokens-a.tokens)[0]
 const failed=rows.reduce((n,r)=>n+(r.failed||0)+(r.rejected||0),0)
 const coverage=rows.reduce((n,r)=>n+(r.measured||0),0)
 const calls=rows.reduce((n,r)=>n+r.calls,0)
 return {top,share:top?Math.round(top.tokens*100/total):null,total,failed,coverage,calls}
}
export function tokenScenario(before,after,count){
 if(![before,after,count].every(x=>Number.isSafeInteger(x)&&x>0&&x<=10000000))return 'Укажите три целых числа от 1 до 10 000 000.'
 const delta=(before-after)*count
 return (delta===0?'Расход не меняется.':(delta>0?'Меньше на ':'Больше на ')+Math.abs(delta).toLocaleString('ru-RU')+' токенов за неделю.')+' Это расчёт по вашим числам. Сверьте факты и ограничения на новом примере, прежде чем менять шаблон.'
}
function focus(rows){
 const {top,share,total,failed,coverage,calls}=weeklyFocus(rows)
 const msg=top?'На '+(operations[top.section]||top.section)+' приходится '+share+'% измеренных токенов ('+top.tokens+' из '+total+'). '+(hints[top.section]||'Проверьте повторные запросы.'):'Недостаточно данных о токенах. Сравните два запроса на одной задаче.'
 const pending=rows.reduce((n,r)=>n+(r.pending||0),0)
 return `<p>${e(msg)}</p><small>Показания есть у ${coverage} из ${calls} вызовов. ${failed?'Неуспешных или отклонённых — '+failed+'. Проверьте причину перед повтором. ':''}
 ${pending?'Без подтверждённого итога — '+pending+'. До сверки статуса не повторяйте запрос. ':''}
 ${coverage<calls?'Доля посчитана только по известным токенам. Полная сумма неизвестна.':''}</small>
 <p>Проверка на следующей неделе · сравните число попыток и токены на одну принятую задачу с тем же критерием. Длина текста сама по себе не доказывает экономию.</p>`
}
const calculator=`<details><summary>Посчитать эффект от изменения запроса</summary>
 <p>Возьмите два проверенных ответа на одну задачу. Используйте полные токены входа и выхода из отчёта. Денежная оценка зависит от тарифа.</p>
 <div id="hm-estimate">${grid(...['Токенов до','Токенов после','Повторов в неделю'].map(label=>`<label>${label}<input type="number" step="1" min="1" max="10000000"></label>`))}
 <button type="button" class="button" data-act="hub-estimate">Рассчитать разницу</button><p role="status"></p></div></details>`
export function estimate(){
 const root=document.querySelector('#hm-estimate')
 root.querySelector('[role=status]').textContent=tokenScenario(...Array.from(root.querySelectorAll('input'),x=>x.valueAsNumber))
}
export function perResult(tokens,count,accepted){
 if(![tokens,count,accepted].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9)||!count||!tokens||accepted>count)throw Error('Проверьте токены, число задач и принятых результатов.')
 return accepted?{unit:tokens/accepted,share:accepted/count}:null
}
export function compareResults(){
 const root=document.getElementById('hm-cost-unit'),box=root.querySelector('[role=status]')
 try{
  const [a,b]=Array.from(root.querySelectorAll('fieldset'),section=>perResult(...Array.from(section.querySelectorAll('input'),field=>field.valueAsNumber)))
  if(!a||!b){box.textContent='В одной из групп нет принятых результатов. Сравнение невозможно.';return}
  const format=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})
  const delta=b.unit-a.unit
  box.textContent='Токенов на принятый результат · '+format(a.unit)+' → '+format(b.unit)+'. Принято · '+format(a.share*100)+'% → '+format(b.share*100)+'%. '+
   (b.share<a.share?'Доля принятых работ снизилась. Разберите возвраты, прежде чем менять запрос.':delta<0?'Вторая группа расходует меньше токенов при сопоставимом критерии приёмки.':delta>0?'Вторая группа расходует больше токенов.':'Расход одинаковый.')
 }catch(err){box.textContent=err.message}
}
const perTask=`<details><summary>Сколько токенов уходит на принятый результат</summary>
 <p>Сравните похожие задачи по одному критерию. Включите токены всех повторных запросов и правок. Задачи считайте один раз.</p>
 <div id="hm-cost-unit">${grid(...['До','После'].map(title=>`<fieldset><legend>${title}</legend>${['Всего токенов','Всего задач','Принято задач'].map((l,j)=>`<label>${l}<input type="number" step="1" min="${j===2?0:1}" max="1000000000"></label>`).join('')}</fieldset>`))}
 <button type="button" class="button" data-act="hub-per-result">Сравнить расход</button><p role="status"></p></div><small>Ручной расчёт без отправки данных. Токены не показывают цену по тарифу или остаток подписки.</small></details>`
export function savings(s,report){
 const data=report?.week
 const rows=data?.rows||[]
 const breakdown=rows.map(r=>card(operations[r.section]||r.section,`<p>Вызовов — ${r.calls} · токены — ${r.measured?r.tokens:'нет показаний'} · измерено ${r.measured} из ${r.calls}</p><small>${r.failed+r.rejected?'Неуспешных или отклонённых вызовов — '+(r.failed+r.rejected)+'. Сначала разберите причину. ':''}${e(hints[r.section])}</small>`))
 return `<section class="hm">${line(link('cost','Калькулятор расходов'),link('setup','Настроить ИИ'))}
 ${grid(card('API · за последние 7 дней',data?`<small>Этот профиль · журнал сервера, UTC · ${data.start} — ${data.end}</small>${rows.length?focus(rows):'Вызовов нет. Сравните два запроса на одинаковой задаче до выбора модели.'}`:'Нет недельной статистики. Не повторяйте запрос после ошибки сети, пока не проверите журнал.'),card('Как экономить лимит чата','Оставьте в запросе цель, важные ограничения, один пример и критерий. После сокращения проверьте, остались ли исключения. Данные подписки портал не получает.'))}
 ${rows.length?`<details><summary>Расходы по разделам · ${rows.length}</summary>${grid(...breakdown)}<small>До обновления уроки и лаборатория учитывались в чате. Сводка пересчитывается при открытии и обновлении отчёта. Успешный ответ API не подтверждает приёмку работы. Для точной стоимости нужны идентификатор работы, все её повторы и тариф каждого вызова.</small></details>`:''}
 ${perTask}
 ${calculator}
 <details><summary>Урок · сократить контекст без потери условий</summary>
 <p>Сформулируйте цель, оставьте нужные факты и ограничения. Уберите повторы. Выберите нужные части примера и проверьте, остались ли исключения.</p>
 <form id="usage-context">${contextExample.map(([text,required],i)=>`<label class="hm-tick"><input type="checkbox" name="part${i}" checked>${e(text)}</label>`).join('')}
 <button class="button" type="submit">Сравнить объём</button><p role="status"></p></form></details>
 ${simulationPanel(s)}</section>`
}
const contextExample=[
 ['Сверь поставку с накладной.',true],
 ['По накладной 12 пар, по факту 12 упаковок.',true],
 ['Не пересчитывай без данных о составе упаковки.',true],
 ['Сверь поставку с накладной.',false],
 ['Вчера мы обсуждали оформление таблиц.',false]
]
export function compareContext(data){
 const current=contextExample.filter((_,i)=>data['part'+i]==='on').map(([text])=>text)
 const original=contextExample.map(([text])=>text)
 const missing=contextExample.filter(([text,required])=>required&&!current.includes(text))
 return 'Знаков с пробелами · '+original.join(' ').length+' → '+current.join(' ').length+'. '+
   (missing.length?'Верните условие «'+missing[0][0]+'»':'Цель, факты и ограничение сохранены. Сверьте результат на тех же данных.')+
   ' Это длина текста. Стоимость и число токенов не измерялись.'
}
export function runSimulation(){
 const root=document.querySelector('#hm-switch')
 const form=root?.querySelector('#usage-simulate')
 if(form)return form.requestSubmit()
 if(!root)return
 const get=name=>root.querySelector('[name="'+name+'"]')
 const result=simulateLimit(get('first').value,get('reason').value,get('confirm').checked,'Сравнить две таблицы. Сверить даты.')
 root.querySelector('#hm-result').textContent=get('model').selectedOptions[0].text+' · '+get('period').selectedOptions[0].text+' · '+(result.stopped?({network:'Сбой сети. Переход остановлен во избежание повторного запроса.',denied:'Нет доступа к источнику. Проверьте права.',limit:'Остановлено. Разрешите перенос учебной сводки для теста.'}[get('reason').value]):'Тестовый переход в '+(result.next==='api'?'API':'чат')+'. Сводка — '+result.context)+' Внешних вызовов нет.'
}
