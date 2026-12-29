import { e, btn } from './views.mjs'
import { icon } from './icons.mjs'
import { supplies, periods, companies, suppliers, stages, fields, column, fieldName, cell, original, differs,
  findRecords, draft, totals, corrections } from './simulator-model.mjs'

const format=new Intl.NumberFormat('ru-RU')
const money=value=>format.format(value)+' ₽'
const steps=['Журнал','Сверка','Правка','Итоги']
const primary=label=>`<button type="submit" class="primary">${e(label)}${icon('ArrowRight',17)}</button>`
const ref=doc=>`${e(doc.number)} от ${e(doc.date)}`
const product=row=>`<b>${e(row.name)} · ${e(row.size)}</b><small>${e(row.sku)}</small>`
const task={
  journal:'Найдите черновик поступления по накладной. Склад уже сверил её с товаром.',
  compare:'Отметьте в каждой строке только те поля черновика, которые отличаются от накладной.',
  edit:'Исправьте отмеченные поля в учебной копии. Вводите целые штуки и рубли.',
  audit:'Сложите количество штук и суммы всех строк. Внесите оба итога для самопроверки.',
}
const hints={
  journal:'Сначала выберите месяц из накладной. Отбор оставляет только подходящие записи. Если строка пропала, проверьте организацию, поставщика и номер.',
  compare:'Сравните одну строку за раз. Найдите артикул и размер, затем проверьте число штук и цену одной штуки. Если оба значения совпадают, оставьте строку без отметок.',
  edit:'Накладная поставщика служит образцом. Перенесите из неё верное значение в поле той же строки. Упаковки сначала пересчитайте в штуки.',
  audit:'Сложите числа из графы «После правки». Для второго итога сложите суммы строк в рублях. Даже при равных итогах стоит отдельно проверить размеры.',
}
const guidance={
  journal:'Выберите месяц накладной в поле «Период».',
  compare:'Сверьте артикул и размер до проверки цифр.',
  edit:'Меняется только копия в этом тренажёре.',
  audit:'Учитывайте и строки, которые не пришлось менять.',
}

function progress(stage) {
  const pos=stages.indexOf(stage)
  return `<ol class="sim-steps" aria-label="Этапы сверки">${steps.map((step,n)=>`<li
    ${n===pos?'aria-current="step"':n<pos?'class="sim-complete"':''}>
    <span>${n<pos?icon('Check',15):n+1}</span>${step}</li>`).join('')}</ol>`
}

function assignment(doc) {
  return `<div class="sim-slip">
    <span class="sim-symbol">${icon('FileText',23)}</span>
    <div><small>Накладная поставщика</small><b>${ref(doc)}</b></div>
    <div><small>Организация</small><b>${e(doc.company)}</b></div>
    <div><small>Поставщик</small><b>${e(doc.supplier)}</b></div>
  </div>`
}

export function coach(run,{message,error,hint,pro}) {
  const {stage,solo}=run
  const prompt=hint?hints[stage]:message||(!solo&&stage==='journal'&&pro?
    'Задайте период и отборы, найдите номер, сверьте строки и исправьте копию. В конце проверьте итоги.':
    !solo?guidance[stage]:'Работайте без подсказок. Можно перейти к разбору с наставником.')
  return `<div class="sim-coach${error?' sim-error':''}" id="sim-coach" role="status" tabindex="-1" data-initial-focus>
    ${icon(error?'CircleAlert':solo?'Target':'MessageSquareText',21)}
    <div><b>${e(task[stage])}</b><p>${solo?'Самостоятельно':'Наставник'} · ${e(prompt)}</p></div>
    ${btn('sim-hint',solo?'Позвать наставника':hint?'Скрыть подсказку':'Объяснить проще','','plain')}
  </div>`
}

function select(name,label,all,items,value) {
  return `<label>${label}<select name="${name}"><option value="">${all}</option>
    ${items.map(([id,text])=>`<option value="${e(id)}" ${id===value?'selected':''}>${e(text)}</option>`).join('')}</select></label>`
}
const named=items=>items.map(v=>[v,v])

