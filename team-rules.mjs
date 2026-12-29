export const skillsList=['Текст и промпты','Монтаж','1С','Разработка','Аналитика','Дизайн','Автоматизация']
export function skillMatch(text){
 const tags=[/текст|копирай|промпт|промт|письм|запрос к ии/i,/монтаж|видео|ролик/i,/1[сc]/i,/парс|скрипт|(?:^|[^а-яёa-z])код(?:а|ом|у|е)?(?![а-яёa-z])|вайбкод|в[ае]бкод|сайт|разработ|python/i,/анализ|аналит|выгруз|таблиц|расч[ёе]т|excel/i,/дизайн|макет|баннер/i,/интеграц|автомат|(?:^|[^а-яёa-z])(?:агент|(?:чат-?)?бот)(?:а|у|ом|ов|ы|е|ам|ами|ах)?(?![а-яёa-z])/i]
 return skillsList.filter((v,i)=>tags[i].test(text))
}
export function responseMatch(p,levels,when){
 const missing=p.tags.filter(tag=>!Number.isInteger(levels[tag])||levels[tag]<p.level||levels[tag]>3)
 const text=missing.length?'Требуют уточнения · '+missing.join(', '):
  'По самооценке подходят все навыки. '+(when?.trim()?'Проверьте время и подтвердите отклик.':'Укажите, когда сможете приступить.')
 return {missing,text}
}
export function guideFor(body){
 const rows=body.split(/\n+|(?<=[.!?])\s+/u).map(x=>x.trim()).filter(Boolean)
 const find=(pattern,empty)=>rows.filter(x=>pattern.test(x)).join(' ')||empty
 return [
 ['Зачем',find(/цел[ьи]|чтобы|помог|нужен|позвол|для /i,rows[0])],
 ['С чего начать',find(/откро|войд|загруз|выберите|укаж|ввод|перв|нажм|встав|зайди|запусти|сохраните|перейдите|добавьте|скачайте|отправьте/i,'Уточните у автора, где открыть инструмент и какой пример можно использовать.')],
 ['Что понадобится',find(/файл|входн|источник|доступ|роль|формат|уч[ёе]тн|пример|прав[ао] /i,'Уточните необходимые права и исходные данные.')],
 ['Проверка',find(/проверь|свер|готов|долж|результат|получ|итог/i,'Запросите у автора образец правильного результата.')],
 ...rows.some(x=>/ошиб|не удалось|не получ|сбо[йя]|обратитесь/i.test(x))?[['Если не получается',find(/ошиб|не удалось|не получ|сбо[йя]|обратитесь/i)]]:[]]
}
export function inMyWork(p,me){
 if(p.kind==='help')return !p.mine.hidden&&p.author!==me&&(!p.closed||p.task?.responsible===me)
 return (p.kind==='brief'||p.kind==='skill')&&p.assigned&&!p.mine.done
}
// В календаре будущие дни показывают ровно свой срок. Пропущенные держим в сегодняшнем списке.
export function assignedOn(rows,day,today){
 return rows.filter(p=>p.kind!=='help'&&inMyWork(p)&&
   (p.due===day||day===today&&(!p.due||p.due<today)))
  .sort((a,b)=>(a.due||'9999-99-99').localeCompare(b.due||'9999-99-99'))
}
export function checkAttempt(d){
 const normalize=x=>String(x||'').toLowerCase().replace(/[^а-яёa-z0-9]+/g,' ').trim()
 const values=[d.try,d.verify].map(normalize)
 if(values.some(x=>x.length<10||new Set(x.split(' ')).size<2))return 'Назовите действие и конкретную проверку. В каждом поле нужно хотя бы два слова и 10 знаков.'
 if(values[0]===values[1])return 'Во втором поле опишите отдельно, с чем сверили результат.'
 if(!d.confirmed)return 'Сначала сверьтесь с условием автора.'
 return ''
}
export const sections={chat:'Наставник',brief:'Разбор ТЗ',teacher:'Уроки по ИИ',school:'Каталог уроков',work:'Проверка работы по ТЗ',rooms:'Совместная работа',apps:'Интеграции',learn:'Урок по своей задаче',ai:'Практика с ИИ',usage:'Расходы и лимиты API',notes:'Закладки',skills:'Карта навыков',share:'Памятки',shift:'План смены',projects:'Проекты'}
export const obstacles={lost:'Трудно найти действие',repeat:'Повторяю вручную',error:'Получаю ошибку',missing:'Не хватает инструкции'}
export function trends(events,days,now=Date.now()){
 const from=now-days*86400000, groups=new Map()
 for(const {at,section,kind,actor} of events){
  if(!(at>=from&&at<=now)||!Object.hasOwn(sections,section)||!Object.hasOwn(obstacles,kind))continue
  const key=section+':'+kind
  const item=groups.get(key)||{section,kind,count:0,authors:new Set()}
  item.count++; item.authors.add(actor);groups.set(key,item)
 }
 return {from,now,rows:Array.from(groups.values(),({authors,...row})=>({...row,people:authors.size})).sort((a,b)=>b.count-a.count)}
}
