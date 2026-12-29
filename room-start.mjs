import { assembledDraft,revisionOwner } from './revision.mjs'
import { snapshot } from './exchange.mjs'
import { emptyDoc,readDoc,readSpec } from './room-state.mjs'
import { privateTopic } from './learn-data.mjs'

const stage=(name,guide='',check='')=>({name,guide,check})
export function template(kind,example=false){
  const lesson=kind==='lesson'
  const spec={kind,title:'',source:'',criterion:'',practice:'',steps:(lesson?
    ['Разобрать пример','Применить правило','Сверить результат']:['Уточнить условия','Подготовить результат','Проверить и сдать']).map(v=>stage(v))}
  const doc=emptyDoc(spec.steps.length)
  if(!example)return {spec,doc}
  if(!lesson){
    Object.assign(spec,{title:'Сверка поставки по размерам',source:'Учебная накладная Б-23',criterion:'Отдельно указаны план, факт и разница для S и M. Есть вывод по пересорту и следующий шаг.',
      steps:[
        stage('Сверить единицы','Убедитесь, что в накладной указаны пары. Уточните фасовку S.','Установлено, сколько пар в одной пачке.'),
        stage('Посчитать по размерам','Запишите в рабочем документе факт минус план. Не сворачивайте две строки в одну.','Проверьте знак каждой разницы.'),
        stage('Передать итог старшему','Составьте короткий вывод. Назовите, что нужно перепроверить до приёмки.','Остаток одного размера не скрывает нехватку другого.')]})
    Object.assign(doc,{brief:'Артикул Б-23. По накладной 6 пар S и 9 пар M. Получено 2 пачки S по 4 пары и 7 пар M. Сверьте расхождения и подготовьте записку старшему.',
      done:[0],step:1,notes:['Маркировка проверена. В одной пачке S четыре пары.','Количество S уже пересчитано. Нужно закончить строку M.',''],
      text:'Сверка Б-23\n\nS · план 6, факт 8, разница +2 пары.\nM · план 9, факт 7, разница \n\nВывод для старшего смены\n',
      next:'Допишите разницу по M в отмеченном месте. Затем сравните итог по двум размерам.',deadline:'До конца учебной смены',
      questions:[{ask:'Что перепроверить перед приёмкой?',answer:'',blocking:true}]})
    doc.cursor=doc.text.indexOf('\n\nВывод')
  }else{
    Object.assign(spec,{title:'Как проверить вывод ИИ по отчёту',source:'Учебный отчёт · вымышленные значения',
      criterion:'Сверены исходное значение, разница, единицы и процент роста. Объяснена причина ошибки ИИ.',
      practice:'Самостоятельно проверьте новую задачу. В апреле было 80 заказов, в мае 100. ИИ написал «Рост на 125%». Дайте правильную формулировку и покажите расчёт.',
      steps:[
        stage('Найти основу сравнения','В марте было 40 заказов, в апреле 60. ИИ написал «Рост на 150%». Выпишите исходную и новую величины.','В знаменателе должно оказаться значение за март.'),
        stage('Проверить расчёт','Посчитайте разницу, разделите её на исходное число и умножьте на 100. В нашем примере (60 − 40) / 40 × 100 = 50%.','150% от прежнего объёма и рост на 50% описывают одно изменение.'),
        stage('Объяснить коллеге','Составьте проверяемую формулировку. Пример запроса к ИИ — «Было [число], стало [число]. Покажи абсолютный прирост и его долю от исходного значения».','Назовите оба числа, период и единицы. Проверьте ответ без ИИ.')]})
    doc.brief='Вместе исправьте вывод ИИ по марту и апрелю. Затем каждый решает новую задачу и получает отзыв другого участника.'
    doc.next='Сопоставить 40 и 60 заказов. Указать, какое число взять за основу.'
  }
  return {spec,doc}
}
export function fromBrief(message,result){
  const t=snapshot(message)
  const spec={title:(message.guide.title||'Работа по ТЗ').slice(0,150),source:'ТЗ из диалога',kind:'work',
    steps:t.steps.map(name=>stage(name)),practice:'',criterion:t.check}
  const doc={...emptyDoc(t.steps.length),brief:t.body,step:message.revision.step,done:t.done,text:result??t.outcome,
    next:t.next,blocker:t.blocker,deadline:t.deadline,questions:t.questions.map(q=>({ask:q.ask,blocking:q.blocking,answer:''}))}
  doc.cursor=doc.text.length
  return {spec,doc}
}
export function fromLesson(row){
  const l=row?.lesson
  if(!l||row.origin!=='local'||l.private||privateTopic(l))throw Error('Для личного или закрытого материала создайте отдельный групповой урок с вымышленными данными.')
  const spec={kind:'lesson',title:l.title,source:'Урок · '+l.title,practice:l.practice,criterion:l.criteria.join('\n'),
    steps:l.steps.map(x=>stage(x.title,[x.action,x.example&&'Пример. '+x.example,x.why].filter(Boolean).join('\n\n'),x.check))}
  const doc=emptyDoc(spec.steps.length)
  doc.brief=[l.outcome,l.mistake&&'Частая ошибка. '+l.mistake].filter(Boolean).join('\n\n')
  doc.done=[...new Set(row.done.filter(i=>i>=0&&i<spec.steps.length))]
  doc.step=Math.min(row.step,spec.steps.length-1)
  doc.next=row.step===3?'Перейти к индивидуальной практике.':l.steps[doc.step].action
  return {doc,spec}
}
function pilotTemplate(lesson){
 const {spec,doc}=template(lesson?'lesson':'work')
 spec.source='Учебный пример · замените условия и проверьте участников'
 if(lesson){
  spec.title='Проверить обещания в ответе ИИ'
  doc.brief='Клиент запросил обмен. Заявка принята, решение ещё не принято. ИИ написал «Завтра привезём замену». Исправьте текст по фактам.'
  spec.steps=[
   stage('Найти неподтверждённое обещание','Разделите ответ на проверяемые утверждения.','Найдены обещание замены и дата.'),
   stage('Переписать ответ','Пример. Заявка принята. Дата и решение пока неизвестны.','Каждый факт подтверждён условием.'),
   stage('Проверить чужую формулировку','Покажите коллеге точную цитату и условие, с которым её сравнили.','Есть объяснение правки, а не только согласие.')]
  spec.practice='Заказ упакован, но перевозчик его ещё не принял. ИИ пишет «Уже в пути, доставка сегодня». Исправьте ответ и объясните каждую правку.'
  spec.criterion='Указан фактический статус, убраны неподтверждённые событие и дата. Для каждого изменения приведено основание.'
  doc.next='Запишите два утверждения из ответа ИИ и назовите их источники.'
 }else{
  spec.title='Пилот инструмента перед запуском'
  doc.brief='Проверьте инструмент на обезличенном примере. Передайте результат коллеге для независимого повтора, запишите расхождения и решение о доработке.'
  spec.steps=[
   stage('Указать сценарий и доступ','Кто открывает инструмент? Что он подаёт на вход? Какие права нужны?','Есть ожидаемый результат и разрешённые данные.'),
   stage('Передать пример коллеге','Оставьте исходный пример и шаг воспроизведения. Коллега повторяет его и проверяет пустой ввод.','Записаны ожидаемый и фактический результаты.'),
   stage('Принять решение','Укажите ограничения и ответственного за следующий шаг.','Каждое расхождение закрыто или явно отложено.')]
  spec.criterion='Коллега воспроизвёл сценарий. Для каждого отклонения есть действие. Решение о запуске записано отдельно.'
  doc.text='Инструмент и версия\n\nПример и ожидаемый результат\n\nНаблюдения коллеги\n\nРешение и следующий шаг\n'
  doc.next='Заполните первый пример и передайте на повторную проверку.'
 }
 return {spec,doc}
}
export function seed(s,source){
  if(source==='pilot'||source==='claims')return pilotTemplate(source==='claims')
  if(source==='lesson'||source==='work')return template(source)
  if(source==='sample'||source==='class')return template(source==='class'?'lesson':'work',true)
  if(source==='learn')return fromLesson(s.learn.current().active)
  if(source.startsWith('brief-')){
    const m=s.thread.messages[Number(source.slice(6))]
    if(s.thread.branch||!m?.revision)throw Error('Откройте план ТЗ.')
    const match=s.work?.brief===assembledDraft(m.revision)&&!s.work.imported
    return fromBrief(m,match&&s.work.work?s.work.work:undefined)
  }
  if(source==='review'){
    if(s.work.imported)throw Error('Для импортированного урока подготовьте отдельный учебный пример.')
    const {brief,work}=s.work
    const m=revisionOwner(s.thread)?.message
    const value=m&&assembledDraft(m.revision)===brief?fromBrief(m,work):template('work')
    if(!value.spec.title)value.spec.title='Проверка работы по ТЗ'
    if(!value.spec.criterion)value.spec.criterion='Сверить каждое требование ТЗ с подготовленным результатом.'
    Object.assign(value.doc,{brief,text:work,cursor:document.getElementById('wk-work')?.selectionStart??work.length})
    return value
  }
  throw Error('Выберите источник для пространства.')
}
export function draftInput(base,data){
  const {spec,doc}=base
  const steps=spec.steps.map((_,i)=>stage(data['name'+i],data['guide'+i],data['check'+i]))
  const next={...doc,brief:data.brief,text:data.text,step:Number(data.step),notes:steps.map((_,i)=>data['note'+i]),
    done:steps.flatMap((_,i)=>data['done'+i]?[i]:[]),next:data.next,deadline:data.deadline,blocker:data.blocker,
    cursor:doc.text===data.text?doc.cursor:data.text.length,questions:doc.questions.map((q,i)=>({...q,ask:data['q'+i],answer:data['a'+i]}))}
  return {spec:{...spec,title:data.title,criterion:data.criterion,source:data.source,practice:data.practice||'',steps},doc:next,
    invite:base.people.filter(id=>data['member-'+id])}
}
export function confirmInput(v){
  const spec=readSpec(v.spec)
  return {spec,doc:readDoc(v.doc,spec.steps.length),invite:v.invite}
}
