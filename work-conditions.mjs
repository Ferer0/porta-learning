// Одинаковые признаки для редактора и сверки. В редакции граница должна
// сохраниться дословно по смыслу. В результате допускается значение в её пределах.
const clean=s=>s.toLowerCase().replaceAll('ё','е').replaceAll('−','-').replace(/\s+/gu,' ').trim()
const measure=/(?<![\p{L}\d])([+-]?(?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d+)?)(?: *(тыс(?:яч[аи]?)?|млн)\.?)? *(пар(?:а|ы|у|е|ах|ами)?|упаков(?:ок|к(?:а|и|у|е|ах|ами)?)|пач(?:ек|к[аиу])|короб(?:ок|к[аиу])|шт(?:ук[аи]?)?|ед(?:иниц[а-я]*)?|%|процент(?:а|ов)?|₽|руб(?:ль|ля|лей)?|кг|килограмм(?:а|ов)?|мл|см|литр(?:а|ов)?|л)(?!\p{L})/gu
const operators=/(?<!\p{L})(не более|не больше|не выше|не превышая|максимум|до|не менее|не меньше|не ниже|минимум|от|менее|меньше|более|больше|ровно|<=|>=|≤|≥|<|>)\s*$/u
const boundary=word=>!word||word==='ровно'?'exact':
 /^(до|максимум|не более|не больше|не выше|не превышая|≤|<=)$/u.test(word)?'max':
 /^(от|минимум|не менее|не меньше|не ниже|≥|>=)$/u.test(word)?'min':
 /^(менее|меньше|<)$/u.test(word)?'lt':'gt'
const unitKey=u=>u.startsWith('пар')?'пары':u.startsWith('упаков')?'упаковки':u.startsWith('пач')?'пачки':
 u.startsWith('короб')?'коробки':u.startsWith('шт')?'шт':u.startsWith('ед')?'ед':u.startsWith('процент')?'%':
 u.startsWith('руб')?'₽':u.startsWith('килограмм')?'кг':u.startsWith('литр')?'л':u
const dimension=u=>['пары','упаковки','пачки','коробки','шт','ед'].includes(u)?'количество':
 ['л','мл'].includes(u)?'объём':u==='кг'?'масса':u==='см'?'размер':u
