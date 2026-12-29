// Узкий контракт стендов 1С:УТ и 1С:УНФ. Идентификаторы задаёт человек, значения
// реквизитов и фактический текст ошибки здесь передать нельзя.
export const screenActions = [
  { action:'find', form:'documents', title:'Найти документ', screen:'Список документов',
    query:'Как найти документ в 1С?', topic:'one-c', step:0 },
  { action:'count', form:'stock', title:'Сверить остатки', screen:'Отчёт по остаткам',
    query:'Как проверить остатки в 1С?', topic:'stock', step:1 },
  { action:'available', form:'stock', title:'Сколько свободно для продажи', screen:'Отчёт по остаткам',
    query:'Как проверить свободный остаток и резерв в 1С?', topic:'stock', step:2 },
  { action:'receive', form:'receipt', title:'Сверить поставку', screen:'Приёмка',
    query:'Как сверить поставку с накладной?', topic:'receiving', step:0 },
]
export const screenIssues = [
  ['none','Нужен первый шаг'], ['empty','Пустой список'],
  ['mismatch','Данные не сходятся'], ['access','Нет доступа'],
]

const fields = ['app','configuration','version','form','action','issue','confirmed']
const isVersion = value => typeof value==='string' && /^\d{1,2}\.\d{1,3}(?:\.\d{1,4}){0,2}$/.test(value)

// Возвращает план только для знакомых сочетаний формы, действия и затруднения.
// Поисковый запрос всегда берём из справочника, а не из запроса клиента.
export function screenPlan(body) {
  if(!body || typeof body!=='object' || Array.isArray(body) ||
      Object.keys(body).length!==fields.length || !fields.every(k=>Object.hasOwn(body,k)) ||
      body.app!=='1c' || !['ut','unf'].includes(body.configuration) || body.confirmed!==true ||
      !(body.version==='unknown' || isVersion(body.version)))return null
  const task=screenActions.find(x=>x.action===body.action && x.form===body.form)
  const issue=screenIssues.find(([id])=>id===body.issue)
  if(!task || !issue)return null
  const plan={...task,configuration:body.configuration,issue:issue[1],version:body.version}
  if(body.issue==='access')
    return {...plan,query:'Как запросить доступ к разделу?',topic:'access',step:0}
  if(body.issue==='empty'){
    if(task.form==='receipt')return {...plan,query:'Как найти документ в 1С?',topic:'one-c',step:1}
    plan.step=1
  }
  if(body.issue==='mismatch')plan.step=task.form==='receipt'?1:2
  return plan
}

// Оба режима используют один и тот же разрешённый шаг и его критерий.
// На сервере источник дополнительно проверяется мостом до передачи сюда.
export function screenGuidance(plan,row,expectedVersion) {
  const version=!isVersion(expectedVersion) || plan.version==='unknown' ? 'unknown' :
    expectedVersion===plan.version ? 'match' : 'mismatch'
  const name=plan.configuration==='ut'?'1С:УТ':'1С:УНФ'
  const notice={
    match:'Версия '+name+' совпадает с версией стенда. Названия команд зависят и от ваших прав.',
    mismatch:'Версии '+name+' различаются. Для стенда указана другая версия, поэтому расположение команд может отличаться. Перед действием уточните название раздела у наставника.',
    unknown:'Версия '+name+' не подтверждена. Сверьте её с наставником. Ниже только общий порядок проверки.',
  }[version]
  if(!row || row.id!==plan.topic || !row.steps?.[plan.step] || !row.check)
    return {version,notice,source:null,hint:'Для этой ситуации нет доступной инструкции. Уточните у ответственного, какой материал подходит для вашей формы.',
      check:'До уточнения оставьте рабочие документы без изменений.'}
  const {id,title,source}=row
  return {version,notice,source:{id,title,source},hint:row.steps[plan.step],check:row.check}
}
