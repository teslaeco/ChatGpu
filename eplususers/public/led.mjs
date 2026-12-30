import { makeElements } from './elements.mjs'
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
  const trailer = get('trailer')
  const trailerPanel = get('trailer-panel')
  const openTrailer = get('open-trailer')
  const canvas = get('letters')
  const overlay = get('elements')
  const effects = overlay.getContext('2d')
  let show = true, animate
  let feature=location.hash==='#planeta'
  let filmLink=feature || location.hash==='#film'
  const openPlanet=get('open-planet')
  function sheet(w,h){
    const layer=document.createElement('canvas')
    layer.width=w
    layer.height=h
    return layer
  }
  const status = get('led-status')
  const label = get('selected-letter')
  const dial = get('scene')
  const field = get('inscription')
  const poster = get('poster')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let stopped = reduced.matches, visible = false, animation = null, model
  let pendingTime = null, index = -1, chosen = -1, fullscreen = false, lastTime = -1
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
    pendingTime=null
    setScene(n)
    if (video.readyState>0) video.currentTime=n*3+([1.54,.52,1.82,1.06,1.32,1.30][n])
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
    effects?.clearRect(0,0,overlay.width,overlay.height)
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
      overlay.width=Math.min(w,1280)
      overlay.height=overlay.width*9/16
      canvas.width=w
      canvas.height=w*9/16
      lastTime=-1
    }
  }
  const stageVisible = () => visible && trailerPanel.hidden && !document.hidden
  const trailerVisible = () => visible && !trailerPanel.hidden && !document.hidden
  function draw(force=true) {
    if(!stageVisible()) return
    const time = video.currentTime
    if (!video.seeking && video.readyState>=2) setScene(Math.min(5,Math.floor(time/3)))
    if (!model || (!force && Math.abs(time-lastTime)<1/30)) return
    resize()
    lastTime=time
    try {
      const boxes=model.draw({time,word,active:chosen,weather:video})
      if (show && boxes && effects) {
        animate??=makeElements(sheet)
        animate(effects,time,boxes,canvas,word===defaultWord)
      }
      canvas.hidden=false
      poster.hidden=true
    } catch {degrade()}
  }
  function loop(){
    animation=null
    if(!stageVisible() || stopped) return
    draw(false)
    animation=requestAnimationFrame(loop)
  }
  function play(){
    cancelAnimationFrame(animation)
    if (!trailerVisible() && !trailer.paused) trailer.pause()
    if (!stageVisible() || stopped || (!model && !fallback)) video.pause()
    else {
      video.play().catch(error=>{
        if (error.name!=='AbortError' && stageVisible()){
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
  // Only a direct click starts audio, including when the tab becomes visible again.
  const chapters=get('chapters')
  const shortCues=[['Rysunek',0],['Mgła',3],['Piorun',6],['Fala',10],['Wir',13],['Kosmos',18]]
  const longCues=[['Burza',0],['Wir',13],['Praliny',24],['Festiwal',35],['10 rzek',46],['Ziemia',60]]
  let cues=shortCues
  const jumps=cues.map(([title,at],i)=>{
    const b=document.createElement('button')
    b.type='button'
    const time='0:'+String(at).padStart(2,'0')
    b.setAttribute('aria-label',title+' · '+time)
    const still=document.createElement('span')
    still.style.backgroundPosition=i*20+'% 0'
    const label=document.createElement('small')
    label.textContent=time
    still.append(label)
    b.append(still,title)
    b.onclick=()=>showTrailer(true,cues[i][1])
    chapters.append(b)
    return b
  })
  let currentScene=-1
  trailer.ontimeupdate=()=>{
    const scene=cues.findLastIndex(([,start])=>trailer.currentTime>=start)
    if(scene!==currentScene){
      currentScene=scene
      jumps.forEach((jump,n)=>jump.setAttribute('aria-current',String(n===scene)))
    }
  }
  function showTrailer(start=true,at=0){
    if(!visible || document.hidden) return
    trailerPanel.hidden=false
    openTrailer.setAttribute('aria-expanded',String(!feature))
    openPlanet.setAttribute('aria-expanded',String(feature))
    play()
    get('trailer-error').hidden=true
    const file=feature?'Plususers-Planeta.mp4':'Plususers-Trailer.mp4'
    if(trailer.dataset.file!==file || trailer.error){
      const title=feature?'Od iskry do rzek':'Litery i żywioły'
      get('film-title').textContent=title
      get('film-length').textContent=(feature?'1:06':'0:24')+' · Full HD'
      trailer.setAttribute('aria-label',title+' · polski lektor i napisy')
      get('concept-note').hidden=!feature
      get('other-film').textContent=feature?'Zobacz krótką wersję · 24 s':'Zobacz cały film · 1:06'
      cues=feature?longCues:shortCues
      currentScene=-1
      jumps.forEach((jump,i)=>{
        const [title,at]=cues[i]
        const time=Math.floor(at/60)+':'+String(at%60).padStart(2,'0')
        jump.setAttribute('aria-label',title+' · '+time)
        jump.setAttribute('aria-current',String(i===0))
        jump.querySelector('small').textContent=time
        jump.lastChild.nodeValue=title
      })
      trailer.pause()
      trailer.dataset.file=file
      trailer.poster=asset(feature?'planet-poster.webp':'poster.webp')
      const strip=asset(feature?'planet-scenes.webp':'scenes.webp')
      chapters.style.setProperty('--strip','url("'+strip+'")')
      const cc=polishTrack()?.mode==='showing'
      const track=document.createElement('track')
      track.kind='captions'
      track.srclang='pl'
      track.label='Polski'
      track.src=asset(feature?'planeta-pl.vtt':'trailer-pl.vtt')
      trailer.replaceChildren(track)
      if(cc)track.track.mode='showing'
      trailer.src=asset(file)
      get('trailer-download').href=trailer.src
      get('trailer-download').download=file
      get('trailer-download').textContent=feature?'Pobierz film MP4':'Pobierz zwiastun MP4'
    }
    if(start) trailer.currentTime=at
    get('trailer-replay').textContent=start?'↻ Od początku':'▷ Odtwórz'
    if(start) trailer.play().catch(error=>{
      if(error.name!=='AbortError' && !trailerPanel.hidden) get('trailer-error').hidden=false
    })
    root.querySelector('dialog').scrollTop=0
    if(start) trailer.focus({preventScroll:true})
  }
  function hideTrailer(){
    trailer.pause()
    trailerPanel.hidden=true
    openTrailer.setAttribute('aria-expanded','false')
    openPlanet.setAttribute('aria-expanded','false')
  }
  const captionButton=get('trailer-captions')
  const polishTrack=()=>Array.from(trailer.textTracks).find(t=>t.kind==='captions' && t.language==='pl')
  trailer.textTracks.onchange=()=>{
    captionButton.setAttribute('aria-pressed',String(polishTrack()?.mode==='showing'))
  }
  captionButton.onclick=()=>{
    const track=polishTrack()
    if(!track) return
    const enable=track.mode!=='showing'
    for(const t of trailer.textTracks) t.mode='disabled'
    track.mode=enable?'showing':'disabled'
  }
  trailer.onplay=()=>{
    get('trailer-replay').textContent='↻ Od początku'
    if(!trailerVisible()) trailer.pause()
    else get('trailer-error').hidden=true
  }
  openTrailer.onclick=()=>{feature=false;showTrailer()}
  openPlanet.onclick=()=>{feature=true;showTrailer()}
  get('other-film').onclick=()=>{feature=!feature;showTrailer()}
  get('trailer-replay').onclick=()=>showTrailer()
  get('trailer-back').onclick=()=>{
    hideTrailer()
    init??=load()
    play()
    if(feature)openPlanet.focus();else openTrailer.focus()
  }
  function changeWord(line) {
    const content=Array.from(line.normalize('NFC')).filter(k=>symbols.some(s=>s.includes(k))||k===' ').slice(0,14)
    get('make-cover').hash='napis='+encodeURIComponent(content.join('').trim() || '+USERS')
    word=content.join('').trim() && content.join('')!=='+USERS' ? content : defaultWord
    if (word!==defaultWord && word.length>1 && word.at(-1)==='S' && word.slice(0,-1).includes('S')) word[word.length-1]='S2'
    chosen=-1
    pick()
    draw()
  }
  get('pause').onclick=()=>{stopped=!stopped; play()}
  get('effects').onclick=()=>{
    show=!show
    overlay.hidden=!show
    get('effects').setAttribute('aria-pressed',String(show))
    get('effects').textContent=show?'Efekty włączone':'Efekty wyłączone'
    draw()
  }
  get('drops').onclick=()=>{
    if(!show)get('effects').click()
    stopped=true
    play()
    index=3
    setScene(index)
    if(video.readyState>0) video.currentTime=10.95
    else pendingTime=10.95
    lastTime=-1
    stage.scrollIntoView({block:'nearest'})
  }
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
    if(pendingTime!==null){video.currentTime=pendingTime;pendingTime=null}
    else if(index>=0)jump(index)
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
  alternate.onclick=()=>{field.value='S';get('make-cover').hash='napis=S';word=['S2'];chosen=0;refresh();draw()}
  get('character-grid').firstChild.append(alternate)
  function load(){
    setScene(0)
    video.preload='auto'
    video.src = asset('weather.mp4')
    get('video-warning').hidden=true
    poster.src = asset('poster.webp')
    status.textContent='Wczytuję 129 modeli 3D…'
    for(const link of root.querySelectorAll('[data-model]')) {
      link.href=asset(link.dataset.model)
      link.download=link.dataset.model
    }
    resize()
    return (async()=>{
      try {
        const res=await fetch(asset('alphabet.glb'))
        if(!res.ok) throw new Error('GLB')
        model=await createLetters(canvas, await res.arrayBuffer())
        status.textContent=''
      } catch {degrade()}
      play()
    })()
  }
  return active=>{
    visible=active
    if (!visible && !trailerPanel.hidden) hideTrailer()
    if (active) {
      clearTimeout(restoreTimer)
      if(filmLink && !document.hidden){
        filmLink=false
        showTrailer(false)
        return
      }
      if(trailerPanel.hidden) init??=load()
    }else if(init){
      restoreTimer=setTimeout(()=>{
        if (!visible && model) {
          model.dispose()
          model=null
          init=null
          poster.hidden=false
          canvas.hidden=true
          effects?.clearRect(0,0,overlay.width,overlay.height)
        }
      },60000)
    }
    if(init)play()
  }
}
