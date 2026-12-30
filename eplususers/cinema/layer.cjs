// Set up Node Canvas with the same drawing interface as the web player.
const {createCanvas} = require('@napi-rs/canvas')
const fs = require('node:fs')
const {once}=require('node:events')
global.OffscreenCanvas = createCanvas
global.document={createElement:()=>createCanvas(10,10)}
const mesh=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
const keys=['+','U','S','E','R','S2']
const glyphs=keys.map(key=>{
  const {v,f}=mesh[key]
  const edges=new Map()
  for(let i=0;i<f.length;i+=3){
    if([0,1,2].some(j=>v[3*f[i+j]+2]<.089999))continue
    for(let j=0;j<3;j++){
      const a=f[i+j],b=f[i+(j+1)%3]
      if(!edges.delete(b+','+a))edges.set(a+','+b,[a,b])
    }
  }
  const adj=new Map(edges.values()), loops=[]
  while(adj.size){
    const points=[]
    let node=adj.keys().next().value
    while(adj.has(node)){
      points.push(v.slice(3*node,3*node+3))
      const next=adj.get(node)
      adj.delete(node);node=next
    }
    loops.push(points)
  }
  return loops
})
function project(t,id,v){
  const d=t*.34906585, rot=.358*Math.sin(d*2+.7)+.12*Math.sin(d*3-.7)
  const cy=Math.cos(rot),sy=Math.sin(rot), tilt=.12*Math.cos(d*2+.48),ct=Math.cos(tilt),st=Math.sin(tilt)
  const turn=.14*Math.sin(d*3+id*.62),cs=Math.cos(turn),sn=Math.sin(turn)
  const lift=.046*Math.sin(d*3+id*.75)
  const x0=[0,-1.77,-.86,-.035,.868,1.805]
  const s=id===0?1.85:1,zoom=720*(.246+.013*Math.sin(d*4))
  const x=s*(v[0]*cs+v[2]*sn)+x0[id], y=s*v[1]+(id===0?.58:-.994)+lift, z=s*(v[2]*cs-v[0]*sn)
  const X=x*cy+z*sy, Z=z*cy-x*sy, Y=y*ct-Z*st
  const m=zoom/(1-(Z*ct+y*st)*.095)
  return [640+X*m,360-Y*m]
}
async function run(){
  const {makeElements}=await import('../public/elements.mjs')
  const draw=makeElements(createCanvas)
  const canvas=createCanvas(1280,720),c=canvas.getContext('2d')
  const mask=createCanvas(1280,720),m=mask.getContext('2d')
  const times=process.argv[3]?process.argv.slice(3).map(Number):Array.from({length:144},(_,i)=>i/8)
  for(const t of times){
    m.clearRect(0,0,1280,720)
    const boxes=glyphs.map((glyph,id)=>{
      let l=Infinity, r=0, top=Infinity, b=0
      m.beginPath()
      for(const loop of glyph) {
        for(let i=0;i<loop.length;i++){
          const [x,y]=project(t,id,loop[i])
          if(!i)m.moveTo(x,y)
          else m.lineTo(x,y)
          l=Math.min(x,l);r=Math.max(x,r);top=Math.min(top,y);b=Math.max(b,y)
        }
        m.closePath()
      }
      m.fill('evenodd')
      return {x:l,y:top,w:r-l,h:b-top}
    })
    draw(c,t,boxes,mask,true)
    if(process.argv[3])fs.writeFileSync('overlay-'+t+'.png',canvas.toBuffer('image/png'))
    else if(!process.stdout.write(canvas.data()))await once(process.stdout,'drain')
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
