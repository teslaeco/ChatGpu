// Optional single-file edition. Do not commit the resulting large HTML file.
import { readFileSync,writeFileSync } from 'node:fs'
import { collection } from './design.mjs'
const read=(path,encoding='utf8')=>readFileSync(new URL(path,import.meta.url),encoding)
const files=[
  'art/dunes.png','art/garden.png','art/alphabet.webp',...collection.flatMap(([id])=>['art/'+id+'.webp','models/'+id+'.glb']),
  ...['sans','serif','mono'].map(id=>'fonts/'+id+'.glb'),'models/atelier.zip',
  ...['alphabet.glb','plus-users.glb','LICENSE-DejaVu.txt'].map(p=>'../../eplususers/type3d/'+p)
]
const mime={png:'image/png',webp:'image/webp',glb:'model/gltf-binary',zip:'application/zip',txt:'text/plain'}
const data=Object.fromEntries(files.map(path=>[path,[mime[path.split('.').pop()],read(path,'base64')]]))
function install(data){
  const embedded=globalThis.embedded={}
  for(const name of Object.keys(data)){
    Object.defineProperty(embedded,name,{get(){
      if(typeof data[name]==='string')return data[name]
      const [type,b64]=data[name],chunks=[]
      for(let i=0;i<b64.length;i+=65536){
        const raw=atob(b64.slice(i,i+65536)),buf=new Uint8Array(raw.length)
        for(let j=0;j<raw.length;j++)buf[j]=raw.charCodeAt(j)
        chunks.push(buf)
      }
      return data[name]=URL.createObjectURL(new Blob(chunks,{type}))
    }})
  }
  const css=document.createElement('style')
  css.textContent=document.querySelector('#embedded-styles').textContent.replace(/url\((art\/\w+\.(?:png|webp))\)/g,(_,file)=>'url('+embedded[file]+')')
  document.head.append(css)
  for(const link of document.querySelectorAll('a[href]')){
    const path=link.getAttribute('href')
    if(!Object.hasOwn(data,path))continue
    if(!link.download)link.download=path.split('/').pop()
    link.onclick=()=>{link.href=embedded[path]}
  }
}
const app=['sculpt','design','export','gallery','studio'].map(name=>read(name+'.mjs').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const script='(function(){\n"use strict"\n;('+install.toString()+')('+JSON.stringify(data)+');\n'+app+'\n})()'
const page=read('index.html')
  .replace('<link rel="stylesheet" href="studio.css">',()=>'<script type="text/plain" id="embedded-styles">'+read('studio.css')+'</script>')
  .replace('<script type="module" src="studio.mjs"></script>',()=>'<script>'+script+'</script>')
writeFileSync(process.argv[2],page)
