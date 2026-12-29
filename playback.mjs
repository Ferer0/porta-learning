import { btn, e, tool, describeIssue } from './views.mjs'
import { defineTerms } from './explain.mjs'
import { icon as i } from './icons.mjs'

// Аудио живёт только в этой вкладке. Для местной озвучки ответ разбит на фразы.
export function phrases(text){
  return text.replace(/^\d+\.\s+/gm,'').split(/\n+|(?<=[?!])\s+|(?<=[а-яёa-z0-9»)]\.)\s+(?=[А-ЯЁA-Z])/u)
    .map(t=>t.trim()).filter(Boolean)
}
export function audioTool(n){
  return btn('audio-show','Голос','AudioLines','studio-tool',n,`aria-expanded="false" aria-controls="audio-slot-${n}" title="Прослушать ответ по фразам"`)
}
export function installPlayback({s,notice,modal,post,stopVoice}){
  const files=new Map()
  let active,last
  function cancel(){
    if(!active?.utterance)return
    active.utterance=null
    window.speechSynthesis?.cancel()
  }
  function stop(){
    cancel()
    if(active){
      active.player?.pause()
      active.box.replaceChildren()
      active.button?.setAttribute('aria-expanded','false')
      active=null
    }
  }
  function clear(){
    stop()
    last=null
    for(const url of files.values())URL.revokeObjectURL(url)
    files.clear()
  }
  function sync(){
    if(active&&(!active.box.isConnected||s.thread.messages[active.n]!==active.message))stop()
  }
  function update(run){
    const block=run.box.querySelector('.audio-reader')
    if(!block)return
    block.querySelector('output').textContent=run.parts[run.part]
    block.querySelector('.audio-count').textContent='Фраза '+(run.part+1)+' из '+run.parts.length
    block.querySelector('progress').value=run.part+1
    block.querySelector('[data-act=audio-prev]').disabled=!run.part
    block.querySelector('[data-act=audio-next]').disabled=run.part===run.parts.length-1
    const playing=!!run.utterance
    block.querySelector('[data-act=audio-play]').innerHTML=i(playing?'Square':'Play',15)+(playing?'Остановить':'Слушать')
  }
  function play(run){
    cancel()
    stopVoice()
    const engine=window.speechSynthesis
    const voice=engine?.getVoices().find(v=>v.localService&&/^ru(?:[-_]|$)/i.test(v.lang))
    if(!voice||!window.SpeechSynthesisUtterance)return notice('На устройстве нет доступного русского голоса. Фразы можно листать вручную.')
    const u=new SpeechSynthesisUtterance(run.parts[run.part])
    u.voice=voice
    u.lang=voice.lang
    u.rate=run.rate
    run.utterance=u
    u.onend=()=>{
      if(run!==active||u!==run.utterance)return
      run.utterance=null
      if(run.part+1<run.parts.length){run.part++;play(run)}
      else update(run)
    }
    u.onerror=()=>{
      if(run!==active||u!==run.utterance)return
      run.utterance=null
      update(run)
      notice('Голос недоступен. Продолжите чтение на экране.')
    }
    update(run)
    engine.speak(u)
  }
  function show(n,message){
    stopVoice()
    stop()
    const box=document.getElementById('audio-slot-'+n)
    if(!box)return
    const button=document.querySelector(`[data-act="audio-show"][data-value="${n}"]`)
    const run=active={box,n,message,part:0,parts:phrases(message.definition?message.text:defineTerms(message.text)),rate:1,button}
    button?.setAttribute('aria-expanded','true')
    const file=files.get(message)
    const cloud=!s.thread.branch&&s.status.online&&s.status.sound&&message.ticket&&message.provider==='openai'
    box.innerHTML=`<section class="audio-reader">
      <div class="between"><b>${file?'Голосовое сообщение · ИИ':'По фразам · На устройстве'}</b>${tool('audio-close','Закрыть озвучку','X',n)}</div>
      ${file?`<audio controls preload="metadata" src="${e(file)}"></audio><a href="${e(file)}" download="Ответ-наставника.mp3">Скачать MP3</a>`:`
      <div class="playbar">${btn('audio-play','Слушать','Play','primary',n)}<progress aria-label="Положение в тексте" max="${run.parts.length}" value="1"></progress>${btn('audio-rate','1×','','studio-tool',n)}</div>
      <output></output><div class="between">${tool('audio-prev','Предыдущая фраза','ChevronLeft',n)}<span class="audio-count"></span>${tool('audio-next','Следующая фраза','ChevronRight',n)}</div>
      ${cloud?btn('audio-cloud','Создать MP3 · платно','Download','plain',n):'<small>Нужен русский голос устройства. Файл не создаётся.</small>'}`}
    </section>`
    if(file)run.player=box.querySelector('audio')
    else update(run)
    box.scrollIntoView({block:'nearest'})
  }
  async function action(act,value){
    const n=Number(value)
    const message=s.thread.messages[n]
    if(!Number.isSafeInteger(n)||message?.role!=='assistant'||!message.text||s.page!=='chat')return
    const run=active
    if(act==='audio-show')return run?.message===message?stop():show(n,message)
    if(act==='audio-confirm'){
      if(!s.status.online||last!==message||!message.ticket||s.thread.branch||message.provider!=='openai')return
      last=null
      const {dept,role,mode}=s.thread
      const payload={dept,role,mode,text:message.text,ticket:message.ticket,confirmed:true,online:true}
      delete message.ticket
      document.querySelector('#dialog').close()
      notice('Готовлю голосовое сообщение…')
      const data=await post('speak',payload)
      if(!data.audio)return notice(describeIssue(data.issue))
      if(!data.audio.startsWith('data:audio/mpeg;base64,')||s.thread.messages[n]!==message||s.page!=='chat')return
      const bytes=Uint8Array.from(atob(data.audio.split(',')[1]),ch=>ch.charCodeAt(0))
      if(files.size>=3){
        const [old,url]=files.entries().next().value
        URL.revokeObjectURL(url)
        files.delete(old)
      }
      files.set(message,URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'})))
      return show(n,message)
    }
    if(!run||run.message!==message)return
    if(act==='audio-close')return stop()
    if(act==='audio-cloud'){
      if(!s.status.online||!message.ticket||message.provider!=='openai'||s.thread.branch)return
      last=message
      stop()
      return modal('Голосовое сообщение',`<p>Для создания MP3 текст этого ответа ещё раз уйдёт в OpenAI. Голос синтезирует ИИ. Это отдельный платный запрос. Файл можно скачать до смены чата.</p>
        <p>Если хотите послушать бесплатно, выберите «Голос» и «Слушать» на устройстве.</p><div class="row">${btn('audio-confirm','Создать MP3','AudioLines','primary',n)}${btn('close','Отмена')}</div>`)
    }
    if(act==='audio-play'){
      if(run.player)return run.player.play().catch(()=>notice('Выберите воспроизведение в голосовом сообщении.'))
      if(run.utterance){cancel();update(run)}
      else play(run)
      return
    }
    if(act==='audio-rate'){
      run.rate=run.rate===1?1.25:run.rate===1.25?0.8:1
      run.box.querySelector('[data-act=audio-rate]').textContent=String(run.rate).replace('.',',')+'×'
    }
    if(act==='audio-prev'&&run.part>0)run.part--
    if(act==='audio-next'&&run.part+1<run.parts.length)run.part++
    if(run.utterance)play(run)
    else update(run)
  }
  window.addEventListener('pagehide',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  return {action,stop,clear,sync}
}
