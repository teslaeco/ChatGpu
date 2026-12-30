// Optional portable copy, with no remote textures or media. Do not serve this large file on Pages.
import { readFileSync, writeFileSync } from 'node:fs'
const root = path=>new URL(path,import.meta.url)
const media = [
  ['public/Plususers-Planeta.mp4','video/mp4'],
  ['public/planet-scenes.webp','image/webp'],
  ['public/planet-poster.webp','image/webp'],
  ['public/planeta-pl.vtt','text/vtt'],
  ['public/plususers-detail.svg','image/svg+xml'],
  ['public/trailer-pl.vtt','text/vtt'],
  ['public/plususers-archiwum.png','image/png'],
  ['public/ocr/core.js','text/javascript'],
  ['public/ocr/core.wasm','application/wasm'],
  ['public/ocr/pol.traineddata','application/octet-stream'],
  ['public/ocr/eng.traineddata','application/octet-stream'],
  ['public/scenes.webp','image/webp'],
  ['public/poster.webp','image/webp'],
  ['public/weather.mp4','video/mp4'],
  ['public/Plususers-Zywioly-HD.mp4','video/mp4'],
  ['public/Plususers-Trailer.mp4','video/mp4'],
  ['type3d/alphabet.glb','model/gltf-binary'],
  ['type3d/plus-users.glb','model/gltf-binary'],
  ['type3d/glyphs.zip','application/zip']
]
const contents = Object.fromEntries(media.map(([path,type])=>[
  path.replace(/^(public|type3d)\//,''), [type,readFileSync(root('../eplususers/'+path)).toString('base64')]
]))
const table = `const mediaTable = ${JSON.stringify(contents)}
function embeddedAsset(name) {
  const entry=mediaTable[name]
  if (typeof entry==='string') return entry
  const [type,base64]=entry
  const chunks=[]
  for (let p=0;p<base64.length;p+=65536) {
    const raw=atob(base64.slice(p,p+65536))
    const bytes=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
    chunks.push(bytes)
  }
  return mediaTable[name]=URL.createObjectURL(new Blob(chunks,{type}))
}`
const page = readFileSync(root('Plususers-LED.html'),'utf8')
const license=['cinema/earth.md','cinema/TRAILER-CREDITS.md','type3d/LICENSE-DejaVu.txt','public/ocr/NOTICE.txt','public/ocr/LICENSE.txt']
  .map(name=>readFileSync(root('../eplususers/'+name),'utf8')).join('\n\n')
writeFileSync(process.argv[2],page.replace("'use strict'",()=>"'use strict'\n"+table+'\n')
  .replace('</main>',()=>'<details><summary>Źródła dźwięków oraz licencje fontu i OCR</summary><pre style="white-space:pre-wrap">'+license.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></details></main>'))
