import { findDept } from './mentor.mjs'
import { supplies, stages, fields, cell, differs, parseFilters, findRecords, totals, newRun,
  readAmount, corrections, mismatch, correctMarks, restoreRun } from './simulator-model.mjs'
import { simulatorView, results, coach, editSummary, markCount } from './simulator-view.mjs'

const storeKey='happy-legacy:simulator:1'
const same=(a,b)=>a.dept===b.dept&&a.role===b.role
const key=({dept,role})=>JSON.stringify([dept,role])
const selected=(doc,data)=>doc.rows.flatMap((row,n)=>fields.map(f=>cell(n,f))).filter(k=>data[k]==='yes')
const numberInput=value=>typeof value==='string'&&/^[\d \u00a0\u202f]{0,9}$/.test(value)?value:''
const element=id=>globalThis.document?.getElementById(id)
const searchHelp=(doc,filters)=>{
  if(filters.period&&doc.date.slice(3,5)!==filters.period)return 'Дата накладной не попадает в выбранный период. Проверьте месяц.'
  if(filters.company&&doc.company!==filters.company)return 'Активный отбор по организации скрывает нужное поступление.'
  if(filters.supplier&&doc.supplier!==filters.supplier)return 'Сравните поставщика в накладной с отбором в журнале.'
  if(filters.number&&!doc.number.slice(2).includes(filters.number))return 'Проверьте порядок цифр в номере накладной.'
  return 'В списке есть нужная запись. Сверьте номер, дату, организацию и поставщика.'
}

