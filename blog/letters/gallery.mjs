import {galleryGlyph} from './sculpt.mjs'
import {collection,featured,sample} from './design.mjs'

// Indices correspond to the original GLB node order and the WebP contact sheet.
// Stable Unicode addresses also work for '+', '#', '/' and the alternate S.
const upper='ABCDEFGHIJKLMNOPQRSTUVWXYZĄĆĘŁŃÓŚŹŻ'
const punctuation=Array.from({length:94},(_,i)=>String.fromCharCode(i+33)).filter(k=>!/^[a-z0-9]$/i.test(k))
export const alphabetEntries=[...upper,...upper.toLowerCase(),...'0123456789',...punctuation,
  ...'€£§©®°±×÷…—„”→♥★','S2'].map((key,i)=>{
  const code=key.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')
  const suffix=key==='S2'?'-2':''
  const label=key==='S2'?'S₂':key==='S'?'S₁':key
  const kind=key==='S2'||i<35?'upper':i<70?'lower':i<80?'digits':'symbols'
  const name=key==='S2'?'S₂ · siatka':key==='S'?'S₁ · mozaika':label
  return {key,code,kind,label,name,link:'#alfabet-'+code+suffix,
    position:(i%12)*100/11+'% '+Math.floor(i/12)*10+'%'}
})
alphabetEntries.splice(19,0,alphabetEntries.pop())
const atelierEntries=collection.map(([id,key,name])=>({key,id,name,link:'#modele-'+id}))
const filters={
  all:()=>true,
  upper:e=>e.kind==='upper',
  lower:e=>e.kind==='lower',
  pl:e=>/^[ąćęłńóśźż]$/i.test(e.key),
  digits:e=>e.kind==='digits',
  symbols:e=>e.kind==='symbols'
}

