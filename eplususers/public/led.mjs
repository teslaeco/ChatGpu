import { createLetters } from './led-model.mjs'

const seasons = ['Słońce', 'Burza', 'Huragan', 'Tsunami', 'Pustynia', 'Gwiazdy']
const symbols = [
  'ABCDEFGHIJKLMNOPQRSTUVWXYZĄĆĘŁŃÓŚŹŻ',
  'abcdefghijklmnopqrstuvwxyząćęłńóśźż',
  '0123456789',
  Array.from({length:94},(_,i)=>String.fromCharCode(i+33)).filter(k=>!/^[a-z0-9]$/i.test(k)).join(''),
  '€£§©®°±×÷…—„”→♥★'
]

export function ledStudio(root, asset) {
  const get = id => root.getElementById(id)
  const stage = get('display')
  const video = get('weather')
  const canvas = get('letters')
  const status = get('led-status')
  const label = get('selected-letter')
  const dial = get('scene')
  const field = get('inscription')
  const poster = get('poster')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let stopped = reduced.matches, visible = false, animation = null, model
  let index = -1, chosen = -1, fullscreen = false, lastTime = -1
  let scene = -1, init, fallback = false, restoreTimer
  const defaultWord = ['+','U','S','E','R','S2',...'0123456789']
  let word = defaultWord
  const glyphName = glyph => glyph === 'S2' ? 'S₂' : glyph
  const buttons = seasons.map((name, n) => {
    const b = document.createElement('button')
    b.type='button'
    b.textContent=name
    b.onclick=()=>jump(n)
    dial.append(b)
    return b
  })
  function pick() {
    const valid = word.map((_,i)=>i).filter(i=>word[i]!==' ' && !(word===defaultWord && i===0))
    // Alternate kinds when the user has both digits and letters on the screen.
    const digits = i=>/^[0-9]$/.test(word[i])
    const other = valid.filter(i => i !== chosen && word[i] !== word[chosen])
    const choices = other.length ? other : valid.filter(i=>i!==chosen)
    const pool = choices.filter(i => chosen<0 ? !digits(i) : digits(i)!==digits(chosen))
    const drawFrom = pool.length ? pool : choices.length ? choices : valid
    chosen = drawFrom[Math.floor(Math.random()*drawFrom.length)] ?? -1
    refresh()
  }
  function refresh(){
    label.textContent = glyphName(word[chosen]||'')
    label.dataset.index = String(chosen)
    stage.setAttribute('aria-label', 'Napis '+word.map(glyphName).join('')+' · '+seasons[scene]+' w znaku '+label.textContent)
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===scene)))
    get('led-caption').textContent = seasons[scene] || ''
    if (fallback) paintFallback()
  }
  function setScene(n) {
    if (n===scene) return
    scene=n
    pick()
  }
  function jump(n) {
    index=n
    setScene(n)
    if (video.readyState>0) video.currentTime=n*3+([.55,1.02,1.32,1.85,1.32,1.30][n])
    lastTime=-1
    draw()
  }
  function paintFallback(){
    const text = get('flat')
    text.replaceChildren()
    const subset = word===defaultWord ? [word.slice(0,1),word.slice(1,6),word.slice(6)] : [word]
    let k=0
    for(const group of subset){
      const row=document.createElement('div')
      row.style.fontSize=Math.min(24,130/group.length)+'cqw'
      for(const glyph of group){
        const span=document.createElement('span')
        span.textContent=glyph==='S2'?'S':glyph
        span.className='letter l-'+(/^[A-Z]$/.test(glyph)?glyph:'USER'[glyph.codePointAt(0)%4])+(glyph==='S2'?' last-s':'')
        span.classList.toggle('on-air',k++===chosen)
        row.append(span)
      }
      text.append(row)
    }
    text.hidden=false
    poster.hidden=true
    canvas.hidden=true
  }
  function degrade() {
    model?.dispose()
    model=null
    fallback=true
    status.textContent='Podgląd 2D. Do oglądania modeli potrzebna jest obsługa WebGL 2 i dostęp do pliku GLB.'
    paintFallback()
  }
  function resize() {
    const w = Math.ceil(Math.min(1920,Math.max(320,stage.clientWidth*devicePixelRatio))/16)*16
    if (canvas.width!==w) {
      canvas.width=w
      canvas.height=w*9/16
      lastTime=-1
    }
  }
  function draw(force=true) {
    if(!visible || document.hidden) return
    const time = video.currentTime
    if (!video.seeking && video.readyState>=2) setScene(Math.min(5,Math.floor(time/3)))
    if (!model || (!force && Math.abs(time-lastTime)<1/30)) return
    resize()
    lastTime=time
    try {
      model.draw({time,word,active:chosen,weather:video})
      canvas.hidden=false
      poster.hidden=true
    } catch {degrade()}
  }
  function loop(){
    animation=null
    if(!visible || stopped || document.hidden) return
    draw(false)
    animation=requestAnimationFrame(loop)
  }
  function play(){
    cancelAnimationFrame(animation)
    if (!visible || stopped || document.hidden) video.pause()
    else {
      video.play().catch(error=>{
        if (error.name!=='AbortError' && visible){
          stopped=true
          play()
        }
      })
      loop()
    }
    get('pause').textContent=stopped?'▶ Odtwórz':'Ⅱ Pauza'
    stage.classList.toggle('paused',stopped)
    draw()
  }
  function changeWord(line) {
    const content=Array.from(line.normalize('NFC')).filter(k=>symbols.some(s=>s.includes(k))||k===' ').slice(0,14)
    word=content.join('').trim() && content.join('')!=='+USERS' ? content : defaultWord
    if (word!==defaultWord && word.length>1 && word.at(-1)==='S' && word.slice(0,-1).includes('S')) word[word.length-1]='S2'
    chosen=-1
    pick()
    draw()
  }
  get('pause').onclick=()=>{stopped=!stopped; play()}
  get('shuffle').onclick=()=>{pick();draw()}
  get('original').onclick=()=>{field.value='';changeWord('')}
  field.oninput=()=>changeWord(field.value)
  get('cinema').onclick=async()=>{
    if (document.fullscreenElement) return document.exitFullscreen()
    try {await stage.requestFullscreen()}
    catch {
      fullscreen=!fullscreen
      get('led-studio').classList.toggle('large',fullscreen)
      get('cinema').textContent=fullscreen?'Wróć':'Pełny ekran'
      resize()
      draw()
    }
  }
  get('screen-pause').onclick=get('pause').onclick
  get('screen-exit').onclick=()=>document.exitFullscreen()
  video.addEventListener('loadedmetadata',()=>{
    if(index>=0)jump(index)
    else if(stopped)jump(0)
  })
  video.addEventListener('seeked',()=>draw())
  video.addEventListener('loadeddata',()=>draw())
  video.onerror=()=>{get('video-warning').hidden=false}
  video.muted=true
  const ro = new ResizeObserver(()=> { if(visible) draw() })
  ro.observe(stage)
  document.addEventListener('visibilitychange',play)
  reduced.addEventListener('change',e=>{if(e.matches){stopped=true;play()}})
  for(const group of symbols){
    const row=document.createElement('div')
    for(const key of group){
      const b=document.createElement('button')
      b.type='button'
      b.textContent=key
      b.onclick=()=>{field.value=key;changeWord(key)}
      row.append(b)
    }
    get('character-grid').append(row)
  }
  const alternate=document.createElement('button')
  alternate.type='button'
  alternate.textContent='S₂'
  alternate.onclick=()=>{field.value='S';word=['S2'];chosen=0;refresh();draw()}
  get('character-grid').firstChild.append(alternate)
  function load(){
    setScene(0)
    video.src = asset('weather.mp4')
    get('video-warning').hidden=true
    poster.src = asset('poster.webp')
    status.textContent='Wczytuję 129 modeli 3D…'
    for(const link of root.querySelectorAll('[data-model]')) link.href=asset(link.dataset.model)
    resize()
    return (async()=>{
      try {
        const res=await fetch(asset('alphabet.glb'))
        if(!res.ok) throw new Error('GLB')
        model=await createLetters(canvas, await res.arrayBuffer())
        status.textContent=''
        draw()
      } catch {degrade()}
    })()
  }
  return active=>{
    visible=active
    if (active) {
      clearTimeout(restoreTimer)
      init??=load()
    }else if(init){
      restoreTimer=setTimeout(()=>{
        if (!visible && model) {
          model.dispose()
          model=null
          init=null
          poster.hidden=false
          canvas.hidden=true
        }
      },60000)
    }
    if(init)play()
  }
}
