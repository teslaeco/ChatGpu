// Smoke test the direct link without loading a WebGL scene or participants.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {createServer}=require('node:http')
const {once}=require('node:events')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
async function check() {
  const {createDemo}=await import('./server.mjs')
  const media=createDemo()
  const html=readFileSync(join(__dirname,'../blog/Plususers-LED.html'))
  const server=createServer((req,res)=>{
    if(req.url==='/blog/Plususers-LED.html'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
      return res.end(html)
    }
    req.url=req.url.replace(/^\/eplususers\/public\//,'/')
    media.emit('request',req,res)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-webgl']})
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
    p.setDefaultTimeout(120000)
    const errors=[],requests=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',req=>requests.push(req.url()))
    p.on('response',res=>{if(res.status()>=400)errors.push(res.status()+' '+res.url())})
    const get=id=>p.locator('plus-users #'+id)
    const shoot=async name=>{
      if(process.env.PHOTOS)await p.screenshot({path:join(process.env.PHOTOS,name+'.png')})
    }
    await p.goto('http://127.0.0.1:'+server.address().port+'/blog/Plususers-LED.html#film')
    const movie=get('trailer')
    assert(await movie.isVisible())
    assert(await movie.evaluate(t=>t.paused))
    assert(!requests.some(u=>/weather\.mp4|alphabet\.glb/.test(u)))
    await shoot('player')
    await get('trailer-captions').click()
    await get('trailer-replay').click()
    await p.waitForFunction(()=>{
      const t=document.querySelector('plus-users').shadowRoot.getElementById('trailer')
      return t.currentTime>0 && t.textTracks[0]?.cues?.length>0
    })
    assert.deepEqual(await movie.evaluate(t=>[t.muted,t.duration,t.videoWidth,t.videoHeight,t.textTracks[0].mode]),
      [false,24,1920,1080,'showing'])
    await movie.evaluate(t=>{t.pause();t.currentTime=1.65})
    await p.waitForFunction(()=>!document.querySelector('plus-users').shadowRoot.getElementById('trailer').seeking)
    assert.match(await movie.evaluate(t=>t.textTracks[0].activeCues[0].text),/rysunek/)
    await shoot('captions')
    await get('trailer-captions').click()
    assert.equal(await movie.evaluate(t=>t.textTracks[0].mode),'disabled')
    await get('chapters').locator('button').nth(3).click()
    await p.waitForFunction(()=>{
      const t=document.querySelector('plus-users').shadowRoot.getElementById('trailer')
      return !t.paused && !t.seeking && t.currentTime>=10
    })
    assert(await movie.evaluate(t=>t.currentTime<14))
    await get('classic').click()
    assert(await movie.evaluate(t=>t.paused))
    await get('history').click()
    await get('macro').locator('summary').click()
    await get('macro-plate').scrollIntoViewIfNeeded()
    const face=get('macro-plate').locator('img')
    await face.evaluate(i=>i.decode())
    assert.match(await face.getAttribute('src'),/plususers-detail\.svg$/)
    assert.equal(await face.evaluate(i=>i.naturalWidth),1920)
    await shoot('macro-r')
    await get('macro-keys').locator('button').last().click()
    assert.match(await get('macro-info').innerText(),/siatka/)
    await shoot('macro-s')
    assert(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth))
    await p.goto('about:blank')
    requests.length=0
    await p.goto('http://127.0.0.1:'+server.address().port+'/blog/Plususers-LED.html#planeta')
    assert(await movie.isVisible())
    assert(await movie.evaluate(t=>t.paused))
    assert(!requests.some(u=>/weather\.mp4|alphabet\.glb|Plususers-Trailer\.mp4/.test(u)))
    assert.equal(await get('trailer-download').getAttribute('download'),'Plususers-Planeta.mp4')
    assert.equal(await get('chapters').locator('button').last().getAttribute('aria-label'),'Ziemia · 1:00')
    await shoot('feature')
    await get('trailer-captions').click()
    await get('chapters').locator('button').nth(4).click()
    await p.waitForFunction(()=>{
      const t=document.querySelector('plus-users').shadowRoot.getElementById('trailer')
      return !t.paused && !t.seeking && t.currentTime>=46 && t.textTracks[0]?.cues?.length>0
    })
    assert.deepEqual(await movie.evaluate(t=>[t.muted,t.duration,t.videoWidth,t.videoHeight,t.textTracks[0].mode]),
      [false,66,1920,1080,'showing'])
    await movie.evaluate(t=>{t.pause();t.currentTime=52.5})
    await p.waitForFunction(()=>!document.querySelector('plus-users').shadowRoot.getElementById('trailer').seeking)
    assert.match(await movie.evaluate(t=>t.textTracks[0].activeCues[0].text),/Dziesięć rzek/)
    await shoot('rivers')
    assert(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth))
    await get('other-film').click()
    await p.waitForFunction(()=>{
      const t=document.querySelector('plus-users').shadowRoot.getElementById('trailer')
      return t.duration===24 && !t.paused && t.currentTime>0
    })
    assert.equal(await movie.evaluate(t=>t.textTracks[0].mode),'showing')
    assert.deepEqual(errors,[])
    console.log('OK direct movie links, chapters, mobile subtitles, film switch, archive magnifier')
  }finally{await browser.close();server.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
