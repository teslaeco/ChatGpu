const { chromium } = require('playwright')
const { createServer } = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { once } = require('node:events')
async function check(){
 const docs=path.resolve(__dirname,'../blog/Plususers-LED.html')
 const server=createServer((req,res)=>{
   const file=req.url==='/blog/Plususers-LED.html'?docs:{
     '/eplususers/public/Plususers-Trailer.mp4':path.join(__dirname,'public/Plususers-Trailer.mp4'),
     '/eplususers/public/plususers-detail.svg':path.join(__dirname,'public/plususers-detail.svg'),
     '/eplususers/public/trailer-pl.vtt':path.join(__dirname,'public/trailer-pl.vtt'),
     '/eplususers/public/weather.mp4':path.join(__dirname,'public/weather.mp4'),
     '/eplususers/public/plususers-archiwum.png':path.join(__dirname,'public/plususers-archiwum.png'),
     '/eplususers/public/scenes.webp':path.join(__dirname,'public/scenes.webp'),
     '/eplususers/public/poster.webp':path.join(__dirname,'public/poster.webp'),
     '/eplususers/type3d/alphabet.glb':path.join(__dirname,'type3d/alphabet.glb')
   }[req.url]
   if(req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
   if(!file){res.writeHead(404);return res.end()}
   const type={'.vtt':'text/vtt','.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.mp4':'video/mp4','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary'}[path.extname(file)]
   res.setHeader('Content-Type',type)
   const size=fs.statSync(file).size
   const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
   const start=range?Number(range[1]):0
   const end=range?.[2]?Number(range[2]):size-1
   res.setHeader('Accept-Ranges','bytes')
   res.setHeader('Content-Length',end-start+1)
   if(range){res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`)}
   fs.createReadStream(file,{start,end}).pipe(res)
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{
   const page=await b.newPage({viewport:{width:1360,height:935},reducedMotion:'reduce'})
   const errors=[]
   page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
   page.on('console',msg=>{if(msg.type()==='error') console.error(msg.text())})
   page.setDefaultTimeout(120000)
   const base='http://127.0.0.1:'+server.address().port
   await page.goto(base+'/blog/Plususers-LED.html',{waitUntil:'domcontentloaded'})
   const get=k=>page.locator('plus-users #'+k)
   const click=k=>get(k).click()
   const photo=async name=>{
     if(process.env.PHOTOS)await page.screenshot({path:path.join(process.env.PHOTOS,name+'.png')})
   }
   await get('letters').or(get('flat')).filter({visible:true}).first().waitFor()
   console.log('canvas',await get('letters').isVisible(),'video',await get('weather').evaluate(el=>[el.paused,el.videoWidth,el.error?.message]),await get('led-status').innerText())
   await photo('start')
   assert(await get('letters').isVisible())
   const vid=get('weather')
   assert.equal(await vid.evaluate(v=>v.paused),true)
   const scene = async num=>{
      const previous=await get('selected-letter').getAttribute('data-index')
      await get('scene').locator('button').nth(num).click()
      console.log('Seeking',num,await vid.evaluate(v=>[v.currentTime,v.seeking,v.readyState,v.duration,v.seekable.length?v.seekable.end(0):'none']))
      await page.waitForFunction(n=>{const v=document.querySelector('plus-users').shadowRoot.getElementById('weather');return !v.seeking && v.readyState>=2 && Math.floor(v.currentTime/3)===n},num)
      await page.waitForFunction(()=>{const root=document.querySelector('plus-users').shadowRoot;return !root.getElementById('letters').hidden})
      console.log('Scene ready',num)
      const key=await get('selected-letter').getAttribute('data-index')
      assert.notEqual(previous,key)
      assert.notEqual(Number(previous)<6,Number(key)<6)
   }
   for(const i of [1,2,3,4,5]){await scene(i);await photo('phase'+i)}
   await click('drops')
   await page.waitForFunction(()=>{const v=document.querySelector('plus-users').shadowRoot.getElementById('weather');return v.paused && !v.seeking && Math.abs(v.currentTime-10.95)<.01})
   await photo('droplets')
   await click('effects')
   assert(await get('elements').isHidden())
   await click('effects')
   assert(await get('elements').isVisible())
   await click('alphabet')
   const glyphs=get('character-grid').locator('button')
   assert.equal(await glyphs.count(),129)
   await glyphs.filter({hasText:'Ł'}).first().click()
   assert.equal(await get('selected-letter').textContent(),'Ł')
   await get('inscription').fill('ŻYWIOŁ 8')
   await get('scene').locator('button').nth(4).click()
   await click('alphabet')
   await photo('word')
   await click('original')
   await page.setViewportSize({width:390,height:844})
   await photo('phone')
   const trailer=get('trailer')
   assert.equal(await trailer.getAttribute('src'),null)
   await click('open-trailer')
   await page.waitForFunction(()=>{
     const t=document.querySelector('plus-users').shadowRoot.getElementById('trailer')
     return !t.paused && t.currentTime>0 && t.readyState>=2
   })
   assert.deepEqual(await trailer.evaluate(t=>[t.videoWidth,t.videoHeight,Math.round(t.duration),t.muted]),[1920,1080,24,false])
   assert(await vid.evaluate(t=>t.paused))
   await trailer.evaluate(t=>{ t.pause(); t.currentTime=11.32 })
   await page.waitForFunction(()=>!document.querySelector('plus-users').shadowRoot.getElementById('trailer').seeking)
   await photo('trailer-mobile')
   await click('trailer-replay')
   assert(await trailer.evaluate(t=>!t.paused && t.currentTime<5))
   await click('trailer-back')
   assert(await trailer.evaluate(t=>t.paused))
   assert(await get('open-trailer').isVisible())
   assert(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
   await get('first').fill('Anna')
   await click('classic')
   assert.equal(await get('first').inputValue(),'Anna')
   await click('history')
   await page.locator('#source summary').click()
   await get('evidence').evaluate(el=>el.decode())
   await click('return')
   await click('modern')
   assert.equal(await get('first').inputValue(),'Anna')
   await click('led')
   await click('pause')
   await page.waitForFunction(()=>!document.querySelector('plus-users').shadowRoot.getElementById('weather').paused)
   await click('close')
   await page.waitForFunction(()=>document.querySelector('plus-users').shadowRoot.getElementById('weather').paused)
   assert.deepEqual(errors,[])
   console.log('OK LED / WebGL / media / typography / motion / mobile')
 } finally{await b.close();server.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
