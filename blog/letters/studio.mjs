import {design,render,collection,featured,sample} from './design.mjs'
import {canvas,texture,resource} from './sculpt.mjs'
import {makeGLB} from './export.mjs'

const $=id=>document.getElementById(id)
const assets='../../eplususers/type3d/'
const controls=['headline','kicker','copy','font','finish','color','depth','scale']
const examples={
  cover:{headline:'10 RZEK',kicker:'TERRAFORMING PLANET',copy:'Od iskry do rzek',theme:'dunes',font:'sans',finish:'foil',color:'#ffbd58',depth:120,scale:100,relief:false},
  invite:{headline:'Noc w\nogrodzie',kicker:'ZAPROSZENIE',copy:'21 czerwca 2027   /   19:00\nOgród Botaniczny, Kraków',theme:'garden',font:'serif',finish:'foil',color:'#ffda8c',depth:90,scale:100,relief:false}
}
const visited=new Set()
const states={cover:{...examples.cover},invite:{...examples.invite}}
let format='cover',theme,revision=0,timer,exporting=false,ready=false
let picture,pattern
const targets=['png','word','plaque','expand']
function read() {
  const values=Object.fromEntries(controls.map(id=>[id,$(id).value]))
  return {...values,depth:values.depth/100,scale:values.scale/100,
    image:picture,texture:pattern,theme,format,relief:$('relief').checked}
}
function buttons(){
  for(const id of targets)$(id).disabled=!ready||exporting
}
function message(s){$('notice').textContent=s}
function pressed(id,val) {
  for(const button of $(id).querySelectorAll('button'))button.setAttribute('aria-pressed',String(val===button.value))
}
function refresh(){
  ready=false
  buttons()
  const id=++revision
  clearTimeout(timer)
  const opts=read()
  $('depth-label').value=$('depth').value+'%'
  $('size-label').value=$('scale').value+'%'
  pressed('themes',theme)
  pressed('colors',opts.color)
  $('natural').hidden=['matte','foil'].includes(opts.finish)||opts.color==='#ffffff'
  const preview=$('preview')
  if(!exporting)message('Obliczam podgląd…')
  timer=setTimeout(async()=>{
    try {
      const project=await design(opts,1200)
      if(id!==revision)return
      render(project,preview)
      preview.classList.toggle('portrait',format==='invite')
      preview.setAttribute('aria-label',[opts.kicker,opts.headline,opts.copy].join(' · '))
      if(!exporting)message('')
      ready=true
      buttons()
    }catch(error){
      if(id===revision){
        preview.getContext('2d').clearRect(0,0,preview.width,preview.height)
        message(error.message)
      }
    }
  },65)
}
function display(){
  visited.add(format)
  const data=states[format]
  for(const id of controls)$(id).value=data[id]
  theme=data.theme
  $('relief').checked=data.relief
  pressed('format',format)
  $('copy-label').textContent=format==='invite'?'Data, miejsce i treść zaproszenia':'Podpis'
  $('dimensions').textContent=format==='invite'?'2160 × 2700':'2400 × 2400'
  refresh()
}
for(const b of $('format').children)b.onclick=()=>{
  if(format===b.value)return
  const state=states[format]
  for(const id of controls)state[id]=$(id).value
  state.theme=theme
  state.relief=$('relief').checked
  if(!visited.has(b.value)){
    for(const key of controls){
      if(String(state[key])!==String(examples[format][key]))states[b.value][key]=state[key]
    }
    if(state.finish!==examples[format].finish)states[b.value].color=state.color
    states[b.value].relief=state.relief
  }
  format=b.value
  display()
}
$('reset').onclick=()=>{states[format]={...examples[format]};display()}
for(const [key,,text] of collection)$('finish').add(new Option(text,key))
for(const id of [...controls,'relief'])$(id).oninput=refresh
for(const b of $('themes').children)b.onclick=()=>{
  if(b.value==='user')return $('background').click()
  theme=b.value
  refresh()
}
$('finish').oninput=()=>{
  if(!['matte','foil'].includes($('finish').value))$('color').value='#ffffff'
  refresh()
}
$('natural').onclick=()=>{$('color').value='#ffffff';refresh()}
for(const [color,name] of [['#ffbd58','Złoto'],['#ffda8c','Szampan'],['#fff9eb','Perła'],['#ff774f','Koral'],['#44eacb','Mięta'],['#ac95ff','Lawenda'],['#292350','Atrament']]){
  const b=document.createElement('button')
  b.style.backgroundColor=color
  b.value=color
  b.title=name
  b.setAttribute('aria-label',name)
  b.onclick=()=>{$('color').value=color;refresh()}
  $('colors').append(b)
}
$('own-texture').onclick=()=>$('texture').click()
for(const id of ['background','texture'])$(id).onchange=async()=>{
  const file=$(id).files[0]
  $(id).value=''
  if(!file)return
  try{
    if(file.size>12*1024**2||!['image/png','image/jpeg','image/webp'].includes(file.type))
      throw Error('Wybierz PNG, JPG lub WebP do 12 MB.')
    if(id==='background'){
      const image=await createImageBitmap(file)
      picture?.close()
      picture=image
      theme='user'
    }else{
      pattern=await texture(file)
      if(!$('finish').querySelector('option[value=user]'))$('finish').add(new Option('Własna tekstura','user'))
      $('finish').value='user'
      $('color').value='#ffffff'
    }
    refresh()
  }catch(e){message(e.name==='InvalidStateError'?'Nie można odczytać obrazu.':e.message)}
}
function save(blob,name){
  if(!blob)throw Error('Nie udało się zapisać pliku.')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download='Plususers-'+name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
for(const id of targets)$(id).onclick=async()=>{
  if(!ready||exporting)return
  const opts=read()
  const page=opts.format==='cover'?'Okladka':'Zaproszenie'
  exporting=true
  buttons()
  message('Przygotowuję plik…')
  try{
    const w=opts.format==='cover'?2400:2160
    const project=await design(opts,w)
    if(id==='png'||id==='expand'){
      const output=canvas(1)
      render(project,output)
      const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'))
      output.width=output.height=1
      if(id==='png')save(blob,page+'.png')
      else{
        $('large').src=URL.createObjectURL(blob)
        document.querySelector('dialog').showModal()
      }
    }else{
      const license=await (await resource(assets+'LICENSE-DejaVu.txt')).text()
      const model=await makeGLB(project.items,id==='plaque'?project.base:null,project.ratio,'+USERS · ChatGPU\n'+license)
      save(model,(id==='plaque'?page:'Napis')+'.glb')
    }
    message('')
  }catch(e){message(e.message)}
  finally{exporting=false;buttons()}
}
$('close').onclick=()=>document.querySelector('dialog').close()
document.querySelector('dialog').onclose=()=>URL.revokeObjectURL($('large').src)

const model=$('model')
let selected='A',glyph,yaw=-.43,pitch=.15,frame,drag
function redraw(){
  if(!glyph||frame)return
  frame=requestAnimationFrame(()=>{
    frame=0
    if(!glyph)return
    const ctx=model.getContext('2d')
    ctx.clearRect(0,0,model.width,model.height)
    ctx.drawImage(sample(glyph,yaw,pitch,model.width,model.height),0,0)
  })
}
async function showcase(id){
  const [code,key,name]=collection.find(([value])=>value===id)||collection[0]
  selected=code
  glyph=null
  pressed('samples',selected)
  $('sample-name').textContent=name
  model.setAttribute('aria-label',key+' · '+name)
  $('single').href=globalThis.embedded?.['models/'+code+'.glb']||'models/'+code+'.glb'
  $('single').download='Atelier-'+key+'.glb'
  $('single').textContent='Pobierz literę '+key+' · GLB ↓'
  try{
    const object=await featured(code)
    if(code!==selected)return
    glyph=object
    yaw=-.43
    pitch=.15
    redraw()
    $('rotate').textContent='Przeciągnij lub użyj strzałek, aby obrócić'
  }catch(e){$('rotate').textContent=e.message}
}
for(const [code,key,name] of collection){
  const b=document.createElement('button')
  b.value=code
  b.title=name
  const icon=new Image()
  icon.alt=key+' · '+name
  icon.src=globalThis.embedded?.['art/'+code+'.webp']||'art/'+code+'.webp'
  b.append(icon)
  b.onclick=()=>{location.hash='modele-'+code}
  $('samples').append(b)
}
$('front').onclick=()=>{pitch=yaw=0;redraw()}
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
$('use').onclick=()=>{
  $('finish').value=selected
  $('color').value='#ffffff'
  location.hash='projekt'
  refresh()
}
function route(){
  const match=location.hash.match(/^#modele(?:-([ACLMORWZ]))?$/)
  $('collection').hidden=!match
  $('editor').hidden=!!match
  $(match?'editor-tab':'models-tab').removeAttribute('aria-current')
  $(match?'models-tab':'editor-tab').setAttribute('aria-current','page')
  if(match)showcase(match[1]||selected)
  if(location.hash==='#okladka')$('format').querySelector('[value=cover]').click()
  if(location.hash==='#zaproszenie')$('format').querySelector('[value=invite]').click()
  window.scrollTo(0,0)
}
const hash=new URLSearchParams(location.hash.slice(1))
if(hash.has('napis')){
  states.cover.headline=hash.get('napis').slice(0,72)
  states.cover.finish='mixed'
  states.cover.color='#ffffff'
}
if(hash.has('zaproszenie'))format='invite'
display()
window.addEventListener('hashchange',route)
route()