export function results(filters) {
  const docs=filters?findRecords(filters):[]
  const empty=filters?'Измените период или снимите отборы. Все условия действуют одновременно.':
    'Введите номер учебной накладной или только цифры номера.'
  return `<div class="sim-tools"><h3>Журнал поступлений <span>· ${docs.length}</span></h3>
    ${btn('sim-clear','Снять отборы','ListFilter','plain')}</div>
    ${!docs.length?`<div class="sim-empty">${icon('FolderSearch',24)}<div><b>Нет совпадений</b><p>${empty}</p></div></div>`:
    `<div class="sim-records">
      <div class="sim-record" aria-hidden="true"><span>Накладная</span><span>Дата</span><span>Организация</span><span>Поставщик</span></div>
      ${docs.map(doc=>`<button type="button" class="sim-record" data-act="sim-pick" data-value="${e(doc.id)}"
        aria-label="Открыть ${ref(doc)}, ${e(doc.company)}, ${e(doc.supplier)}">
        <b>${icon('FileText',17)}${e(doc.number)}</b><span>${e(doc.date)}</span>
        <span>${e(doc.company)}</span><span>${e(doc.supplier)}</span>
        <strong>Открыть ${icon('ChevronRight',16)}</strong></button>`).join('')}
    </div>`}`
}

function journalView(filters) {
  return `<form id="sim-search" autocomplete="off">
    ${select('period','Период','Все месяцы',Object.entries(periods),filters.period)}
    ${select('company','Организация','Все организации',named(companies),filters.company)}
    ${select('supplier','Поставщик','Все поставщики',named(suppliers),filters.supplier)}
    <label>Номер накладной<input name="number" type="search" maxlength="12" value="${e(filters.number)}" placeholder="Например, Н-15" spellcheck="false"></label>
    <button class="primary" type="submit">${icon('Search',17)}Найти</button>
  </form>
  <div id="sim-results" aria-live="polite">${results(filters)}</div>`
}

function amount({qty,price,pack=1}) {
  const count=pack===1?qty+' шт.':(qty/pack)+' уп. по '+pack+' шт.'
  return `<b>${count}</b><small>${money(price)} за шт.</small>`
}

function markBoxes(row,n,marks) {
  return `<div class="sim-marks">${fields.map(field=>{
    const name=cell(n,field)
    return `<label><input type="checkbox" name="${name}" value="yes" ${marks.includes(name)?'checked':''}
      aria-label="${e(fieldName(row,field))}">${column[field]}</label>`
  }).join('')}</div>`
}

function editFields(row,n,values) {
  const inputs=fields.filter(field=>differs(row,field)).map(field=>{
    const name=cell(n,field)
    return `<label>${field==='qty'?'Штук':'Цена, ₽'}<input inputmode="numeric" name="${name}" maxlength="${field==='qty'?3:4}"
      aria-label="${e(fieldName(row,field))}" required value="${e(values[name]??original(row,field))}"></label>`
  }).join('')
  return inputs?`<div class="sim-edits">${inputs}</div>`:`<small>Без изменений</small>`
}

export const markCount=n=>'Отмечено полей · '+n
const subtotal=rows=>{
  const {qty,sum}=totals(rows)
  return 'В копии · '+qty+' шт. · '+money(sum)
}

export function editSummary(doc,values) {
  const preview=corrections(doc,values)
  return preview?subtotal(draft(doc,preview)):'Проверьте числа'
}

function worksheet(doc,run,values) {
  const {stage,marks,edits}=run, compare=stage==='compare',edit=stage==='edit'
  const originalDraft=draft(doc,{}), updated=draft(doc,edits)
  let summary=''
  if(compare)summary=markCount(marks.length)
  if(edit)summary=values===edits?subtotal(updated):editSummary(doc,values)
  const left=compare?'Черновик 1С':edit?'До правки':'После правки'
  const right=compare?'Где ошибка?':edit?'Правки в копии':'Сумма строки'
  const submit=compare?'Проверить отметки':edit?'Применить к копии':'Проверить итоги'
  return `<form id="sim-${stage}" autocomplete="off">
    <table class="sim-sheet" aria-label="Сверка строк накладной">
      <thead><tr><th>Товар</th><th>Накладная</th><th>${left}</th><th>${right}</th></tr></thead>
      <tbody>${doc.rows.map((row,n)=>`<tr>
        <th scope="row">${product(row)}</th>
        <td data-label="Накладная">${amount(row)}</td>
        <td data-label="${left}">${amount(compare||edit?originalDraft[n]:updated[n])}</td>
        <td data-label="${right}">${compare?markBoxes(row,n,marks):edit?editFields(row,n,values):
          `<b>${money(updated[n].qty*updated[n].price)}</b>`}</td></tr>`).join('')}</tbody>
    </table>
    ${stage==='audit'?`<div class="sim-audit">
      <label>Всего штук<input inputmode="numeric" required maxlength="4" name="qty" value="${e(values.qty)}"></label>
      <label>Сумма, ₽<input inputmode="numeric" required maxlength="9" name="sum" value="${e(values.sum)}"></label>
    </div>`:''}
    <div class="sim-tools sim-bottom">
      ${btn('sim-back',compare?'К журналу':edit?'К сверке':'К правке','ArrowLeft','plain')}
      <output id="sim-count">${summary}</output>
      ${primary(submit)}
    </div>
  </form>`
}

