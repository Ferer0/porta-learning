import { e } from './views.mjs'
import { inspectFile } from './capture.mjs'
import { coach, plain, privateRequest } from './learn-data.mjs'

const sides={left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу'}
export function fragmentBox(width,height,bounds){
  if(![width,height].every(x=>Number.isSafeInteger(x)&&x>0&&x<=32768)||width*height>40000000)throw Error('Выберите снимок меньшего размера.')
  const [left,right,top,bottom]=Object.keys(sides).map(side=>Number(bounds[side]))
  if(![left,right,top,bottom].every(v=>Number.isInteger(v)&&v>=0&&v<=95)||left+right>95||top+bottom>95)
    throw Error('Оставьте не менее 5% по ширине и высоте.')
  const x=Math.ceil(left*width/100),y=Math.ceil(top*height/100)
  const w=Math.floor((100-right)*width/100)-x,h=Math.floor((100-bottom)*height/100)-y
  if(w<2||h<2)throw Error('Выберите фрагмент крупнее.')
  const ratio=Math.min(1,1400/Math.max(w,h))
  return {x,y,w,h,dw:Math.max(1,Math.floor(w*ratio)),dh:Math.max(1,Math.floor(h*ratio))}
}
const $=q=>document.querySelector(q)
function sample(){
  const c=document.createElement('canvas')
  c.width=900;c.height=340
  const ctx=c.getContext('2d')
  ctx.fillStyle='#f7faff';ctx.fillRect(0,0,c.width,c.height)
  ctx.font='bold 27px system-ui';ctx.fillStyle='#254685'
  ctx.fillText('Учебный отчёт по продажам',36,56)
  const rows=[['Категория','Пн','Вт','Всего'],['Браслеты','140','210','350'],['Шарфы','120','250','370'],['Общий итог','260','460','620']]
  rows.forEach((cols,row)=>{
    ctx.fillStyle=row===0?'#163667':row===3?'#dce8f9':'#ffffff'
    ctx.fillRect(36,86+row*56,828,54)
    ctx.fillStyle=row===0?'#ffffff':'#102444'
    ctx.font=(row===0||row===3?'bold ':'')+'23px system-ui'
    cols.forEach((v,n)=>ctx.fillText(v,[53,375,546,714][n],121+row*56))
  })
  return c
}
export function installFragment({s,modal,notice,post,trackProvider,current,ask}){
  function open(row){
    const step=row.step,stage=row.lesson.steps[step]?.title||'Практика'
    const context=row.lesson.title+' · '+stage
    const model=s.status.model
    const allowed=()=>s.status.online===true&&s.status.model===model&&s.status.version>=4&&!s.thread.branch&&!row.lesson.private&&row.origin!=='import'
    modal('Показать, где застрял',`<form id="ln-image" autocomplete="off">
      <b>${e(context)}</b>
      <p>Выберите учебный снимок без рабочих секретов. Обрежьте края ползунками. Внизу виден только выбранный фрагмент.</p>
      <label>Снимок экрана<input type="file" id="ln-pic" accept="image/jpeg,image/png,image/webp"></label>
      <button type="button" class="plain" id="ln-demo-pic">Попробовать на учебном снимке</button>
      <p id="ln-pic-error" role="status"></p>
      <div id="ln-crop" hidden>
        <div class="ln-trims">${Object.entries(sides).map(([k,name])=>`<label>${name} <span>0%</span><input type="range" min="0" max="95" step="1" value="0" name="${k}" aria-label="Обрезать · ${name}"></label>`).join('')}</div>
        <canvas aria-label="Предпросмотр выбранного фрагмента"></canvas>
        <label>На каком действии результат отличается?<textarea name="problem" minlength="3" maxlength="550" rows="2" required placeholder="Например, не вижу нужной кнопки">${e(row.input.slice(0,550))}</textarea></label>
        <p>Локально наставник ответит по описанию и текущему шагу. Изображение останется на устройстве до закрытия окна.</p>
        ${allowed()?`<label class="ln-consent"><input type="checkbox" name="cloud">Передать в OpenAI только фрагмент из предпросмотра, название темы и шага, вопрос, должность, отдел и уровень. Один платный запрос через ${e(model)}.</label>`:''}
        <button type="submit" class="primary">Разобрать по описанию</button>
      </div></form>`)
    const form=$('#ln-image'),dialog=$('#dialog'),pic=$('#ln-pic'),canvas=form.querySelector('canvas'),error=$('#ln-pic-error')
    const submit=form.querySelector('[type=submit]'),fields=form.elements
    let image,valid=false,seq=0
    const active=()=>dialog.open&&form.isConnected&&s.page==='learn'&&current().active===row&&row.step===step
    const reset=()=>{
      if(fields.cloud)fields.cloud.checked=false
      submit.textContent='Разобрать по описанию'
    }
    function draw(){
      valid=false
      reset()
      canvas.width=0
      submit.disabled=true
      if(!image)return
      try{
        const bounds={}
        for(const k in sides){
          bounds[k]=Number(fields[k].value)
          fields[k].previousElementSibling.textContent=bounds[k]+'%'
        }
        const {x,y,w,h,dw,dh}=fragmentBox(image.width,image.height,bounds)
        canvas.width=dw;canvas.height=dh
        const ctx=canvas.getContext('2d')
        ctx.fillStyle='white'
        ctx.fillRect(0,0,dw,dh)
        ctx.drawImage(image,x,y,w,h,0,0,dw,dh)
        valid=true
        submit.disabled=false
        error.textContent=''
      }catch(err){error.textContent=err.message}
    }
    dialog.addEventListener('close',()=>{seq++;image?.close();image=null;canvas.width=0},{once:true})
    async function load(file,example=false){
      const id=++seq
      valid=false;reset()
      image?.close();image=null
      $('#ln-crop').hidden=true
      if(!file&&!example)return
      try{
        if(!example&&inspectFile(file).kind!=='photo')throw Error('Допустимы только JPEG, PNG или WebP.')
        const next=await createImageBitmap(example?sample():file)
        if(id!==seq||!active()){next.close();return}
        image=next
        for(const k in sides)fields[k].value=0
        $('#ln-crop').hidden=false
        draw()
      }catch{if(id===seq)error.textContent='Не удалось прочитать снимок. Попробуйте небольшой JPEG, PNG или WebP.'}
    }
    pic.addEventListener('change',()=>load(pic.files[0]))
    $('#ln-demo-pic').addEventListener('click',()=>{pic.value='';load(null,true)})
    form.addEventListener('input',ev=>{
      if(ev.target.type==='range')draw()
      else if(ev.target===fields.cloud)submit.textContent=fields.cloud.checked?'Отправить фрагмент · платно':'Разобрать по описанию'
      else reset()
    })
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();ev.stopPropagation()
      if(!valid||!active()||s.busy)return
      const cloud=!!fields.cloud?.checked
      try{
        const q=plain(fields.problem.value,550,3)
        if(!cloud){
          dialog.close()
          return ask(current(),q,coach(row.lesson,step,q,row,s.extra))
        }
        if(!allowed()||privateRequest({...row,question:q},s.extra))throw Error('Используйте локальный разбор для этого материала.')
        const question=plain(context+' — '+q,1024,3)
        const frame=canvas.toDataURL('image/jpeg',.84)
        if(frame.length>1900000||!frame.startsWith('data:image/jpeg;base64,'))throw Error('Сократите область отправки.')
        const {dept,role,mode}=row
        s.busy=true
        for(const el of fields)el.disabled=true
        error.textContent='Наставник разбирает выделенный фрагмент…'
        let result
        try{
          result=await post('attachment',{dept,role,mode,question,attachment:{kind:'screen',frames:[frame]},online:true,confirmed:true})
          trackProvider(result)
        }finally{
          s.busy=false
          for(const el of fields)el.disabled=false
          reset()
        }
        if(!active())return
        if(result.provider!=='openai'||!result.text)throw Error('Разбор недоступен. Проверьте расходы перед повторным запросом или продолжите локально.')
        const message=plain(result.text.slice(0,3000),3000)
        dialog.close()
        ask(current(),q,{message,next:row.lesson.steps[step]?.check||row.lesson.criteria[0]},true)
      }catch(err){
        const msg=err instanceof TypeError?'Проверьте описание и данные. Если запрос уже отправлен, возможны расходы.':err.message
        if(active())error.textContent=msg
        else notice(msg)
      }
    })
  }
  return {open}
}
