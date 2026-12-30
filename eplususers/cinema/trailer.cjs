// Render a film as raw RGBA, or inspect individual times as PNG stills.
// Usage: node trailer.cjs CACHE WIDTH [--stills t ... | FROM_FRAME TO_FRAME]
const fs=require('node:fs')
const path=require('node:path')
const {once}=require('node:events')
const {createCanvas}=require('@napi-rs/canvas')
global.OffscreenCanvas=createCanvas
const {readGlyphs,GlyphBuffer,color}=require('./trailer_mesh.cjs')
const {makeStage,glow,gradient}=require('./trailer_stage.cjs')
const {sat,smooth,rand,tau,keys,fog,flare,hit,wave,storm,space}=require('./trailer_motion.cjs')
const hex=rgb=>'#'+rgb.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')

function bloomSource(){
 const layer=createCanvas(320,180).getContext('2d')
 const blur=createCanvas(320,180).getContext('2d')
 return (c,img,objs,t)=>{
   const veil=fog(t),final=t>=19.43
   const gain=final?.48:veil>0?.36*veil:.18+.18*smooth(12.8,14.55,t)
   layer.clearRect(0,0,320,180)
   layer.drawImage(img,0,0,320,180)
   const sample=layer.getImageData(0,0,320,180),p=sample.data
   // Preserve each slot's coating hue even where the metal reaches pure white.
   const slots=objs.filter(o=>o.fade>.03).map(o=>[o.x*.25,o.y*.25,1/o.size,color(o.key)])
   if(!slots.length)return
   for(let i=0;i<p.length;i+=4){
     if(p[i+3]<3)continue
     let dist=Infinity,tint
     const x=i/4%320,y=Math.floor(i/1280)
     for(const [cx,cy,r,col] of slots){
       const d=((x-cx)**2+(y-cy)**2)*r*r
       if(d<dist){dist=d;tint=col}
     }
     const k=.66+Math.max(p[i],p[i+1],p[i+2])*.0018
     for(let h=0;h<3;h++)p[i+h]=Math.min(255,Math.max(0,tint[h]*1.36-94)*k)
   }
   layer.putImageData(sample,0,0)
   c.save()
   c.globalCompositeOperation='lighter'
   const layout=veil>.02?[[6.9,.78],[13.8,.77]]:final?[[2,.65],[8,.87],[16,.69]]:[[3.4,.84]]
   for(const [r,a] of layout){
     blur.clearRect(0,0,320,180)
     blur.filter='blur('+r+'px)'
     blur.drawImage(layer.canvas,0,0)
     blur.filter='none'
     c.globalAlpha=gain*a
     c.drawImage(blur.canvas,0,0,1280,720)
   }
   c.restore()
 }
}
function reflection(c,img,t){
 if(t>14.4)return
 c.save()
 const active=(1-fog(t))*smooth(14.4,12.97,t)
 const line=570
 c.globalCompositeOperation='lighter'
 c.translate(0,line)
 c.scale(1,-1)
 const r=img.width/1280
 for(let i=0;i<150;i+=2){
   const phase=t*5+i*.49
   const x=(2.5+i*.071)*(Math.sin(phase)+.47*Math.cos(phase*2.7))
   const y=Math.max(0,(line-i*1.67-5*Math.sin(phase*.78))*r)
   c.globalAlpha=active*(.27+.09*Math.cos(phase))*(1-i/170)
   c.drawImage(img,0,y,img.width,r*3.55,x,-i-2,1280,2.4)
 }
 c.restore()
}
// Intersect the falling meshes with their local, rippling water line.
// The trailing side dips under and rises again before the vortex takes over.
function submerge(buf,t,objs){
 const p=buf.image.data,{r,w,h}=buf
 for(let i=0;i<6;i++){
   const o=objs[i]
   const age=t-hit([640,235,440,629,826,1034][i])-(i===0?.81:.45)
   const depth=smooth(0,.21,age)*smooth(13.57+[.29,0,.84,.53,1.15,.15][i],13.07+[.29,0,.84,.53,1.15,.15][i],t)
   if(depth<=0)continue
   const line=581+22*Math.cos(i*3.4)+7*Math.sin(4*t+i*1.42)-27*flare(age,.26,.14)
   const left=Math.max(0,Math.floor((o.x-.44*o.size)*r))
   const right=Math.min(w,Math.ceil((o.x+.44*o.size)*r))
   for(let x=left;x<right;x++){
     const top=line+3.4*Math.sin(x*.072/r+t*6)+1.7*Math.sin(x*.19/r-t*8)
     for(let y=Math.floor((top-4)*r);y<h;y++){
       const k=4*(y*w+x)
       if(!p[k+3])continue
       const d=y/r-top
       const foam=depth*sat(1-Math.abs(d)*.27)
       const wet=depth*smooth(-2,12,d)
       p[k]=p[k]*(1-.68*wet)+104*foam
       p[k+1]+=138*foam+wet*44
       p[k+2]+=148*foam+wet*72
       p[k+3]*=1-.87*wet
     }
   }
 }
}
function spray(c,t,objs){
 c.save()
 for(let i=0;i<6;i++){
   const o=objs[i]
   const start=hit([640,235,440,629,826,1034][i])+(i===0?.82:.46)
   const dt=t-start
   if(dt<0||dt>1.5)continue
   const q=dt/1.5
   c.lineWidth=1.6
   const x=o.x,y=569+22*Math.cos(3.4*i)
   for(let j=0;j<4;j++){
     const r=65+dt*106+j*11
     c.globalAlpha=(1-q)*.38
     c.strokeStyle='#b0ffff'
     c.beginPath();c.ellipse(x,y,r,r*.19,.016*Math.sin(dt*5),0,tau);c.stroke()
   }
   c.globalAlpha=(1-q)*.93
   c.fillStyle='#c9faff'
   for(let j=0;j<168;j++){
     const age=dt-.23*rand(j)
     if(age<0)continue
     const dy=age*(age*588-477*rand(j+37))
     if(dy>0)continue
     const dx=(rand(j+74)-.42)*(135+age*260)
     const w=1+rand(j+201)**3*3
     c.fillRect(x+dx,y+dy,w,w*1.7)
   }
 }
 c.restore()
}
function ignition(c,t,boxes,fx,fire){
 if(t<6.42||t>12.48)return
 const strike=smooth(6.42,6.57,t)*smooth(7.82,6.94,t)
 if(strike>0){
   const k=Math.floor(t*11)*211
   c.save()
   c.globalAlpha=strike
   glow(c,730,166,220,'#709aff',strike)
   fx.branch(c,730,163,728,436,k,1,4.5)
   for(const [i,o] of boxes.entries()){
     const x=o.x+o.w*.5
     const a=smooth(6.56,6.93,t-.23*Math.abs(x-728)/480)
     if(a>0)fx.branch(c,728,436,x,o.y+(i===0?o.h*.51:37),k+i*17+1,a,i===0?3.2:2.2)
   }
   glow(c,728,436,143,'#50b7ff',strike)
   c.restore()
 }
 const [p,...rest]=boxes
 const lit=[{...p,x:p.x+p.w*.422,w:p.w*.156,h:p.h*.345},...rest,
    {...p,y:p.y+p.h*.43,h:p.h*.33,heat:p.heat*.87}]
 for(const o of lit)if(o.heat>0){
   glow(c,o.x+o.w/2,o.y+5,o.w*1.46,'#ff4d0e',o.heat*.44,.69)
   glow(c,o.x+o.w/2,572,o.w,'#ff3906',o.heat*.41,.31)
 }
 fire(c,t,lit)
}
async function main(){
 const [, ,dir,rawWidth='1920',action='0',...times]=process.argv
 const stills=action==='--stills'
 const width=Number(rawWidth),height=width*9/16,r=width/1280
 if(width%16||width<320)throw Error('Width must be a multiple of 16')
 const ticks=stills?times.map(Number):Array.from({length:Number(times[0]||576)-Number(action)},(_,i)=>(i+Number(action))/24)
 const mirror=createCanvas(640,360).getContext("2d")
 const stage=makeStage(dir),canvas=createCanvas(width,height),c=canvas.getContext('2d')
 c.scale(r,r)
 const meshes=await readGlyphs(path.join(__dirname,'../type3d/alphabet.glb'),keys)
 for(const key of keys)if(!meshes[key])throw Error('Unknown glyph '+key)
 const buf=new GlyphBuffer(width,height,meshes),bloom=bloomSource()
 const {makeElements}=await import('../public/elements.mjs')
 const {makeFire}=await import('../public/fire.mjs')
 const {makeWave}=await import('../public/wash.mjs')
 const {buildClouds}=await import('./trailer_clouds.mjs')
 const {buildVortex}=await import('./trailer_vortex.mjs')
 const clouds=ticks.some(t=>t<9.4)?buildClouds(createCanvas):()=>{}
 const vortex=buildVortex(createCanvas)
 const fx=makeElements(createCanvas,true),fire=makeFire({scale:1.72,feather:2.13,samples:152}),wash=makeWave()
 const vignette=c.createRadialGradient(640,340,290,640,340,772)
 vignette.addColorStop(0,'#01071800');vignette.addColorStop(.63,'#02031913');vignette.addColorStop(1,'#0105198b')
 const start=Date.now()
 for(let f=0;f<ticks.length;f++){
   const t=ticks[f],final=t>=19.43
   const objs=final?space(t):storm(t)
   const boxes=objs.slice(0,6).map(o=>{
     const m=meshes[o.key]
     return {x:o.x+m.min[0]*o.size,y:o.y-m.max[1]*o.size,
        w:(m.max[0]-m.min[0])*o.size,h:(m.max[1]-m.min[1])*o.size,heat:o.hot}
   })
   c.save()
   stage(c,t)
   clouds(c,t,'back')
   vortex(c,t,'back')
   buf.clear()
   for(const o of objs)buf.draw(o,t)
   if(t>11&&t<14.75)submerge(buf,t,objs)
   const ink=buf.finish()
   if(!final&&t<14.4){mirror.clearRect(0,0,640,360);mirror.drawImage(ink,0,0,640,360);reflection(c,mirror.canvas,t)}
   for(const o of objs){
     if(o.fade<.01)continue
     const tint=hex(color(o.key))
     if(final){
       const lock=o.impact||0
       glow(c,o.x,o.y,o.size*1.18,tint,o.fade*(.26+.47*lock),.87)
       if(lock>.005)glow(c,o.x,o.y,o.size*2.1,tint,lock,.041)
     }else if(t>12.4)glow(c,o.x,o.y,o.size,tint,.29*o.fade)
   }
   if(!final&&t>17.77&&t<19.41){
     c.save()
     c.globalCompositeOperation='lighter'
     for(const o of objs){
       const dx=o.x-640,dy=o.y-348
       const flight=o.receding
       const tail=flight?Math.min(1,156/Math.max(25,Math.hypot(dx,dy))):1
       const x=flight?o.x+tail*dx:o.x,y=flight?o.y+tail*dy:o.y+226
       const g=c.createLinearGradient(o.x,o.y,x,y)
       const tint=hex(color(o.key))
       g.addColorStop(0,tint);g.addColorStop(1,tint+'00')
       c.globalAlpha=.61*o.fade*smooth(17.77,18.12,t)
       c.lineWidth=o.size*.072
       c.beginPath();c.moveTo(o.x,o.y);c.lineTo(x,y);c.strokeStyle=g;c.stroke()
     }
     c.restore()
   }
   c.drawImage(ink,0,0,1280,720)
   clouds(c,t,'front')
   bloom(c,ink,objs,t)
   if(!final){
     ignition(c,t,boxes,fx,fire)
     if(t>9.97&&t<13.07){
       c.save();c.globalAlpha=.73;wash(c,wave(t));c.restore()
     }
     if(t>10.6&&t<14.8){
       fx.condensation(c,t-.93,boxes,ink)
       spray(c,t,objs)
     }
     vortex(c,t,'front')
     fx.umbrella(c,t-1.37)
   }
   c.fillStyle=vignette;c.fillRect(0,0,1280,720)
   c.restore()
   if(stills)fs.writeFileSync(path.join(dir,'shot-'+t+'.png'),canvas.toBuffer('image/png'))
   else if(!process.stdout.write(canvas.data()))await once(process.stdout,'drain')
   if(f%24===0||f===ticks.length-1)console.error((f+1)+'/'+ticks.length+' at '+t.toFixed(3)+'s in '+((Date.now()-start)/1000).toFixed(2)+'s')
 }
}
main().catch(error=>{console.error(error);process.exitCode=1})
