import { riskReason } from './privacy.mjs'

// Входящий номер поставщика может повторяться в другой организации.
// Накладная и начальные значения черновика неизменны на протяжении попытки.
const item=(sku,name,size,qty,price,enteredQty=qty,enteredPrice=price,pack=1)=>
  ({sku,name,size,qty,price,enteredQty,enteredPrice,pack})
const record=(id,number,date,company,supplier)=>({id,number,date,company,supplier})
export const supplies=[
  {...record('p104','Н-27','19.03.2026','Листок','Северная нить'),
    rows:[
      item('ФТ-410','Футболка','M',12,450),
      item('ФТ-410','Футболка','L',8,450,6),
      item('ШР-205','Шорты','M',5,630,5,360),
    ],
    lesson:'Сверяйте отдельно количество и цену за штуку. Ошибка в любом из этих полей меняет сумму поступления.'},
  {...record('p209','Н-68','04.05.2026','Синица','Пёстрый лён'),
    rows:[
      item('СВ-601','Свитшот','S',6,920,4),
      item('ТС-107','Топ','S',10,320),
      item('СВ-601','Свитшот','M',4,920,6),
    ],
    lesson:'Итоги совпали ещё до правки. Два свитшота попали в другой размер. При одинаковой цене пересортицу видно только по строкам.'},
  {...record('p162','Н-34','27.04.2026','Листок','Ровный шов'),
    rows:[
      item('ПЛ-012','Полотенце','40×60',18,120,3,120,6),
      item('МЙ-033','Майка','L',9,270,9,290),
      item('ПЛ-012','Полотенце','50×70',12,120,12,120,6),
    ],
    lesson:'Проверьте единицы измерения. Переведите упаковки в штуки и используйте цену за штуку, чтобы не учесть фасовку дважды.'},
]
export const journal=[
  ...supplies,
  record('p107','Н-27','19.03.2026','Синица','Ровный шов'),
  record('p111','Н-72','20.03.2026','Листок','Северная нить'),
  record('p114','Н-68','31.03.2026','Листок','Ровный шов'),
  record('p127','Н-27','02.04.2026','Синица','Пёстрый лён'),
  record('p143','Н-43','16.04.2026','Синица','Ровный шов'),
  record('p157','Н-34','24.04.2026','Листок','Северная нить'),
  record('p204','Н-34','03.05.2026','Синица','Пёстрый лён'),
  record('p211','Н-68','04.05.2026','Листок','Северная нить'),
  record('p230','Н-86','17.05.2026','Листок','Ровный шов'),
].sort((a,b)=>a.id.localeCompare(b.id))

export const periods={'03':'Март 2026','04':'Апрель 2026','05':'Май 2026'}
export const companies=[...new Set(journal.map(d=>d.company))]
export const suppliers=[...new Set(journal.map(d=>d.supplier))]
export const stages=['journal','compare','edit','audit','done']
export const fields=['qty','price']
export const column={qty:'Количество',price:'Цена'}
export const fieldName=(row,field)=>column[field]+' · '+row.sku+' · '+row.size
export const cell=(n,field)=>field+n
export const original=(row,field)=>field==='qty'?row.enteredQty:row.enteredPrice
export const differs=(row,field)=>row[field]!==original(row,field)
export const changedCells=doc=>doc.rows.flatMap((row,n)=>fields.filter(field=>differs(row,field)).map(field=>cell(n,field)))

export function newRun(index=0,solo=false) {
  const filters=[
    {period:'04',company:'Синица'},
    {period:'03',company:'Листок'},
    {period:'05',company:'Синица'},
  ][index]
  return {index,solo,stage:'journal',filters:{...filters,number:'',supplier:''},marks:[],edits:{},errors:0}
}

export function parseFilters({number='',period='',company='',supplier=''}) {
  if(typeof number!=='string'||number.length>12||riskReason(number))return null
  const cleaned=number.trim().toUpperCase().replace(/^№\s*/,'').replace(/^[НH]\s*[-–—]?\s*/,'')
  if(typeof period!=='string'||number.trim()&&!/^\d{1,3}$/.test(cleaned) ||
     period!==''&&!Object.hasOwn(periods,period) || company!==''&&!companies.includes(company) ||
     supplier!==''&&!suppliers.includes(supplier))return null
  return {period,company,supplier,number:cleaned}
}

export function findRecords({number,period,company,supplier}) {
  return journal.filter(doc=>(!number||doc.number.slice(2).includes(number)) &&
    (!period||doc.date.slice(3,5)===period) && (!company||doc.company===company) &&
    (!supplier||doc.supplier===supplier))
}

// Суммы в заданиях целые, в рублях. Отсекаем округление, знаки и экспоненты.
export function readAmount(value,max=9999) {
  const text=typeof value==='string'?value.trim():''
  if(!/^(?:\d{1,7}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,2})$/.test(text))return null
  const amount=Number(text.replace(/\s/g,''))
  return amount>0&&amount<=max?amount:null
}

export function draft(doc,edits) {
  return doc.rows.map((row,n)=>({
    qty:edits[cell(n,'qty')]??row.enteredQty,
    price:edits[cell(n,'price')]??row.enteredPrice,
  }))
}

export function totals(rows) {
  return rows.reduce((acc,{qty,price})=>({qty:acc.qty+qty,sum:acc.sum+qty*price}),{qty:0,sum:0})
}

export function corrections(doc,data) {
  const edits={}
  for(const name of changedCells(doc)){
    const value=readAmount(data[name],name.startsWith('qty')?999:9999)
    if(value===null)return null
    edits[name]=value
  }
  return edits
}

export function mismatch(doc,edits) {
  return draft(doc,edits).findIndex(({qty,price},n)=>doc.rows[n].qty!==qty||doc.rows[n].price!==price)
}

export function correctMarks(doc,marks) {
  const expected=changedCells(doc)
  return marks.length===expected.length&&expected.every(name=>marks.includes(name))
}

// Из хранилища читаем только известные поля и проверяем пройденные этапы.
// Восстановление экрана итога не вызывает событие о новом достижении.
export function restoreRun(value) {
  if(!value||!Number.isInteger(value.index)||!supplies[value.index]||
     typeof value.solo!=='boolean'||!stages.includes(value.stage)||!value.filters||
     typeof value.filters!=='object'||Array.isArray(value.filters)||
     !Number.isSafeInteger(value.errors)||value.errors<0||!Array.isArray(value.marks))return null
  const {index,stage,errors,solo}=value
  const doc=supplies[index], filters=parseFilters(value.filters)
  if(!filters||stage!=='journal'&&!findRecords(filters).includes(doc))return null
  const marks=doc.rows.flatMap((row,n)=>fields.map(f=>cell(n,f))).filter(name=>value.marks.includes(name))
  const edits={}
  for(const name of changedCells(doc)){
    const amount=value.edits?.[name]
    if(Number.isInteger(amount)&&amount>0&&amount<=(name.startsWith('qty')?999:9999))edits[name]=amount
  }
  if(['edit','audit','done'].includes(stage)&&!correctMarks(doc,marks))return null
  if(['audit','done'].includes(stage)&&mismatch(doc,edits)!==-1)return null
  return {index,stage,errors,solo,filters,marks,edits}
}
