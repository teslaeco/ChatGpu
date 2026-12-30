const fs=require('node:fs')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const {sat,smooth,fog,mix,rand,tau,flare}=require('./trailer_motion.cjs')
const sheet=(w,h)=>createCanvas(w,h).getContext('2d')
function glow(c,x,y,r,light,opacity=1,squash=1){
 if(opacity<.005||r<1)return
 c.save()
 c.translate(x,y);c.scale(1,squash)
 c.globalCompositeOperation='lighter'
 c.globalAlpha*=sat(opacity)
 const g=c.createRadialGradient(0,0,0,0,0,r)
 g.addColorStop(0,light+'ff')
 g.addColorStop(.24,light+'86')
 g.addColorStop(.56,light+'2a')
 g.addColorStop(1,light+'00')
 c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r)
 c.restore()
}
function gradient(c,y,h,colors){
 const g=c.createLinearGradient(0,y,0,y+h)
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
 c.fillStyle=g;c.fillRect(0,y,1280,h)
}
async function makeStage(dir){
 const src=fs.openSync(dir+'/weather.rgb','r'),cache=new Map()
 const bytes=Buffer.alloc(1280*720*3)
 // A small ring of decoded plates. Interpolate at the shutter time, independent
 // of the sky plate's 16 fps and the cinematic output's 24 fps.
 function fetch(n){
   if(cache.has(n))return cache.get(n)
   let item
   if(cache.size<7){
     const c=sheet(1280,720)
     item={c,p:c.createImageData(1280,720)}
   }else{
     const k=cache.keys().next().value
     item=cache.get(k);cache.delete(k)
   }
   if(fs.readSync(src,bytes,0,bytes.length,n*bytes.length)!==bytes.length)throw Error('Incomplete weather plate: '+n)
   const data=item.p.data
   for(let i=0,j=0;i<bytes.length;i+=3,j+=4){
     data[j]=bytes[i];data[j+1]=bytes[i+1];data[j+2]=bytes[i+2];data[j+3]=255
   }
   item.c.putImageData(item.p,0,0)
   cache.set(n,item)
   return item
 }
 function plate(c,t,opacity=1,x=0,y=0,w=1280,h=720){
   if(opacity<.002)return
   const frame=t*16,a=frame|0,f=frame-a
   c.save()
   c.globalAlpha=opacity*(1-f)/(1-opacity*f)
   c.drawImage(fetch(a).c.canvas,x,y,w,h)
   if(f>.001){c.globalAlpha=opacity*f;c.drawImage(fetch(a+1).c.canvas,x,y,w,h)}
   c.restore()
 }
 const horizon=453
 const plateSky=await loadImage(__dirname+'/north-atlantic.png')
 const ocean=fs.readFileSync(dir+'/sea.raw'),water=sheet(1280,292),image=water.createImageData(1280,292)
 function sea(c,t,dark,bolt){
   // Re-evaluate glints and shade from a cyclic normal field, with a warmer
   // path under the low sun, where the crests pick up the last direct light.
   const p=image.data
   let j=Math.round(t*24)%144*1280*292,k=0
   for(let y=0;y<292;y++){
     const q=y/292
     for(let x=0;x<1280;x++){
       const a=ocean[j++]/255
       const s=a*a,crest=156*s*s+117*s*bolt
       const west=Math.max(0,1-Math.abs(x-69)/(145+q*131))*(1-dark)
       const warm=(s*164+crest)*west*west
       p[k++]=4+19*a+crest+warm+bolt*14
       p[k++]=14+56*a+crest+warm*.57+bolt*28
       p[k++]=20+64*a+crest+warm*.17+bolt*50
       p[k++]=Math.min(215,y*5)*(.6+q*.39)
     }
   }
   water.putImageData(image,0,0)
   c.drawImage(water.canvas,0,horizon,1280,720-horizon)
   gradient(c,630,90,['#02152000','#030e1d47'])
 }
 function coast(c,t){
   const dark=smooth(1.99,5.8,t)
   const bolt=flare(t,6.56,.093)+.36*flare(t,6.9,.14)+.18*flare(t,5.63,.24)
   // Far field, a digital matte at infinity. A slow change of lens and
   // heading reveals more of the rain shafts as the camera enters the mist.
   const dolly=smooth(0,6.4,t)
   const drift=smooth(5.6,18,t)
   const zoom=1.014+.045*dolly+.10*drift+.068*fog(t)
   const pan=4+34*dolly+142*drift
   c.drawImage(plateSky,-pan,horizon*(1-zoom),1280*zoom,720*zoom+.6)
   if(dark){
     c.save();c.globalAlpha=dark
     gradient(c,0,720,['#0306177a','#0414264d','#0920313d','#02142263'])
     c.restore()
   }
   if(bolt>.001){
     glow(c,741,162,498,'#6494ff',bolt,.78)
     glow(c,723,182,227,'#defbff',bolt*1.2,.63)
   }
   sea(c,t,dark,bolt)
   if(t<4){
     const k=smooth(4,1.32,t)
     glow(c,52,396,311,'#ff9440',.32*k,.61)
     glow(c,78,399,385,'#ffca63',.25*k,.03)
   }
   const roll=smooth(9.65,10.91,t)*smooth(12.83,11.48,t)
   if(roll>0){
     const rel=sat((t-9.3)/3.25)
     plate(c,9.09+2.62*rel,roll*.52,-461+559*rel,-30,1734,788)
   }
   if(t>17.68){
     const phase=smooth(17.68,19.33,t)
     glow(c,640,200,152+530*phase,'#36b8ff',phase*.91)
     glow(c,640,80,170+470*phase,'#17bfff',phase*.75,3.29)
   }
 }
 function cosmos(c,t){
   const k=smooth(18.03,19.22,t)
   if(k===0)return
   const p=sat((t-18)/6)
   plate(c,15.15+p*2.49,k,-152+127*p,-71+54*p,1578-252*p,888-142*p)
   c.save()
   c.globalAlpha=.52*k
   gradient(c,0,720,['#00000c','#080318','#051026','#070019'])
   c.restore()
   // Earth limb with a thin atmospheric rim, occluded by space debris.
   const rise=smooth(19.09,22.42,t)
   if(rise>0){
     const y=2710-81*rise
     const g=c.createRadialGradient(640,y,1812,640,y,2108)
     for(const [u,v] of [[0,'#000413'],[.396,'#040b28'],[.45,'#11467d'],[.47,'#4ac6fc'],[.475,'#adfaff'],[.482,'#338bedd0'],[.56,'#3c63fc44'],[1,'#150c5100']])g.addColorStop(u,v)
     c.save();c.globalAlpha=rise;c.fillStyle=g;c.fillRect(0,509,1280,211);c.restore()
     glow(c,808,681+81*(1-rise),244,'#3476ff',rise*.91,.25)
   }
   const push=smooth(19.44,20.94,t)
   const warp=flare(t,19.73,.43)
   c.save()
   c.globalCompositeOperation='lighter'
   for(let j=0;j<772;j++){
     const seed=rand(j+478),a=tau*rand(j+84)
     const dist=(rand(j+378)*900+push*seed*560+8*(t-18)*seed)%900
     const x=640+dist*Math.cos(a),y=346+dist*Math.sin(a)
     if(x<0||x>1280||y<0||y>720)continue
     const s=.52+seed**5*1.62
     c.globalAlpha=k*sat(.44+.21*Math.sin(t*2+j)+.49*seed)*smooth(0,58,dist)
     c.fillStyle=c.strokeStyle=['#afdfff','#ffd4ae','#c9baff','#d6f6ff'][j%4]
     if(warp>.015){
       const f=warp*(.12+.17*seed)
       c.lineWidth=s*.61
       c.beginPath();c.moveTo(x,y);c.lineTo(x+(640-x)*f,y+(346-y)*f);c.stroke()
     }else c.fillRect(x,y,s,s)
     if(j%35===0)glow(c,x,y,s*5,'#4fc7ff',.65)
   }
   c.restore()
   if(t>19.48&&t<20.52){
     const d=sat(t-19.48)
     c.save();c.globalCompositeOperation='lighter'
     for(let j=0;j<6;j++){
       const r=Math.max(0,d-j*.032)*1065
       c.globalAlpha=(1-d)**2*(1-.12*j)
       c.strokeStyle=j%2?'#5272ff':'#65eafa';c.lineWidth=1+2*j
       c.beginPath();c.ellipse(640,348,r,r*(.33+.109*j),-.26,0,tau);c.stroke()
     }
     c.restore()
   }
   const blast=flare(t,19.535,.175)
   glow(c,640,350,521,'#59b5ff',blast)
   glow(c,640,350,870,'#8abbff',blast,.071)
   glow(c,640,350,220,'#fff6ee',blast)
 }
 function streaks(c,t){
   if(t<17.67||t>19.6)return
   c.save();c.globalCompositeOperation='lighter'
   const amount=smooth(17.67,18.38,t)*smooth(19.6,19.12,t)
   for(let j=0;j<311;j++){
     const p=rand(j+33),q=(rand(j+812)+t*(.43+p*.83))%1
     const x=640+(rand(j+382)-.5)*(110+1290*q)
     const y=q*1200-322
     c.strokeStyle=['#a7eaff','#73b2fe','#86c9e8','#6c5fff'][j%4]
     c.globalAlpha=amount*p*p*.55*Math.sin(q*Math.PI)
     c.lineWidth=.38+p*1.8
     c.beginPath();c.moveTo(x,y);c.lineTo(x+(x-640)*.1*amount,y+amount*(132*p+34));c.stroke()
   }
   glow(c,640,189,210,'#3acbff',amount*.82,3.18)
   c.restore()
 }
 return (c,t)=>{
   if(t<19.23)coast(c,t)
   else{c.fillStyle='#010915';c.fillRect(0,0,1280,720)}
   cosmos(c,t)
   streaks(c,t)
 }
}
module.exports={makeStage,glow,gradient}