function receipt(doc,{solo,errors}) {
  const before=totals(draft(doc,{})),after=totals(doc.rows)
  const fmt=(value,field)=>field==='qty'?value+' шт.':money(value)
  return `<div class="sim-receipt" data-initial-focus tabindex="-1">
    <div class="sim-success">${icon('CircleCheck',30)}
      <div><h3>Накладная сверена ${solo?'самостоятельно':'с наставником'}</h3>
      <p>Все строки и итоги совпали. ${errors?'Ошибок до верного результата · '+errors:'Получилось с первой попытки.'}</p></div>
    </div>
    <dl>${doc.rows.map(row=>fields.filter(field=>differs(row,field)).map(field=>
      `<div><dt>${e(fieldName(row,field))}</dt><dd>${fmt(original(row,field),field)} → <b>${fmt(row[field],field)}</b></dd></div>`
    ).join('')).join('')}
      <div><dt>Всего штук</dt><dd>${before.qty} → <b>${after.qty}</b></dd></div>
      <div><dt>Сумма</dt><dd>${money(before.sum)} → <b>${money(after.sum)}</b></dd></div>
    </dl>
    <p>${e(doc.lesson)}</p>
    <p class="sim-small">Изменена только учебная копия. Самопроверка в браузере не подтверждает квалификацию.</p>
    <div class="sim-tools">${btn('close','Закончить','Check','button')}
      ${btn('sim-solo','Повторить самостоятельно','ArrowRight','primary')}</div>
  </div>`
}

function choose(run,soloOnly) {
  return `<div class="sim-choose">
    <h3 data-initial-focus tabindex="-1">${soloOnly?'Самостоятельный повтор':'Выберите поставку'}</h3>
    <p>Новая попытка заменит текущую. Самостоятельный повтор проходит на другой поставке без подсказок.</p>
    ${supplies.map((doc,n)=>n===run.index&&soloOnly?'':`<div class="sim-tools">
      <div><b>${ref(doc)}</b><small>${e(doc.supplier)} · ${e(doc.company)}</small></div>
      <div class="row">${!soloOnly?btn('sim-start',n===run.index?'Начать заново':'С наставником','MessageSquareText','button',n):''}
        ${n!==run.index?btn('sim-independent','Самостоятельно','Target','button',n):''}</div></div>`).join('')}
    ${btn('sim-cancel','Вернуться к текущей попытке','ArrowLeft','plain')}
  </div>`
}

function activeView(run,ui) {
  if(ui.chooser)return choose(run,ui.chooser==='solo')
  const doc=supplies[run.index]
  const head=progress(run.stage)+assignment(doc)
  if(run.stage==='done')return head+receipt(doc,run)
  return head+coach(run,ui)+(run.stage==='journal'?journalView(run.filters):worksheet(doc,run,ui.values||run.edits))
}

export function simulatorView(run,ui) {
  return `<section class="sim-workplace">
    <div class="sim-tools sim-mode"><small>${icon('WifiOff',15)}Учебная база · Поставка ${run.index+1} из ${supplies.length}</small>
      ${ui.chooser?'':btn('sim-change','Другой пример','RefreshCw','plain')}</div>
    ${activeView(run,ui)}
    <p class="sim-small sim-footer">Данные вымышлены. Связи с рабочей 1С нет. ${e(ui.storage)}</p>
  </section>`
}