export function initGallery(apply){
  const get=id=>document.getElementById(id)
  const model=get('model'),grid=get('alphabet-grid')
  const entries=[...alphabetEntries,...atelierEntries]
  let active,visible=alphabetEntries,glyph,revision=0
  let yaw=-.43,pitch=.15,frame,drag
  const buttons=new Map()
  function redraw(){
    if(!glyph||frame)return
    frame=requestAnimationFrame(()=>{
      frame=0
      if(!glyph)return
      const ctx=model.getContext('2d')
      const layer=sample(glyph,yaw,pitch,model.width,model.height)
      ctx.clearRect(0,0,model.width,model.height)
      ctx.drawImage(layer,0,0)
      layer.width=layer.height=1
      model.dataset.glyph=active.key
      model.setAttribute('aria-busy','false')
    })
  }
  function filterGrid(value){
    visible=alphabetEntries.filter(filters[value])
    for(const button of get('alphabet-filters').children)
      button.setAttribute('aria-pressed',String(button.value===value))
    for(const entry of alphabetEntries)buttons.get(entry).hidden=!filters[value](entry)
    grid.scrollTop=0
  }
  function reveal(button){
    const a=grid.getBoundingClientRect(),b=button.getBoundingClientRect()
    if(b.top<a.top+3 || b.bottom>a.bottom-3)grid.scrollTop+=b.top-a.top-(a.height-b.height)/2
  }
  async function inspect(entry){
    const ticket=++revision
    const {key,name,id}=entry
    const atlas=!id
    const switching=!active || !!active.id!==!!id
    if(active)buttons.get(active).setAttribute('aria-pressed','false')
    active=entry
    glyph=null
    get('atlas').hidden=!atlas
    get('atelier').hidden=atlas
    get('single').hidden=atlas
    get('alphabet-tab').setAttribute('aria-pressed',String(atlas))
    get('atelier-tab').setAttribute('aria-pressed',String(!atlas))
    get('use').disabled=true
    if(atlas){
      if(switching || !visible.includes(entry))filterGrid('all')
      reveal(buttons.get(entry))
    }else{
      visible=atelierEntries
      const file='models/'+id+'.glb'
      get('single').href=globalThis.embedded?.[file]||file
      get('single').download='Atelier-'+key+'.glb'
      get('single').textContent='Pobierz literę '+key+' · GLB ↓'
    }
    buttons.get(entry).setAttribute('aria-pressed','true')
    get('sample-name').textContent=atlas?name:key+' · '+name
    get('counter').textContent=(visible.indexOf(entry)+1)+' / '+visible.length
    get('code').textContent=atlas?'U+'+entry.code:'Atelier'
    model.setAttribute('aria-label','Model 3D · '+name)
    model.setAttribute('aria-busy','true')
    delete model.dataset.glyph
    model.getContext('2d').clearRect(0,0,model.width,model.height)
    get('rotate').textContent='Wczytuję model…'
    get('retry').hidden=true
    try{
      const mesh=atlas?await galleryGlyph(key):await featured(id)
      if(ticket!==revision)return
      glyph=mesh
      yaw=-.43
      pitch=.15
      redraw()
      get('rotate').textContent='Obróć palcem, myszą lub strzałkami'
      get('use').disabled=false
    }catch{
      if(ticket!==revision)return
      get('rotate').textContent='Nie udało się wczytać modelu.'
      get('retry').hidden=false
      model.setAttribute('aria-busy','false')
    }
  }
  function choose(entry){
    // Switching glyphs updates the shareable address without filling history.
    history.replaceState(null,'',entry.link)
    inspect(entry)
  }
  for(const entry of entries){
    const button=document.createElement('button')
    button.type='button'
    button.setAttribute('aria-pressed','false')
    if(entry.id){
      const icon=new Image()
      const file='art/'+entry.id+'.webp'
      icon.loading='lazy'
      icon.alt=entry.key+' · '+entry.name
      icon.src=globalThis.embedded?.[file]||file
      button.title=entry.name
      button.append(icon)
      get('samples').append(button)
    }else{
      button.dataset.key=entry.key
      button.setAttribute('aria-label','Obejrzyj znak '+entry.name)
      button.title=entry.name+' · U+'+entry.code
      const thumb=document.createElement('span')
      thumb.style.backgroundPosition=entry.position
      const label=document.createElement('small')
      label.textContent=entry.label
      button.append(thumb,label)
      grid.append(button)
    }
    button.onclick=()=>choose(entry)
    buttons.set(entry,button)
  }
  for(const b of get('alphabet-filters').children)b.onclick=()=>{
    filterGrid(b.value)
    choose(visible.includes(active)?active:visible[0])
  }
  function step(direction){
    const i=visible.indexOf(active)
    choose(visible[(i+direction+visible.length)%visible.length])
  }
  get('previous').onclick=()=>step(-1)
  get('next').onclick=()=>step(1)
  get('retry').onclick=()=>inspect(active)
  get('front').onclick=()=>{pitch=yaw=0;redraw()}
  model.onpointerdown=e=>{model.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]}
  model.onpointermove=e=>{
    if(!drag||!model.hasPointerCapture(e.pointerId))return
    yaw=drag[2]+(e.clientX-drag[0])*.012
    pitch=drag[3]+(e.clientY-drag[1])*.012
    redraw()
  }
  model.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
    e.preventDefault()
    yaw+=e.key==='ArrowRight'?.16:e.key==='ArrowLeft'?-.16:0
    pitch+=e.key==='ArrowDown'?.16:e.key==='ArrowUp'?-.16:0
    redraw()
  }
  get('use').onclick=()=>{if(glyph)apply(active)}
  get('alphabet-tab').onclick=()=>{if(active.id)choose(alphabetEntries[0])}
  get('atelier-tab').onclick=()=>{if(!active.id)choose(atelierEntries[0])}
  return hash=>{
    const entry=entries.find(e=>e.link===hash)
    const open=!!entry || hash==='#modele' || hash==='#alfabet'
    get('collection').hidden=!open
    get('editor').hidden=open
    if(open)inspect(entry || (hash==='#modele' && active ? active : alphabetEntries[0]))
    return open
  }
}