export function installSimulator({s,storage,modal,onSkill,notice}) {
  const attempts=new Map()
  let active,run,ui,temporary=false
  const allowed=()=>s.prefs?.history!==false
  function vault() {
    // В рабочем сеансе нельзя подменять хранилище вкладки общим localStorage.
    return storage??(s.account?null:globalThis.localStorage)
  }
  function load() {
    try{
      const raw=vault().getItem(storeKey)
      if(!raw||raw.length>64000)return []
      const rows=JSON.parse(raw)
      const valid=[]
      if(Array.isArray(rows))for(const item of rows.slice(0,100)){
        if(!findDept(item?.dept)?.roles.includes(item.role))continue
        const restored=restoreRun(item.run)
        if(restored)valid.push({dept:item.dept,role:item.role,run:restored})
      }
      return valid
    }catch(error){
      if(!(error instanceof SyntaxError))temporary=true
      return []
    }
  }
  function save() {
    if(!allowed()||temporary)return
    const {dept,role}=s.thread
    const rows=load().filter(r=>!same(r,s.thread))
    if(temporary)return
    try{vault().setItem(storeKey,JSON.stringify([{dept,role,run},...rows].slice(0,100)))}
    catch{temporary=true}
  }
  function clear(remove=false) {
    attempts.clear()
    active=run=ui=undefined
    if(remove){
      try{vault().removeItem(storeKey)}
      catch{temporary=true;notice?.('Не удалось удалить прогресс симулятора в этом браузере.')}
    }
  }
  function open() {
    active=key(s.thread)
    run=attempts.get(active)??(allowed()?load().find(r=>same(r,s.thread))?.run:null)??newRun()
    attempts.set(active,run)
    ui={pro:s.thread.mode==='pro'}
  }
  function draw() {
    ui.storage=!allowed()||temporary?'Прогресс доступен до обновления страницы.':
      s.account?'Этап сохраняется до выхода из сеанса.':'Этап сохраняется в этом браузере.'
    modal('Симулятор 1С · Поступления',simulatorView(run,ui))
  }
  function update(message='',error=false) {
    Object.assign(ui,{message,error,hint:false})
    if(error)run.errors++
    save()
    draw()
    return true
  }
  function start(index,solo) {
    run=newRun(index,solo)
    attempts.set(active,run)
    ui={pro:s.thread.mode==='pro'}
    return update()
  }
  function next(stage,message) {
    run.stage=stage
    ui.values=undefined
    return update(run.solo?'':message)
  }
  function applyFilters(filters) {
    run.filters=filters
    const message=run.solo?'Проверьте записи в журнале.':searchHelp(supplies[run.index],filters)
    return update(message)
  }
  function action(act,value='') {
    if(act==='sim-open'||act==='sim-solo'){
      open()
      if(act==='sim-solo'&&(!run.solo||run.stage==='done')){
        if(run.stage==='done')return start((run.index+1)%supplies.length,true)
        ui.chooser='solo'
      }
      draw()
      return true
    }
    if(!run||active!==key(s.thread))return false
    if(ui.chooser){
      if(act==='sim-cancel'){ui.chooser='';draw();return true}
      const index=supplies.findIndex((doc,n)=>String(n)===value)
      if(index<0)return false
      if(act==='sim-start'&&ui.chooser!=='solo')return start(index,false)
      if(act==='sim-independent'&&index!==run.index)return start(index,true)
      return false
    }
    if(act==='sim-change'){ui.chooser='choose';draw();return true}
    if(run.stage==='done')return false
    switch(act){
      case 'sim-hint':
        run.solo=false
        ui.hint=!ui.hint
        ui.error=false
        save()
        draw()
        return true
      case 'sim-clear':
        if(run.stage!=='journal')return false
        return applyFilters(parseFilters({period:run.filters.period}))
      case 'sim-pick':{
        if(run.stage!=='journal')return false
        const doc=supplies[run.index]
        const chosen=findRecords(run.filters).find(d=>d.id===value)
        if(!chosen)return false
        if(chosen!==doc){
          const note=chosen.number!==doc.number?'Отличается номер накладной.':
            chosen.date!==doc.date?'Номер совпал, но дата другая.':
            chosen.company!==doc.company?'Проверьте организацию. У двух компаний есть документы с таким номером.':
            'Сверьте название поставщика.'
          return update(run.solo?'Реквизиты не совпали с заданием. Повторите поиск.':note+' Откройте нужную строку.',true)
        }
        return next('compare','Реквизиты совпали. Сравните артикул, размер, число штук и цену за штуку.')
      }
      case 'sim-back':
        if(run.stage==='journal')return false
        return next(stages[stages.indexOf(run.stage)-1])
      default:return false
    }
  }
  const currentForm=form=>run&&active===key(s.thread)&&!ui.chooser&&run.stage!=='done'&&
    form?.id==='sim-'+(run.stage==='journal'?'search':run.stage)
  function submit(form,data) {
    if(!currentForm(form))return false
    const doc=supplies[run.index]
    switch(form.id){
      case 'sim-search':{
        const filters=parseFilters(data)
        if(!filters)return update('Введите только номер из учебной накладной, например Н-15.',true)
        return applyFilters(filters)
      }
      case 'sim-compare':{
        run.marks=selected(doc,data)
        if(!correctMarks(doc,run.marks)){
          if(run.solo)return update('Набор отметок пока неверен. Сверьте строки ещё раз.',true)
          const extra=doc.rows.some((row,n)=>fields.some(field=>
            run.marks.includes(cell(n,field))&&!differs(row,field)))
          return update(extra?'Среди отметок есть совпадающее поле. Проверьте каждую пару значений.':
            'Остались незамеченные расхождения. Сравните количество и цену по каждому размеру.',true)
        }
        return next('edit','Все расхождения найдены. Проверьте, по какой строке переносите каждое значение.')
      }
      case 'sim-edit':{
        const edits=corrections(doc,data)
        if(!edits)return update('Для количества введите от 1 до 999 штук, для цены — от 1 до 9 999 рублей без копеек.',true)
        run.edits=edits
        ui.values=undefined
        const wrong=mismatch(doc,edits)
        if(wrong!==-1){
          const {sku,size}=doc.rows[wrong]
          return update(run.solo?'Правки не прошли сверку. Проверьте копию повторно.':
            'Расхождение осталось в строке '+sku+' · '+size+'. Сравните единицы измерения и цену в накладной.',true)
        }
        return next('audit','Копия совпала с накладной. Внесите итоги по всем строкам, включая неизменённые.')
      }
      case 'sim-audit':{
        const {qty,sum}=totals(doc.rows)
        ui.values={qty:numberInput(data.qty),sum:numberInput(data.sum)}
        const count=readAmount(data.qty,9999)===qty
        if(!count||readAmount(data.sum,9999999)!==sum){
          return update(run.solo?'Итоги не совпали. Пересчитайте и попробуйте ещё раз.':
            !count?'Проверьте итог в штуках. Учитывайте все размеры и число штук в упаковке.':
            'Количество верно. Сложите суммы строк в рублях, включая все штуки.',true)
        }
        if(!correctMarks(doc,run.marks)||mismatch(doc,run.edits)!==-1)return false
        next('done')
        onSkill?.({id:'simulator',title:'Сверка накладных в 1С',verified:true,solo:run.solo})
        return true
      }
      default:return false
    }
  }
  function input(field) {
    if(!currentForm(field.form))return false
    const data=Object.fromEntries(new FormData(field.form)), doc=supplies[run.index]
    const output=element('sim-count')
    switch(field.form.id){
      case 'sim-search':{
        const filters=parseFilters(data)
        if(filters)run.filters=filters
        const list=element('sim-results'),note=element('sim-coach')
        if(list)list.innerHTML=results(filters)
        ui.error=ui.hint=false
        ui.message=filters&&!run.solo?searchHelp(doc,filters):''
        if(note)note.outerHTML=coach(run,ui)
        break
      }
      case 'sim-compare':
        run.marks=selected(doc,data)
        if(output)output.textContent=markCount(run.marks.length)
        break
      case 'sim-edit':{
        ui.values=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,numberInput(v)]))
        if(output)output.textContent=editSummary(doc,data)
        break
      }
      case 'sim-audit':ui.values={qty:numberInput(data.qty),sum:numberInput(data.sum)};break
      default:return false
    }
    return true
  }
  return {action,submit,input,clear}
}
