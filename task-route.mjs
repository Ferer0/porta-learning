// Подсказки для самостоятельной попытки. Не подменяют регламенты отдела.
export function dayOffset(day,n){
 const value=new Date(day+'T12:00:00Z')
 if(!Number.isFinite(+value)||value.toISOString().slice(0,10)!==day)return ''
 value.setUTCDate(value.getUTCDate()+n)
 return value.getUTCFullYear()>9999||value.getUTCFullYear()<1?'':value.toISOString().slice(0,10)
}
export function weekFor(day,tasks){
 const start=(new Date(day+'T12:00:00Z').getUTCDay()+6)%7
 return Array.from({length:7},(_,i)=>{
  const key=dayOffset(day,i-start)
  const open=tasks.filter(t=>t.day===key&&!t.done)
  return {key,count:open.length,minutes:open.reduce((n,x)=>n+(Number(x.minutes)||0),0)}
 })
}
export function routeFor(text){
 const cases=[
  [/парс|скрипт|агент|(?:^|[^а-я])бот|интеграц|сервис|разработ|приложен|код написа/i,'Опишите один вход и ожидаемый выход. Прогоните пример на копии без внешних отправок.','Подайте пустой вход и повторите успешный случай. Проверьте сообщение об ошибке и отсутствие дублей.'],
  [/письм|рассыл|баннер|пост |реклам|текст|клиент/i,'Определите адресата и нужное действие. Напишите короткий вариант только по подтверждённым фактам.','Сверьте числа, условия и обещания с источником. Попросите читателя назвать следующий шаг.'],
  [/таблиц|расч[ёе]т|сумм|продаж|отч[её]т|выгруз|выручк/i,'Уточните период и единицы. Вручную посчитайте одну строку и только затем повторите на всём наборе.','Сверьте итог независимым подсчётом. Отдельно проверьте пропуски и повторы.'],
  [/урок|обуч|инструкц|курс|гайд/i,'Выберите одно действие ученика. Покажите пример с исходными данными и результатом.','Измените одно условие и дайте повторить без подсказки. Проверьте результат по исходному критерию.']
 ]
 return cases.find(([match])=>match.test(text))?.slice(1)
}
export function questionDraft(name,text,prompt){
 const title=name.slice(0,130)
 const limit=1024-title.length-prompt.length-2
 if(limit<40)return
 const short=text.length>limit
 const take=limit-5
 // Сохраняем начало и конец, где часто находятся критерии приёмки.
 const cut=Math.ceil(take*.62)
 const excerpt=short?text.slice(0,cut).replace(/[\ud800-\udbff]$/,'')+'\n[…]\n'+text.slice(cut-take).replace(/^[\udc00-\udfff]/,''):text
 return {title,question:[title,excerpt,prompt].join('\n'),short}
}
