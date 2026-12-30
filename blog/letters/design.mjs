import {canvas,surface,loadGeometry,materialOf,foil,raster,resource,galleryGlyph} from './sculpt.mjs'

export const collection=[
  ['A','A','Malachit i złoto'],['C','Ć','Marmur Carrara'],['L','Ł','Czekolada ze złotem'],
  ['M','M','Witraż'],['O','O','Opal'],['R','R','Kuta miedź'],
  ['W','W','Kobaltowa porcelana'],['Z','Ż','Zorza polarna']
]
export async function featured(id){
  const mesh=(await loadGeometry('models/'+id+'.glb')).values().next().value
  return {mesh,source:await materialOf(mesh)}
}
export function sample({mesh,source},yaw,pitch,w,h) {
  const dx=mesh.max[0]-mesh.min[0],dy=mesh.max[1]-mesh.min[1]
  const size=Math.min(.72*h/w/dy,.72/dx,.92*h/w/Math.hypot(dx,dy,.18))
  return raster([{mesh,source,x:.5,y:h/w*.5+size*Math.cos(pitch)*(mesh.min[1]+mesh.max[1])/2,
    size,depth:1}],w,h,{yaw,pitch})
}
const tints=new WeakMap()
function tint(original,hex){
  if(hex==='#ffffff')return original
  const previous=tints.get(original)
  if(previous?.hex===hex)return previous.source
  const c=canvas(original.canvas.width)
  const ctx=c.getContext('2d')
  ctx.drawImage(original.canvas,0,0)
  ctx.globalCompositeOperation='color'
  ctx.fillStyle=hex
  ctx.globalAlpha=.72
  ctx.fillRect(0,0,c.width,c.height)
  const source=surface(c,original.metal,original.rough)
  tints.set(original,{hex,source})
  return source
}
let lastFinish,coating
async function surfaces(opts) {
  if(opts.finish.startsWith('#alfabet-')){
    const [,code,second]=opts.finish.split('-')
    const key=second?'S2':String.fromCodePoint(parseInt(code,16))
    return tint((await galleryGlyph(key)).source,opts.color)
  }
  if(opts.finish==='user')return tint(opts.texture,opts.color)
  if(opts.finish==='mixed')return null
  if(opts.finish.length===1)return tint((await featured(opts.finish)).source,opts.color)
  const code=opts.color+opts.finish
  if(lastFinish!==code){
    coating=foil(opts.color,opts.finish)
    lastFinish=code
  }
  return coating
}
const backgrounds=new Map()
async function drawScene(ctx,opts,ratio) {
  const {theme}=opts
  if(['dunes','garden','user'].includes(theme)){
    if(theme!=='user'&&!backgrounds.has(theme)){
      const img=await createImageBitmap(await resource('art/'+theme+'.png'))
      backgrounds.set(theme,img)
    }
    const image=theme==='user'?opts.image:backgrounds.get(theme)
    const scale=Math.max(1/image.width,ratio/image.height)
    ctx.drawImage(image,(1-image.width*scale)/2,(ratio-image.height*scale)/2,image.width*scale,image.height*scale)
    if(theme==='user'){
      ctx.fillStyle='#0b082a70'
      ctx.fillRect(0,0,1,ratio)
    }
  }else if(theme==='orbit'){
    const grad=ctx.createRadialGradient(.61,ratio*.76,.02,.5,ratio*.8,.84)
    grad.addColorStop(0,'#6456fd')
    grad.addColorStop(.5,'#211449')
    grad.addColorStop(1,'#09061d')
    ctx.fillStyle=grad
    ctx.fillRect(0,0,1,ratio)
    for(let j=0;j<140;j++){
      const f=j/140
      ctx.strokeStyle='hsla('+(177+f*137)+',100%,79%,.78)'
      ctx.lineWidth=.001
      ctx.beginPath()
      ctx.moveTo(0,ratio*(.73+f*.31))
      ctx.bezierCurveTo(.26,.55+f*ratio,.79,ratio*(1.46-f*1.12),1,ratio*(.55+.52*f))
      ctx.stroke()
    }
    for(let j=0;j<156;j++){
      ctx.fillStyle='#ffffff9b'
      ctx.fillRect(Math.sin(j*7173)**2,Math.sin(j*38.76)**2*ratio,.0014,.0015)
    }
  }else{
    ctx.fillStyle='#f6e9cc'
    ctx.fillRect(0,0,1,ratio)
    for(const [x,y,r,color] of [[.09,-.15,.34,'#eb9870'],[1,ratio,.36,'#a8a1e8'],[.18,ratio+.05,.23,'#fbc53f']]){
      ctx.fillStyle=color
      ctx.beginPath()
      ctx.arc(x,y,r,0,2*Math.PI)
      ctx.fill()
    }
    ctx.strokeStyle='#252036'
    ctx.lineWidth=.0011
    ctx.strokeRect(.035,.035,.93,ratio-.07)
  }
}
function linesOf(text,n){
  const lines=text.normalize('NFC').split('\n').map(s=>s.trim()).filter(Boolean)
  if(lines.length>n)throw Error('Maksymalna liczba wierszy w tym polu to '+n+'.')
  return lines
}
// Use actual glyph bounds to fit accents and descenders, centering every line.
function compose(rows,box,font,depth,spacing=.015) {
  if(!rows.length)return []
  const lines=rows.map(text=>{
    const glyphs=[]
    let width=0,top=-Infinity,bottom=Infinity
    const chars=Array.from(text)
    if(chars.at(-1)==='S' && chars.slice(0,-1).includes('S'))chars[chars.length-1]='S2'
    for(const key of chars){
      if(key===' '){width+=.54;continue}
      const mesh=font.get(key)
      if(!mesh)throw Error('Brakuje modelu znaku „'+key+'”. Zmień znak w tekście 3D.')
      const step=Math.max(mesh.advance,mesh.max[0]-mesh.min[0]+.08)+spacing
      glyphs.push({mesh,key,x:width+step/2})
      width+=step
      top=Math.max(top,mesh.max[1])
      bottom=Math.min(bottom,mesh.min[1])
    }
    return {glyphs,width,top,height:top-bottom}
  })
  const gap=.19+.073*depth
  const height=lines.reduce((h,l)=>h+l.height,0)+gap*(lines.length-1)
  const size=Math.min(box.h/(height+.09*depth),box.w/(Math.max(...lines.map(l=>l.width))+.05*depth))
  let y=box.y-.5*size*height
  const items=[]
  for(const line of lines){
    for(const g of line.glyphs)items.push({...g,x:.5+size*(g.x-line.width/2),y:y+size*line.top,size,depth})
    y+=size*(line.height+gap)
  }
  return items
}
function imprint(ctx,lines,box,letterSpacing,serif,ink){
  const em=Math.min(box.h/Math.max(1,lines.length*1.32),serif?.047:letterSpacing?.023:.031)
  ctx.save()
  ctx.scale(.001,.001)
  ctx.fillStyle=ink
  ctx.textBaseline='middle'
  ctx.textAlign='center'
  ctx.font=(serif?'italic ':'600 ')+(em*1000)+(serif?'px Georgia,serif':'px Arial,sans-serif')
  ctx.letterSpacing=letterSpacing+'px'
  lines.forEach((text,i)=>ctx.fillText(text,500+letterSpacing*.5,
    box.y*1000+(i-(lines.length-1)/2)*em*1380,box.w*1000))
  ctx.restore()
}
function flourish(ctx,y,ink){
  ctx.strokeStyle=ctx.fillStyle=ink
  ctx.lineWidth=.0011
  ctx.beginPath()
  ctx.moveTo(.382,y);ctx.lineTo(.47,y)
  ctx.moveTo(.53,y);ctx.lineTo(.618,y)
  ctx.stroke()
  ctx.beginPath()
  for(let i=0;i<8;i++){
    const r=i%2?.0043:.015
    ctx.lineTo(.5+Math.cos(i*Math.PI/4)*r,y+Math.sin(i*Math.PI/4)*r)
  }
  ctx.fill()
}
export async function design(opts,width) {
  const title=linesOf(opts.headline,3),over=linesOf(opts.kicker,1),under=linesOf(opts.copy,4)
  if(!title.length)throw Error('Wpisz napis 3D.')
  const ratio=opts.format==='cover'?1:1.25
  const base=canvas(width,width*ratio),ctx=base.getContext('2d')
  ctx.scale(width,width)
  const [font,paint]=await Promise.all([
    loadGeometry('fonts/'+opts.font+'.glb'),surfaces(opts),drawScene(ctx,opts,ratio)
  ])
  const {theme,depth}=opts
  const garden=theme==='garden',high=['dunes','orbit'].includes(theme)
  const ink=theme==='linen'?'#292346':'#ffedcb'
  const center=(high?.302:garden?.468:.45)*ratio
  const area={w:(garden?.715:.805)*opts.scale, y:center, h:(high?.212:.22)*ratio*opts.scale}
  const top={w:garden?.52:.69,y:center-ratio*(high?.187:.191),h:.031}
  const lower={w:garden?.615:.72,y:center+ratio*(high?.22:.228),h:ratio*(high?.133:.155)}
  const items=compose(title,area,font,depth)
  if(opts.relief){
    items.push(...compose(over,top,font,depth,.18),...compose(under,lower,font,depth))
  }else{
    imprint(ctx,over,top,5.4,false,ink)
    imprint(ctx,under,lower,0,ratio===1 && under.length===1,ink)
  }
  if(!high && under.length<4)flourish(ctx,center+.147*ratio,ink)
  if(garden)flourish(ctx,center-.244*ratio,ink)
  if(paint){
    for(const item of items)item.source=paint
  }else{
    const original=await loadGeometry('../../eplususers/type3d/alphabet.glb')
    await Promise.all(items.map(async item=>{
      const mesh=original.get(item.key)
      item.source=tint(await materialOf(mesh),opts.color)
      if(opts.font==='sans')item.mesh=mesh
    }))
  }
  return {base,items,ratio}
}
export function render(project,output){
  const {items,base}=project
  const w=base.width,h=base.height
  const ctx=output.getContext('2d')
  output.width=w
  output.height=h
  ctx.drawImage(base,0,0)
  const layer=raster(items,w,h)
  ctx.shadowColor='#070311ab'
  ctx.shadowOffsetX=.003*w
  ctx.shadowOffsetY=.007*w
  ctx.shadowBlur=.009*w
  ctx.drawImage(layer,0,0)
  layer.width=layer.height=1
}
