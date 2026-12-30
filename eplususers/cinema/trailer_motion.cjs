// Coordinates are optical centers in a 1280 × 720 gate. Times are in seconds.
const sat=x=>Math.max(0,Math.min(x,1))
const smooth=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
const mix=(a,b,u)=>a+(b-a)*u
const rand=k=>{const n=49714.314*Math.sin(7.3131*k+3.923);return n-Math.floor(n)}
const tau=2*Math.PI
const logo=['+','U','S','E','R','S2']
const title=[...logo,...'CHATGPU']
const swarm=[...'Ł★A7ą#H4@€TG%3Ć×ZP!?2&B1W€98♥CŻŁ+5RX']
const keys=Array.from(new Set([...title,...swarm]))
const home=[640,235,440,629,826,1034]
const wave=t=>(t-9.97)/3.1
const hit=x=>9.97+3.1*.8*((x+38)/1280+.20)/1.5
const fog=t=>smooth(3.03,4.44,t)*smooth(6.18,5.36,t)
const flare=(t,at,w)=>Math.exp(-(((t-at)/w)**2))

// The cone has the same centerline and radius function as trailer_vortex.mjs.
// The sunken letters join the same helical current as the smaller debris.
function orbit(t,key,i,birth,main){
 const dt=Math.max(0,t-birth),fu=rand(111+i),seed=rand(i+37)
 const climb=main?1-Math.exp(-dt*.53):sat(dt/(2.8+1.6*fu))
 const height=climb*(main?360+seed*193:530)
 const a=i*2.4+dt*(2.86+.44*fu)+.11*dt*dt
 const center=640+65*Math.sin(4*height/570+(t-13)*1.7)
 const radius=60+245*(height/570)**1.55+(main?69:20+seed*102)
 const depth=Math.cos(a)
 const boost=smooth(17.78,18.95,t)
 const r=radius*(1-.79*boost)
 const x=mix(center,640,boost)+Math.sin(a)*r
 const y=571-height+depth*r*.17-boost*(638+fu*198)
 const size=(main?114:31+56*fu)*(1+.29*depth)*(1-.32*boost)
 const fade=smooth(0,.33,dt)*(.18+.82*smooth(-.97,-.27,depth))*(main?1:smooth(1,.82,climb))
 return {key,x,y,z:r*depth,rx:.72*Math.sin(a*1.36)+dt*(main?1.6:2.2),
   ry:a+Math.sin(dt+i)*.46,rz:.95*Math.cos(a*.9)+dt*(main?.72:2.9),
   size,shine:.8+.38*depth+boost,fade}
}

