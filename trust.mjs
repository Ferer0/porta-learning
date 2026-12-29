// Цвет обозначает тип основания. Уровень уверенности в процентах не вычисляем.
const reasons={
  policy:['Регламент компании','Утверждённое правило из подключённого реестра. Действует в указанной области.'],
  team:['Опыт коллег','Материал прошёл проверку в отделе. Для исключений сверьтесь с владельцем процесса.'],
  public:['Официальная документация','Открытая справка разработчика. Проверьте версию программы и свои права.'],
  model:['Предположение ИИ','Проверьте факты и команды по первоисточнику. Сгенерированный ответ может содержать ошибки.'],
  conflict:['Противоречие','Действующие указания расходятся. Приостановите действие и уточните правило у эксперта.'],
  stale:['Источник изменился','Материал обновлён или отозван. Перед применением откройте его актуальную версию.'],
  example:['Учебный пример','Разбор на вымышленных данных. Правила компании нужно уточнить отдельно.'],
  personal:['Личный материал','Сформировано из ваших данных. Отдел этот материал не проверял.'],
  local:['Локальная подсказка','Ответ сформирован на устройстве без подтверждения по документам отдела.'],
  missing:['Нет подтверждённого источника','Уточните вопрос или обратитесь к эксперту.']
}
const normalize=s=>String(s||'').trim().toLowerCase().replaceAll('ё','е').replace(/\s+/gu,' ')
const active=k=>k&&(!k.status||k.status==='published')&&(!k.expires||k.expires>Date.now())
export function conflictFor(k,entries=[]){
  if(!active(k)||k.kind!=='team')return null
  return entries.find(x=>active(x)&&x.id!==k.id&&x.dept===k.dept&&x.kind==='team'&&(
    k.ruleKey&&k.ruleKey===x.ruleKey&&k.decision&&x.decision&&k.decision!==x.decision||
    normalize(x.title)===normalize(k.title)&&x.steps?.some(t=>{
      const a=normalize(t)
      return a.length>7&&k.steps?.some(p=>a==='не '+normalize(p)||'не '+a===normalize(p))
    })
  ))||null
}
export function typeOfBasis(k){
  if(k?.external&&k.kind==='team'&&k.authority==='policy')return 'policy'
  if(k?.kind==='team')return 'team'
  if(k?.kind==='public'&&k.url)return 'public'
  return k?'example':'local'
}
export function trustLabel(code,version){
  const [name,info]=reasons[code]||reasons.local
  return `<details class="proof-badge proof-${code}"><summary>${name}${Number.isSafeInteger(version)?' · версия '+version:''}</summary><p>${info}</p></details>`
}
export function basis(message,k,outdated=false,extra=[]){
  if(message.conflict||conflictFor(k,extra)||message.quality?.ok===false&&/противореч/iu.test(message.quality.reason||''))return trustLabel('conflict')
  if(outdated)return trustLabel('stale')
  if(message.missing)return trustLabel('missing')
  const generated=message.provider==='openai'
  return (generated?trustLabel('model'):'')+(k?trustLabel(typeOfBasis(k),k.version):generated?'':trustLabel(message.note||message.branchCell||message.brief||message.media?'personal':'local'))
}
export const lessonBasis=(lesson,origin)=>trustLabel(origin==='openai'?'model':origin==='import'?'personal':lesson.basis||(lesson.url?'public':lesson.private?'team':'example'),lesson.version)
export function outdatedSource(meta,source){
  return !!(meta&&(meta.casebook||meta.id?.startsWith?.('e-'))&&(!active(source)||meta.version&&meta.version!==source.version))
}
