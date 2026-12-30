// Animated foreground shared by the browser and the offline film renderer.
// All positions are expressed in 1280 x 720 logical pixels.
import { makeClouds } from './clouds.mjs'
import { makeFire } from './fire.mjs'
import { makeWave } from './wash.mjs'

export function makeElements(sheet, effectsOnly=false) {
  const tau=Math.PI*2
  const sat=x=>Math.max(0,Math.min(1,x))
  const ease=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
  const rand=i=>{const v=Math.sin(i*711.17+47.93)*43111.612;return v-Math.floor(v)}
  function radial(c,x,y,r,stops){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    for(const [n,color] of stops)g.addColorStop(n,color)
    c.fillStyle=g
    c.fillRect(x-r,y-r,2*r,2*r)
  }
  function branch(c,x,y,X,Y,seed,energy,width){
    const length=Math.hypot(X-x,Y-y)
    const n=Math.max(7,Math.floor(length*.17))
    const px=(y-Y)/(length||1),py=(X-x)/(length||1)
    c.save()
    c.globalAlpha*=sat(energy)
    const ends=[]
    c.beginPath()
    c.moveTo(x,y)
    for(let k=1;k<=n;k++){
      const q=k/n
      const off=Math.sin(q*Math.PI)*Math.min(33,length*.085)*(Math.sin(seed+q*17)*.63+rand(seed+k*2)-.45)
      const u=x+(X-x)*q+px*off,v=y+(Y-y)*q+py*off
      c.lineTo(u,v)
      if(k<n && k%5===1 && width>1)ends.push([u,v,seed+k])
    }
    c.lineCap='round'
    c.lineJoin='round'
    for(const [factor,color] of [[17,'rgba(49,86,255,.11)'],[7,'rgba(92,155,255,.26)'],[2.7,'#7acaff'],[1,'#faffff']]){
      c.strokeStyle=color;c.lineWidth=factor*width;c.stroke()
    }
    for(const [u,v,r] of ends)branch(c,u,v,u+(rand(r)-.5)*110,v+15+rand(r+8)*49,r*2,.69,width*.29)
    c.restore()
  }
  // Draw the curved panels of a turning canopy in back-to-front order.
  function umbrella(c,t){
    const q=sat((t-6.68)/5.73)
    if(!q||q>=1)return
    c.save()
    const x=1460-1640*q+38*Math.sin(t*2.7)
    const y=502-369*Math.sin(Math.PI*q)+44*Math.sin(14*q-1)
    c.translate(x,y)
    c.rotate(.24+Math.sin(12*q)*.53+Math.sin(q*tau)*.22)
    const scale=.75+.36*Math.sin(Math.PI*q)
    c.scale(scale,scale)
    c.lineCap='round'
    c.beginPath()
    c.moveTo(0,-67);c.lineTo(0,81)
    c.lineWidth=5;c.strokeStyle='#172848';c.stroke()
    c.lineWidth=2.4;c.strokeStyle='#e6f5ff';c.stroke()
    c.beginPath();c.moveTo(0,74);c.lineTo(0,96)
    c.bezierCurveTo(0,118,-33,119,-32,97)
    c.strokeStyle='#612519';c.lineWidth=9;c.stroke()
    c.strokeStyle='#ffbe76';c.lineWidth=3.1;c.stroke()
    const tilt=.23+.13*Math.cos(t*3.7)
    const panels=[]
    for(let i=0;i<10;i++){
      const a=i*tau/10+t*1.32,b=a+tau/10
      panels.push([Math.sin((a+b)/2),a,b,i])
    }
    for(const [z,a,b,i] of panels.sort((a,b)=>a[0]-b[0])){
      const ax=99*Math.cos(a),ay=99*Math.sin(a)*tilt
      const bx=99*Math.cos(b),by=99*Math.sin(b)*tilt
      const m=(a+b)/2
      c.beginPath()
      c.moveTo(0,-58)
      c.bezierCurveTo(ax*.62,-57+ay*.35,ax*.92,ay-36,ax,ay)
      c.quadraticCurveTo(100*Math.cos(m),z*100*tilt-15,bx,by)
      c.bezierCurveTo(bx*.92,by-36,bx*.62,-57+by*.35,0,-58)
      const shade=c.createLinearGradient(-8,-55,19,25)
      const tones=i%2?['#fffdf3','#ffd978','#d3792c']:['#ff995f','#fa452f','#981335']
      shade.addColorStop(0,tones[0]);shade.addColorStop(.49,tones[1]);shade.addColorStop(1,tones[2])
      c.fillStyle=shade;c.fill()
      c.strokeStyle='#54284188';c.lineWidth=.95;c.stroke()
      c.fillStyle='rgba(27,16,52,'+sat(.05-z*.43)+')';c.fill()
      c.fillStyle='#fce0aa';c.beginPath();c.arc(ax,ay,1.7,0,tau);c.fill()
    }
    c.restore()
  }
  // A droplet has a dark refracting rim, a second, cool reflection and a lower caustic.
  const bead=sheet(120,132)
  {
    const c=bead.getContext('2d')
    c.save();c.translate(60,63)
    c.shadowColor='rgba(0,14,36,.9)';c.shadowBlur=8;c.shadowOffsetY=8
    c.beginPath();c.ellipse(0,0,48,51,-.12,0,tau)
    const g=c.createRadialGradient(7,20,8,0,0,55)
    for(const [p,v] of [[0,'#cdffff58'],[.41,'#7fceef40'],[.83,'#07304c72'],[.95,'#b5edffb0'],[1,'#ecfeffff']])g.addColorStop(p,v)
    c.fillStyle=g;c.fill()
    c.shadowColor='transparent'
    c.lineWidth=2.5;c.strokeStyle='#072946c9';c.stroke()
    c.beginPath();c.ellipse(0,0,42,45,-.1,.45,2.21)
    c.strokeStyle='#c3fbffef';c.lineWidth=5;c.stroke()
    c.beginPath();c.ellipse(-15,-26,16,6,-.54,0,tau)
    c.fillStyle='white';c.fill()
    c.beginPath();c.arc(8,-32,3.7,0,tau);c.fill()
    c.restore()
  }
  const wet=sheet(1920,1080)
  function condensation(c,t,boxes,mask){
    if(t<9.25||t>17.96||!mask)return
    const b=wet.getContext('2d')
    b.save()
    b.clearRect(0,0,wet.width,wet.height)
    b.scale(wet.width/1280,wet.height/720)
    for(let j=0;j<boxes.length;j++){
      const item=boxes[j],{x,y,w,h}=item
      const age=t-(9.36+1.47*(x+w*.5)/1280)
      if(age<=0||h<6)continue
      b.globalAlpha=ease(0,.42,age)*ease(17.95,15.2,t)
      const count=Math.min(176,Math.ceil(w*h/200))
      for(let i=0;i<count;i++){
        const seed=i+j*407
        const lane=Math.floor(i/8)
        const moving=i%8===0
        const laneSeed=lane*8+j*407
        const path=u=>2.4*Math.sin(u*17+lane)+1.6*Math.cos(u*28+lane)
        const center=x+w*(.055+.89*rand(laneSeed+645))
        const descent=Math.max(0,age-rand(laneSeed+166)*2.65)
        const offset=rand(laneSeed+72)*.37+descent*.018+Math.max(0,descent-.64)**1.68*.052
        const sy=moving?offset:rand(seed+555)
        if(sy>1.08)continue
        let r=moving?4.1+rand(seed+41)*3.8+Math.min(2.1,descent*.5):1.06+Math.pow(rand(seed+26),2.4)*3.23
        const px=moving?center+path(sy):x+w*rand(seed+645)
        const py=y+sy*h
        if(!moving && Math.abs(px-center-path(sy))<6 && sy<offset+.02 && sy>offset-.38)continue
        r*=Math.min(1,h/105)
        const elong=moving?1.05+.21*sat(descent):1
        if(moving&&descent>.32){
          b.beginPath();b.moveTo(px,py);b.quadraticCurveTo(center+path(sy-.09),py-9,center+path(sy-.19),py-17)
          b.strokeStyle='rgba(186,240,255,.35)';b.lineWidth=r*.68;b.stroke()
          b.strokeStyle='#c6f3ff8a';b.lineWidth=.8;b.stroke()
        }
        b.drawImage(bead,px-r*1.25,py-r*1.29*elong,r*2.5,r*2.75*elong)
      }
    }
    b.globalAlpha=1
    b.globalCompositeOperation='destination-in'
    b.drawImage(mask,0,0,1280,720)
    b.restore()
    c.drawImage(wet,0,0,1280,720)
  }
  function sunrise(c,t){
    if(t<11.88||t>15)return
    const k=ease(11.88,13.45,t)
    c.save()
    c.globalCompositeOperation='lighter'
    c.globalAlpha=k*ease(15,14.36,t)
    const phase=sat((t-11.85)/3.3)
    const x=(.21+.042*phase)*1280,y=(.334-.151*phase)*720
    c.translate(x,y)
    radial(c,0,0,231,[[0,'#ffca72d0'],[.46,'#ffbc5c25'],[1,'#ffb25100']])
    c.fillStyle='#fff1ae'
    c.beginPath();c.arc(0,0,30,0,tau);c.fill()
    for(let i=0;i<24;i++){
      c.rotate(tau/24)
      c.fillStyle='rgba(253,187,97,.11)'
      c.beginPath();c.moveTo(-3,30);c.lineTo(1,78+rand(i)*94);c.lineTo(3,30);c.closePath();c.fill()
    }
    c.restore()
  }
  if(effectsOnly)return {branch,umbrella,condensation}
  // The interactive weather video already contains the volumetric front.
  // Keep sprites only for the separate Node overlay on the legacy 8K export.
  const clouds=typeof window==='undefined' ? makeClouds() : null
  const fire=makeFire(), wave=makeWave()
  return (ctx,t,boxes,mask,logo=true)=>{
    ctx.save()
    ctx.setTransform(ctx.canvas.width/1280,0,0,ctx.canvas.height/720,0,0)
    ctx.clearRect(0,0,1280,720)
    const row=logo?boxes.slice(1,6):boxes
    if(!row.length){ctx.restore();return}
    const mid=Math.max(0,Math.ceil(row.length/2)-1),left=row[mid],right=row[mid+1]
    const x=right?(left.x+left.w+right.x)*.5:left.x+left.w*.5
    const y=Math.max(97,Math.min(300,left.y-80))
    if(clouds && t<=5.4)clouds(ctx,t/5.4,x,y,Math.exp(-(((t-3.36)*7)**2)))
    if(t>=3.23&&t<5.62){
      ctx.save()
      const energy=ease(3.23,3.36,t)*ease(5.62,4.13,t)
      ctx.globalAlpha=energy
      radial(ctx,x,y,163,[[0,'#f9ffffed'],[.19,'#b1edff8d'],[1,'#4284ff00']])
      const impact=left.y+Math.min(76,left.h*.47)
      const seed=Math.floor(t*10)*211
      branch(ctx,x,y,x,impact,seed,1,3.4)
      for(let i=0;i<boxes.length;i++){
        const a=boxes[i],u=a.x+a.w*.5
        const spread=ease(3.30,3.82,t-.39*Math.abs(u-x)/440)
        if(spread>0)branch(ctx,x,impact,u,a.y+Math.min(31,a.h*.24),seed+i*34+1,spread,a.h<81?1:2)
      }
      ctx.restore()
    }
    if(t>3.35&&t<11.7) {
      const front=1280*(-.2+1.5*sat((t-9)/2.16))
      const fires=boxes.map(a=>{
        const u=a.x+a.w*.5
        const heat=ease(3.43,4.11,t-.49*Math.abs(u-x)/440)*(1-ease(u-28,u+55,front))
        return {...a,heat}
      })
      if(logo) {
        const plus=fires[0]
        fires[0]={...plus,x:plus.x+plus.w*.43,w:plus.w*.14,h:plus.h*.44}
        fires.push({...plus,y:plus.y+plus.h*.44,h:plus.h*.13})
      }
      fire(ctx,t,fires)
    }
    if(t>=9&&t<=11.7)wave(ctx,(t-9)/2.7)
    condensation(ctx,t,boxes,mask)
    umbrella(ctx,t)
    sunrise(ctx,t)
    ctx.restore()
  }
}