function storm(t){
 const out=[]
 const dive=fog(t),settle=smooth(0,3.35,t)
 const zoom=.69+.31*settle+1.44*dive
 const focus=mix(640,732,dive)
 for(let i=0;i<logo.length;i++){
   const key=logo[i],u=home[i]
   const offset=t-hit(u)-(i===0?.13:0)
   const fall=sat(offset/(i===0?.74:.6))
   const tip=smooth(0,.83,fall)
   const land=smooth(.5,.89,fall)
   const float=smooth(.72,1,fall)
   const bob=6*Math.sin(4*t+i*1.42)
   const drift=1-Math.exp(-2.97*Math.max(0,offset))
   const heat=smooth(6.63,7.4,t-.43*Math.abs(u-729)/490)*(1-smooth(-.035,.29,offset))
   const reveal=smooth(.32+.062*i,1.81+.058*i,t)
   const y0=(i===0?205:471)+(1-reveal)*(i===0?54:72)
   const x0=640+(u-focus)*zoom-62*dive*(t-4.87)
   const base=mix(570,445,dive)
   const above=base+(y0-base)*zoom
   const lift=13.07+[.29,0,.84,.53,1.15,.15][i]
   const obj={key,x:x0+drift*(i===0?91:58+21*Math.sin(i))+float*bob*1.83,
     y:mix(above,563+21*Math.cos(i*3.4),i===0?fall**2:1-Math.cos(fall*1.57))+bob*float-24*Math.sin(Math.PI*fall),
     size:(i===0?276:190)*zoom*(1-land*(i===0?.47:.16)),
     rx:tip*(1.2+bob*.023)+.08*(1-settle),ry:(1-settle)*(.59-.15*i)+drift*(.17-.055*i),
     rz:-tip*(.29+.27*rand(i))-.05*dive,
     shine:.22+.6*dive+.58*heat+.39*float+.78*flare(t,6.58,.16),
     hot:heat,fade:reveal,z:mix(0,14*Math.cos(i*3.4),land)}
   if(t>lift){
     const vortex=orbit(t,key,i,lift,true)
     const k=smooth(0,1,t-lift)
     for(const field of ['x','y','z','size','rx','ry','rz','shine'])obj[field]=mix(obj[field],vortex[field],k)
     obj.y-=76*Math.sin(Math.PI*k)
     obj.ry-=Math.round(i*2.4/tau)*tau*k
     obj.rx+=tau*k*(1-k)*.58
     obj.fade=mix(1,vortex.fade,k)
   }
   out.push(obj)
 }
 for(let j=0;j<swarm.length;j++){
   const birth=12.92+rand(j+83)*4.13
   if(t<=birth)continue
   const dot=orbit(t,swarm[j],j+6,birth,false)
   if(dot.fade>.005)out.push(dot)
 }
 // Follow the column from below after its leading edge goes out of frame.
 // Each object recedes towards the same vanishing point as the shock ring.
 if(t>18.04){
   const more=[...title,...swarm.slice(0,16)]
   more.forEach((key,j)=>{
     const u=sat((t-18.04-rand(j)*.76)/.64)
     if(u<=0||u>=1)return
     const a=j*2.4+u*1.92,depth=(1-u)**2
     out.push({key,x:640+depth*856*Math.cos(a),y:348+depth*548*Math.sin(a),
       rx:j+u*3.32,ry:2.61*j+u*4.5,rz:a,
       z:depth*220,size:depth*(144+rand(j+44)*145)+8,shine:1.49,receding:true,
       fade:smooth(0,.28,u)*smooth(1,.82,u)})
   })
 }
 return out
}

// An orbit-to-orbit camera cut through the eye of the storm. Additional type
// scatters away from the lens as the two titles brake into their final slots.
function space(t){
 const objects=[]
 const burst=Math.max(0,t-19.51)
 for(let i=0;i<swarm.length;i++){
   const key=swarm[i],a=i*2.4+burst*.7
   const u=sat((burst-rand(i)*.18)/1.45)
   const r=90+u*u*(1500+rand(i+3)*1300)
   const sz=rand(i*2)*.55+.45
   objects.push({key,x:640+r*Math.sin(a)*1.4,y:349+r*Math.cos(a),
     z:-128,rx:a+3*u,ry:a*3+u*3,rz:t*.6+a,size:(7+u*u*214)*sz,
     fade:smooth(19.43,19.75,t)*smooth(.92,.54,u),shine:1.3})
 }
 const pull=1+.036*smooth(20,24,t)
 for(let i=0;i<title.length;i++){
   const x=i<6?home[i]:[296,409,528,649,765,876,984][i-6]
   const y=i===0?162:i<6?386:592
   const size=i===0?217:i<6?196:97
   const finish=i===0?20.34:i<6?20.38+.127*i:21.12+.102*(i-6)
   const dt=t-finish
   const u=sat(1+dt/.89),k=1-(1-u)**2.2
   const a=2.4*i+2.7*k
   const r=357*Math.sin(Math.PI*k)
   const impact=flare(dt,0,.086)
   const kick=Math.sin(Math.max(dt,0)*21)*Math.exp(-Math.max(0,dt)*9)
   const sc=(.05+.95*k+.095*impact+.087*kick)*pull
   objects.push({key:title[i],x:640+(x-640)*k*pull+r*Math.sin(a),
     y:352+(y-352)*k*pull+r*.66*Math.cos(a),size:size*sc,
     rx:(1-k)*(-3.51+rand(i)*8)+.078*kick,ry:(1-k)*6.9+kick*.17+.04*Math.sin(t*1.83+i),
     rz:(1-k)*(2.1-i*.37),z:150*k,
     fade:smooth(0,.34,u),shine:.92+.14*Math.cos(t*4+i)+1.28*impact,impact})
 }
 return objects
}
module.exports={sat,smooth,mix,rand,tau,logo,keys,fog,flare,hit,wave,storm,space}
