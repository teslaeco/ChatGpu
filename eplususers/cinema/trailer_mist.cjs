// Composite the volume integral from mist.cpp. The view enters the cloud with
// the camera, crossing the letters, then looks back out at the lightning.
const {createCanvas}=require('@napi-rs/canvas')
const fs=require('node:fs')
const {smooth,flare,rand,fog,sat}=require('./trailer_motion.cjs')
function atmosphere(dir) {
 const src=fs.openSync(dir+'/mist.raw','r')
 const layer=createCanvas(640,360), ctx=layer.getContext('2d')
 const image=ctx.createImageData(640,360),p=image.data
 const channels=Buffer.alloc(640*360*2)
 return function mist(c,t){
   if(t>=18.97)return
   const index=Math.round(t*24)
   if(fs.readSync(src,channels,0,channels.length,index*channels.length)!==channels.length)throw Error('Missing volume at '+t)
   const inside=fog(t),storm=smooth(2,6,t)
   const flash=flare(t,6.59,.085)+.44*flare(t,6.89,.155)+.22*flare(t,5.68,.19)
   const warmth=1-storm
   const opening=1-smooth(.13,2,t)
   const balance=.67+.27*inside-.33*opening
   for(let k=0,i=0;k<p.length;k+=4,i+=2){
     const L=channels[i+1],alpha=channels[i]
     const haze=L*balance
     p[k]=haze+4+warmth*14+flash*83
     p[k+1]=haze+22+flash*104
     p[k+2]=haze+28+storm*11+flash*132
     p[k+3]=alpha
   }
   ctx.putImageData(image,0,0)
   c.save()
   c.globalAlpha=smooth(18.96,17.86,t)
   c.drawImage(layer,0,0,1280,720)
   c.restore()
 }
}
function rain(c,t){
 const intensity=smooth(5.49,7,t)*smooth(15.31,11.35,t)
 if(!intensity)return
 const lightning=flare(t,6.59,.13)
 c.save(); c.globalCompositeOperation='lighter'
 c.strokeStyle='#c5e8f2'
 for(let i=0;i<1280;i++){
   const k=rand(i+183),depth=k*k
   const wind=180+depth*310+59*Math.sin(t*1.4)
   const y=-46+810*((rand(i+84)+t*(.75+depth*1.43))%1)
   const x=(rand(i+44)*1350+t*wind)%1350-40
   const length=8+depth*28
   c.globalAlpha=intensity*(.026+.13*rand(i+666)+.16*lightning)
   c.lineWidth=.38+.76*depth
   c.beginPath();c.moveTo(x,y);c.lineTo(x+length*.29,y+length);c.stroke()
 }
 c.restore()
}
module.exports={atmosphere,rain}