const negation=/(?<!\p{L})(не|нет|нельзя|без|только|кроме|запрещ[а-я]*|исключая|никогда|отсутств[а-я]*)(?!\p{L})(?:\s+([\p{L}-]+))?/gu
export function conditions(source){
 const facts=[],limits=[]
 for(const raw of source.split(/[\n;]+|(?<=[.!?])\s+(?=[А-ЯЁA-Z])/u)){
  const line=raw.trim(),text=clean(line)
  for(const match of text.matchAll(measure)){
   const left=text.slice(Math.max(0,match.index-45),match.index)
   const op=operators.exec(left)?.[1],unit=unitKey(match[3])
   const v=Number(match[1].replaceAll(' ','').replace(',','.'))*(match[2]==='млн'?1e6:match[2]?1000:1)
   const key=dimension(unit)
   const subject=key==='%'&&/скидк[а-я]*\s*(?:[:—–-]\s*)?(?:не [а-я]+|[а-я]+)?\s*$/u.test(left)?'скидка':
     key==='%'&&/ставк[а-я]*\s*(?:[:—–-]\s*)?(?:не [а-я]+|[а-я]+)?\s*$/u.test(left)?'ставка':key
   facts.push({line,unit,key,subject,bound:boundary(op),value:v,phrase:[op,match[0]].filter(Boolean).join(' ')})
  }
  for(const m of text.matchAll(negation)){
   if(m[1]==='не'&&/^(?:более|выше|ниже|превышая|менее|больше|меньше)$/u.test(m[2]||'')&&/^\s*\d/u.test(text.slice(m.index+m[0].length)))continue
   const words=text.slice(m.index+m[0].length).match(/^\s+([\p{L}-]+)/u)
   limits.push({line,phrase:m[0],word:m[2],condition:words?m[0]+' '+words[1]:m[0]})
  }
 }
 return {facts,limits}
}
export function retainedConditions(original,draft){
 const signature=text=>{
  const {facts,limits}=conditions(text)
  return JSON.stringify([facts.map(x=>[x.value,x.unit,x.bound,x.subject]),limits.map(x=>x.condition),
   clean(text).match(/[+-]?\d+(?:[.,:/-]\d+)*(?:\s*[%₽$€])?/gu)?.map(x=>x.replaceAll(' ',''))])
 }
 return signature(original)===signature(draft)
}
export function conditionChecks(brief,work){
 const task=conditions(brief),answer=conditions(work),out=[]
 const add=(a,b,key,state,title,advice)=>out.push({key:'condition:'+key,state,title,advice,claim:b.line,basis:a.line,fromBrief:true})
 const eligible=x=>x.line.length<=220&&!/[=?]|(?:^|\s)(?:пример|если|прогноз|возможно|будет|допустим|около|примерно)(?!\p{L})/iu.test(x.line)
 const byKey=(facts,key)=>facts.filter(x=>x.key===key)
 for(const a of task.facts){
  if(!eligible(a)||byKey(task.facts,a.key).length!==1)continue
  const hits=byKey(answer.facts,a.key)
  if(hits.length!==1||!eligible(hits[0]))continue
  const b=hits[0],key=a.subject
  const bare=x=>clean(x.line).replace(/[.!]$/u,'')===x.phrase
  if((key==='%'||key==='₽')&&!(bare(a)&&bare(b))||key!==b.subject)continue
  if(/(?<!\p{L})(?:не|вместо|если|планируется|нет)\s+(?!более|менее|больше|меньше|выше|ниже|превышая)/iu.test(a.line+' '+b.line))continue
  if(!Number.isFinite(a.value)||!Number.isFinite(b.value)||Math.max(Math.abs(a.value),Math.abs(b.value))>1e12)continue
  const comparison='В ТЗ «'+a.phrase+'», в работе «'+b.phrase+'». '
  if(a.unit!==b.unit){
   add(a,b,key,'conflict','Разные единицы измерения',comparison+'Сверьте единицы по документу и при необходимости уточните состав упаковки.')
   continue
  }
  if(a.bound!==b.bound&&b.bound!=='exact'){
   add(a,b,key,'conflict','Изменено ограничение',comparison+'Верните исходное условие или уточните согласованную границу.')
   continue
  }
  const ok=a.bound===b.bound?a.value===b.value:
    a.bound==='max'?b.value<=a.value:a.bound==='min'?b.value>=a.value:a.bound==='lt'?b.value<a.value:b.value>a.value
  if(!ok)add(a,b,key,'conflict','Значение расходится с условием',comparison+'Сверьте границу и фактическую величину с источником.')
  else if(a.bound!==b.bound&&a.value===b.value&&!/по факту|фактическ|применен|предоставлен/iu.test(clean(b.line)))
   add(a,b,key,'manual','Граница записана как точное значение',comparison+'Уточните, это фактическая величина или новая формулировка условия. Сохраните ограничение в редакции задания.')
  else add(a,b,key,'agrees','Величина соответствует условию',comparison+'Проверьте, относятся ли значения к одной позиции.')
 }
 for(const a of task.limits){
  if(!a.word||!eligible(a)||a.word.length<3)continue
  const anchor=a.condition.split(' ').slice(1).join(' ')
  const hits=work.split(/[\n;]+|(?<=[.!?])\s+/u).filter(x=>x.length<=220&&clean(x).includes(anchor))
  if(hits.length!==1||clean(hits[0]).includes(a.phrase))continue
  const line=hits[0].trim()
  add(a,{line},'restriction:'+a.word,'manual','Проверьте ограничение «'+a.phrase+'»','В найденной строке нет исходной оговорки. Проверьте запрет или исключение по всему тексту.')
 }
 return out
}
