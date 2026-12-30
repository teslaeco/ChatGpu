// Project a native vector viewport per mesh, or use a supplied GIMP original.
// Keep both S faces separate. Never stretch the archive thumbnail by default.
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const path=require('node:path')
const fs=require('node:fs')
const archive={'+':[221,.7,127,124],U:[147.6,130,52.5,65.5],S:[208.2,130,50.1,65.8],
  E:[267.6,133.3,42.4,62.7],R:[320.1,133.5,57.4,62.7],S2:[383.6,132.1,50.2,64.2]}
const full={'+':[736,2,422,412],U:[492,432,174,217],S:[693,431,166,220],
  E:[890,443,142,208],R:[1063,443,192,209],S2:[1274,438,168,215]}
async function project(){
 const file=process.env.PLUSUSERS_ART
 const art=file?await loadImage(file):null
 const svg=art?'':fs.readFileSync(path.join(__dirname,'../public/plususers-detail.svg'),'utf8')
 const rects=!art?full:art.width===576&&art.height===325?archive:art.width===1920&&art.height===1080?full:null
 if(!rects)throw Error('Expected the original 1920x1080 or the 576x325 archive')
 const maps={}
 const n=1024
 const face=createCanvas(n,n),surface=face.getContext('2d')
 const led=createCanvas(n,n),emission=led.getContext('2d')
 for(const [key,rect] of Object.entries(rects)){
   if(art)surface.drawImage(art,...rect,0,0,n,n)
   else{
     const viewport=svg.replace(/width="1920" height="1080" viewBox="0 0 1920 1080"/,
       'width="'+n+'" height="'+n+'" preserveAspectRatio="none" viewBox="'+rect.join(' ')+'"')
     if(viewport===svg)throw Error('Unexpected SVG viewport')
     const tile=await loadImage(Buffer.from(viewport))
     surface.fillStyle='#010513';surface.fillRect(0,0,n,n)
     surface.drawImage(tile,0,0)
   }
   const light=surface.getImageData(0,0,n,n)
   const p=light.data
   for(let i=0;i<p.length;i+=4){
     const k=.34*Math.pow(Math.max(p[i],p[i+1],p[i+2])/255,1.35)
     for(let ch=0;ch<3;ch++)p[i+ch]*=k
   }
   emission.putImageData(light,0,0)
   maps[key]=[face,led].map(sheet=>sheet.toBuffer('image/png').toString('base64'))
 }
 process.stdout.write(JSON.stringify(maps))
}
project().catch(err=>{console.error(err);process.exitCode=1})
