// The second act. Models are projections of the same 129-glyph GLB as the editor.
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const {readGlyphs,GlyphBuffer,color}=require('./trailer_mesh.cjs')
const {sat,smooth,rand,tau,mix,logo,flare}=require('./trailer_motion.cjs')
const {glow}=require('./trailer_stage.cjs')
const {once}=require('node:events')
const fs=require('node:fs')
const {sin,cos,PI}=Math
const names=['TOMORROWLAND','SUNBURN']
const beat=60/128
const hue=['#1dedf5','#f868ce','#fab15d','#92acff','#fff7c5']
const gold=['#ffe2a8','#eb932d','#d85d17','#ffe99b','#ffce83']
const candy=t=>smooth(.28,3.49,t)*1084+95
function line(c,x,y,u,v,width,tint) {
 c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.lineWidth=width; c.strokeStyle=tint; c.stroke()
}
function lights(c,t){
 const x=candy(t),y=345-42*cos(t*PI)
 const a=smooth(.27,.61,t)*smooth(3.97,3.22,t)
 if(!a)return
 // A silk ribbon runs off an overhead copper ladle onto the letter mould.
 c.save()
 c.globalAlpha=a
 const top=x-130-34*cos(t*3)
 const l=c.createLinearGradient(-26,0,35,0)
 for(const [stop,tone] of [[0,'#230a04'],[.21,'#833315'],[.26,'#ffbe80'],[.33,'#bc5326'],[.74,'#55200c'],[.87,'#9f4923'],[1,'#361104']])l.addColorStop(stop,tone)
 c.translate(x,y)
 c.transform(1,0,(x-top)/(y+50),1,0,0)
 c.beginPath();c.moveTo(-46,-540);c.bezierCurveTo(-30,-188,-10,-104,-25,0)
 c.bezierCurveTo(-12,34,24,22,30,0);c.bezierCurveTo(10,-146,57,-253,57,-540);c.closePath()
 c.fillStyle=l;c.fill()
 c.restore()
 c.save();c.globalAlpha=a
 for(let k=0;k<62;k++){
   const v=(t*1.64+rand(k))%1
   const r=(1-v)*(rand(k+78)**2*9+1),dy=126*v*v-163*v*rand(k+12)
   const sx=x-v*(27+rand(k+111)*123)-6,sy=y+dy+(rand(k+184)-.5)*36
   const g=c.createRadialGradient(sx-.3*r,sy-.41*r,0,sx,sy,1.12*r)
   g.addColorStop(0,'#ffdaa1');g.addColorStop(.27,'#9e4623');g.addColorStop(.6,'#642006');g.addColorStop(1,'#200603')
   c.fillStyle=g;c.beginPath();c.ellipse(sx,sy,r*1.18,r,-.42,0,tau);c.fill()
 }
 c.restore()
}
function plaque(c,t,k){
 const start=4.11+.48*k, reveal=smooth(start,start+.96,t)
 if(!reveal||t>11.42)return
 const y=k?453:260,w=k?739:1021
 c.save()
 c.translate(640+(k?1:-1)*1240*(1-reveal),y)
 c.rotate((reveal-1)*.18)
 c.globalAlpha=1-smooth(9.81,11.21,t)
 const rect=(d,col,h=165,dy=0)=>{
   c.beginPath();c.roundRect(-w/2+d,-h/2+d+dy,w-2*d,h-2*d,21-d*.68);c.fillStyle=col;c.fill()
 }
 const coat=(...tones)=>{
   const g=c.createLinearGradient(-w/2,-78,w/2,80)
   tones.forEach((v,i)=>g.addColorStop(i/(tones.length-1),v))
   return g
 }
 rect(-5,'#040000bc',187,12)
 rect(0,coat('#a4450b','#fedc88','#713004','#df7733','#fec887','#793311','#ffc478','#91450e'))
 rect(4,'#341106')
 rect(8,coat('#d68338','#723305','#f9cf7a','#aa6a2b'))
 rect(10,coat('#3d140a','#4b2114','#3b1308','#1f0804'))
 for(let i=0;i<88;i++){
   const x=(w-51)*(i/87-.5)
   c.fillStyle=gold[i%5];c.globalAlpha=(1-smooth(9.81,11.21,t))*.41
   c.fillRect(x,-69,2.6,2.6);c.fillRect(x,67,2.6,2.6)
 }
 c.restore()
}
function poses(t) {
 const group=[],onstage=smooth(9.92,11.32,t),bass=t/beat
 const kick=Math.exp(-((bass%1)*6))
 for(let i=0;i<6;i++){
   const u=i-2.5
   const rise=smooth(3.59,5.16,t),sail=smooth(9.93,11.54,t)
   const jump=smooth(11,11.4,t)*(.5-.5*cos(tau*bass+.67*i))
   const hero=smooth(14.4,15.4,t)*smooth(21.98,20.77,t)
   const dance=t>10?sin(tau*bass*.5+i*.91):0
   const q=1+.072*cos(t*1.28)
   const x=640+u*153*q*(1-rise)+u*70*rise*(1-sail)+sail*(u*(110+hero*56)+dance*22)
   const y=mix(360,109,rise)+sail*(373-hero*136)-jump*(38+hero*47)
   const size=mix(147*q,55,rise)+sail*(47+56*hero)+sail*kick*7
   group.push({key:logo[i],x,y,size,ry:-.25+.13*i/3+.1*cos(t+i*.2)+sail*dance*.47,
     rx:.2-.22*rise+.39*jump,rz:.05*sin(i+t)+sail*dance*.19,z:120+13*i,
     cocoa:(1-sail),front:candy(t)+34,shine:.14+sail*(.91+.49*kick),fade:smooth(22.44,21.32,t)})
 }
 names.forEach((word,k)=>{
   const span=k?89:79
   for(let i=0;i<word.length;i++){
     const at=k?7.46+i*.214:5.60+i*.13
     const f=smooth(at-.61,at,t)
     if(!f)continue
     const side=rand(i+45*k)-.5,u=i-(word.length-1)*.5
     const bounce=t<at?0:sin(26*(t-at))*Math.exp(-10*(t-at))
     const lift=smooth(9.45+.1*k+.026*i,11.23,t)
     const drop=smooth(14.39+.064*i,15.78+.09*i,t)
     const groove=sin(bass*PI+u*.74)
     const size=(k?88:74)+48*(1-f)+lift*(k?-3:0)
     const y=k?451:259
     group.push({key:word[i],x:640+span*u+side*(1-f)*1047+lift*groove*6+drop*u*54,
      y:y-(1-f)*(443+side*158)-12*bounce-lift*(k?141:58)+lift*(groove*15-kick*8)+drop*(k?650:-630),
      z:(1-f)*331-11,rx:.115+(1-f)*2.46+.22*groove*lift,ry:.13+side*(1-f)*6.2+lift*(.29*groove+tau)+drop*tau,
      rz:(1-f)*side*4.5+lift*.08*groove+drop*u*.5,
      cocoa:1-lift,sugar:1,shine:.36+lift*(.78+.49*kick),size,fade:smooth(0,.28,f)*(1-drop)})
   }
 })
 return group
}
function burst(c,t,a,seed,front){
 if(t<a||t>a+2.4)return
 const u=t-a, p=u/2.4
 const x=seed%2===0?169+rand(seed)*176:960+rand(seed)*223,y=96+rand(seed+44)*113
 c.save();c.globalCompositeOperation='lighter'
 const tint=seed%2===0?'#ffba53':'#69ceff'
 glow(c,x,y,210,tint,Math.exp(-u*8))
 for(let j=0;j<124;j++){
    const b=rand(j+seed*11),az=rand(j+seed*117)*tau
    const l=(1-Math.exp(-u*1.71))*(97+242*b),h=sin(az)*(.61+.36*b)
    const q=x+cos(az)*l,r=y+h*l+u*u*65
    c.globalAlpha=sat(1-1.24*p)*(.56+.37*cos(j+t*8))
    line(c,q,r,q-15*cos(az)*(1-p),r-15*h-10*u,1+.82*b,j%5===0?'#fffbda':tint)
 }
 c.restore()
}
function beams(c,t){
 const f=t/beat,h=smooth(10.22,11.42,t)*smooth(22.38,21.04,t)
 if(h<.001)return
 c.save();c.globalCompositeOperation='lighter'
 for(let k=0;k<2;k++)for(let i=0;i<10;i++){
   const a=(k?1:-1),x=640+a*(245+i*19),y=575
   const phase=(i/10-.5)*1.4+a*sin(t*1.71)*.77
   const end=x+1110*sin(phase),up=y-1110*cos(phase)
   const tint=hue[(i+k+Math.floor(f/4))%hue.length]
   const l=c.createLinearGradient(x,y,end,up)
   l.addColorStop(0,tint);l.addColorStop(.26,tint+'76');l.addColorStop(1,tint+'00')
   c.globalAlpha=h*(.11+.085*sin(t*4+i))
   c.fillStyle=l;c.beginPath();c.moveTo(x,y);c.lineTo(end-68,up);c.lineTo(end+68,up);c.fill()
   c.globalAlpha=h*(.37+.26*cos(3*t+i*6));line(c,x,y,end,up,i%2?.96:1.83,l)
   glow(c,x,y,31,tint,h*.69)
 }
 for(let j=0;j<5;j++)burst(c,t,[11.25,12.17,15,18.75,20.62][j],j+82)
 c.restore()
}
function confetti(c,t){
 c.save()
 const show=smooth(10.42,11.34,t)*smooth(22.44,21.56,t)
 for(let i=0;i<510;i++){
   const v=rand(i+80),a=t*(.38+.47*v)+i*2.75
   const x=(rand(i+800)*1360+t*(13+v*49))%1360-40+sin(a*3)*33
   const y=((rand(i+500)+t*(.19+.11*v))%1)*835-85
   const z=.6+v*v*2
   c.globalAlpha=(show*.98+.32*smooth(4,1,t)*rand(i+300))*smooth(22.47,21.74,t)
   c.fillStyle=(t<9?gold:hue)[i%5]
   const w=sin(a*4)*2.7*z,d=cos(a*2)*1.76*z
   c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y+d);c.lineTo(x+w-d,y+d+w);c.lineTo(x-d,y+w);c.fill()
 }
 c.restore()
}
function ten(c,t) {
 if(t<20.65)return
 const k=smooth(20.65,22.48,t)
 c.save()
 c.fillStyle='rgba(3,22,37,'+k*.89+')';c.fillRect(0,0,1280,720)
 c.globalCompositeOperation='lighter'
 for(let i=0;i<10;i++){
   const x=128*(i+.5)
   const u=mix(640,x,k)
   c.globalAlpha=k
   line(c,u,720*(1-k),x,720,1+k*3,'#44ebeb')
   glow(c,x,433,44,'#25cfff',k,10)
 }
 c.restore()
}
async function main(){
 const [, ,dir,res,from,to]=process.argv
 const w=+res,h=w*9/16,c=createCanvas(w,h).getContext('2d')
 const meshes=await readGlyphs(__dirname+'/../type3d/alphabet.glb',[...new Set([...logo,...names.join('')])])
 const buf=new GlyphBuffer(w,h,meshes),atelier=await loadImage(__dirname+'/atelier.png'),stage=await loadImage(__dirname+'/stage.png')
 const shade=createCanvas(640,360).getContext('2d')
 const times=from==='stills'?process.argv.slice(5).map(Number):Array.from({length:to-from},(_,i)=>(Number(from)+i)/24)
 c.scale(w/1280,w/1280)
 for(const t of times){
   const k=smooth(9.63,11.16,t),b=t/beat
   const pulse=Math.exp(-6*(b%1)),objs=poses(t)
   const z=.025+.043*(.5+.5*cos(.9*t))+.015*pulse*k
   c.save()
   if(k<1)c.drawImage(atelier,-640*z,-360*z,1280*(1+z),720*(1+z))
   if(k>0){
     c.globalAlpha=k
     c.drawImage(stage,-640*z,-360*z,1280*(1+z),720*(1+z))
     c.globalAlpha=1
     glow(c,640,330,520,hue[Math.floor(b/4)%5],pulse*k*.28)
     beams(c,t)
   }
   if(k<1)for(let i=0;i<2;i++)plaque(c,t,i)
   buf.clear()
   for(const obj of objs)buf.draw(obj,t)
   const ink=buf.finish()
   const r=1+Math.floor(4*k)
   shade.clearRect(0,0,640,360)
   shade.save();shade.filter='blur('+r+'px)';shade.drawImage(ink,0,0,640,360)
   if(k<.96){shade.globalCompositeOperation='source-in';shade.fillStyle='#140301';shade.fillRect(0,0,640,360)}
   shade.restore()
   c.save()
   c.globalCompositeOperation=k>.96?'lighter':'source-over'
   c.globalAlpha=k>.96?.48:.91;c.drawImage(shade.canvas,4*(1-k),11*(1-k),1280,720)
   c.restore()
   c.drawImage(ink,0,0,1280,720)
   if(t<4.2)lights(c,t)
   confetti(c,t)
   glow(c,640,337,985,'#fff1c8',.68*flare(t,11.24,.135))
   ten(c,t)
   c.restore()
   if(from==='stills')fs.writeFileSync(dir+'/fest-'+t+'.png',c.canvas.toBuffer('image/png'))
   else if(!process.stdout.write(c.canvas.data()))await once(process.stdout,'drain')
   if(Math.round(t*24)%48===0)console.error(t)
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
