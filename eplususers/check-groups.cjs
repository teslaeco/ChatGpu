// Playwright regression test. Only synthetic participants and an in-memory photo.
const { chromium } = require('playwright')
const { once } = require('node:events')
const { createServer } = require('node:http')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')
async function run(){
 const routes=new Map([
  ['/',resolve(__dirname,'../blog/Plususers.html')],
  ...['core.js','core.wasm','eng.traineddata','pol.traineddata'].map(f=>['/eplususers/public/ocr/'+f,resolve(__dirname,'public/ocr',f)])
 ])
 const requests=[]
 const server=createServer((req,res)=>{
   const file=routes.get(req.url)
   if(!file){res.writeHead(404);return res.end()}
   requests.push([req.method,req.url])
   res.writeHead(200,{'Content-Type':req.url==='/'?'text/html; charset=utf-8':'application/octet-stream'})
   res.end(readFileSync(file))
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
 try{
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
   page.setDefaultTimeout(120000)
   const host='http://127.0.0.1:'+server.address().port
   await page.route('**/*',route=>{
     if(route.request().url().startsWith(host+'/')||route.request().url().startsWith('blob:'))return route.continue()
     errors.push('Non-local request')
     return route.abort()
   })
   await page.goto(host)
   const get=id=>page.locator('plus-users #'+id)
   const click=id=>get(id).click()
   const photo=async name=>{if(process.env.PHOTOS)await page.screenshot({path:resolve(process.env.PHOTOS,name+'.png')})}
   await page.locator('plus-users #group-settings summary').click()
   await click('group-sample')
   await get('group-total').filter({hasText:'1000 z 1000'}).waitFor()
   assert.equal(await get('group').locator('option').count(),10)
   assert.equal(await get('list').locator('li').count(),100)
   await get('group').selectOption('9')
   assert.match(await get('list').innerText(),/osoba1000@example.test/)
   await get('group-name').fill('Klasa 10')
   await get('group-name').press('Tab')
   await photo('groups')
   assert(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth))
   await click('prepare')
   assert.match(await get('summary').textContent(),/Klasa 10/)
   await click('finish')
   await get('consent').check()
   await get('checkin').locator('button[type=submit],button:not([type])').first().click()
   await click('back')
   await get('group').selectOption('1')
   assert.equal(await page.locator('plus-users .accepted:visible').count(),0)
   await get('group').selectOption('9')
   assert.equal(await page.locator('plus-users .accepted:visible').count(),1)
   await page.reload()
   await get('attachment').setInputFiles({name:'lista.txt',mimeType:'text/plain',buffer:Buffer.from('1. Ala Kot ala@example.test\n2. Jan Lis jan@example.test')})
   await get('attachment-add').waitFor()
   await click('attachment-add')
   assert.equal(await get('count').textContent(),'2')
   assert.deepEqual(requests,[['GET','/'],['GET','/']])
   const picture=await page.evaluate(()=>{
     const canvas=document.createElement('canvas')
     canvas.width=1060;canvas.height=180
     const ctx=canvas.getContext('2d')
     ctx.fillStyle='white';ctx.fillRect(0,0,1060,180)
     ctx.fillStyle='black';ctx.font='42px DejaVu Sans'
     ctx.fillText('Marta Nowak marta@example.test',34,66)
     ctx.fillText('Adam Kowal adam@example.test',34,136)
     return canvas.toDataURL().split(',')[1]
   })
   await get('attachment').setInputFiles({name:'dziennik.png',mimeType:'image/png',buffer:Buffer.from(picture,'base64')})
   await get('attachment-editor').waitFor()
   console.log('OCR:',await get('attachment-text').inputValue(),await get('attachment-status').innerText())
   assert.match(await get('attachment-text').inputValue(),/Marta Nowak/)
   assert.equal(await get('count').textContent(),'2')
   await photo('scan')
   await get('attachment-text').fill('Marta Nowak marta@example.test\nAdam Kowal adam@example.test')
   await click('attachment-add')
   assert.equal(await get('count').textContent(),'4')
   assert(requests.every(([method])=>method==='GET'))
   assert.equal(requests.filter(([_,url])=>url.includes('/ocr/')).length,4)
   assert.deepEqual(errors,[])
   console.log('OK · 10 × 100 · confirmations · TXT · OCR · review · local access only')
 }finally{await browser.close();server.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1})
