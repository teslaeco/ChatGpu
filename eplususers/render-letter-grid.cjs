// CHROMIUM_PATH=/usr/bin/chromium node eplususers/render-letter-grid.cjs
const assert = require('node:assert/strict')
const {once} = require('node:events')
const {readFileSync, writeFileSync} = require('node:fs')
const {createServer} = require('node:http')
const {join} = require('node:path')
const {chromium} = require('playwright')

const studio = join(__dirname, '../blog/letters')
const glb = readFileSync(join(__dirname, 'type3d/alphabet.glb'))
const doc = JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
// Tile number is the GLB node index, including the alternate S at the end.
const order = doc.nodes.map(node => node.extras.glyph)
assert.equal(order.length,129)
assert.equal(new Set(order).size,order.length)

async function render(order) {
  const {canvas,loadGeometry,materialOf} = await import('./sculpt.mjs')
  const {sample} = await import('./design.mjs')
  const meshes = await loadGeometry('./alphabet.glb')
  const cols=12, rows=11, tile=160, side=tile*5
  const grid=canvas(cols*tile,rows*tile)
  const ctx=grid.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'

  // Frame the projected silhouette, so dots and accents get the same
  // treatment as capitals while preserving the exact 3D proportions.
  function bounds(data,n,glyph) {
    let l=n,t=n,r=-1,b=-1,area=0
    for(let y=0,i=3;y<n;y++)for(let x=0;x<n;x++,i+=4){
      if(!data[i])continue
      l=Math.min(x,l); r=Math.max(x,r)
      t=Math.min(y,t); b=Math.max(y,b)
      area++
    }
    if(glyph===undefined){
      if(area)throw Error('Nonempty reserved cell')
    } else if(!area || !l || !t || r===n-1 || b===n-1){
      throw Error('Missing or clipped glyph '+glyph)
    }
    return {l,t,w:r-l+1,h:b-t+1,area}
  }
  for(const [i,glyph] of order.entries()){
    const mesh=meshes.get(glyph)
    const source=await materialOf(mesh)
    const frame=sample({mesh,source},-.30,.12,side,side)
    const data=frame.getContext('2d').getImageData(0,0,side,side).data
    const {l,t,w,h}=bounds(data,side,glyph)
    const scale=(tile-10)/Math.max(w,h)
    const x=i%cols*tile+(tile-w*scale)/2
    const y=Math.floor(i/cols)*tile+(tile-h*scale)/2
    ctx.drawImage(frame,l,t,w,h,x,y,w*scale,h*scale)
    frame.width=source.canvas.width=1
    delete mesh.coating
  }
  const url=grid.toDataURL('image/webp',.86)
  const image=new Image()
  image.src=url
  await image.decode()
  if(image.width!==grid.width||image.height!==grid.height)throw Error('Invalid grid size')
  ctx.clearRect(0,0,grid.width,grid.height)
  ctx.drawImage(image,0,0)
  let minWidth=tile,minHeight=tile,minArea=tile*tile
  for(let i=0;i<cols*rows;i++){
    const pixels=ctx.getImageData(i%cols*tile,Math.floor(i/cols)*tile,tile,tile)
    const {w,h,area}=bounds(pixels.data,tile,order[i])
    if(!area)continue
    if(Math.max(w,h)<148)throw Error('Undersized glyph '+order[i])
    minWidth=Math.min(w,minWidth)
    minHeight=Math.min(h,minHeight)
    minArea=Math.min(area,minArea)
  }
  return {url,minWidth,minHeight,minArea}
}

async function main(){
  const assets=new Map([
    ['/', ['text/html','<!doctype html><link rel="icon" href="data:,">']],
    ['/alphabet.glb',['model/gltf-binary',glb]],
    ...['design.mjs','sculpt.mjs'].map(name=>['/'+name,['text/javascript',readFileSync(join(studio,name))]])
  ])
  const server=createServer((req,res)=>{
    const asset=assets.get(req.url)
    if(!asset)return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':asset[0]}).end(asset[1])
  })
  let browser
  try {
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
    const page=await browser.newPage()
    await page.goto('http://127.0.0.1:'+server.address().port)
    const {url,...stats}=await page.evaluate(render,order)
    assert.ok(url.startsWith('data:image/webp;base64,'))
    const bytes=Buffer.from(url.split(',')[1],'base64')
    assert.equal(bytes.toString('ascii',8,12),'WEBP')
    writeFileSync(join(studio,'art/alphabet.webp'),bytes)
    console.log('alphabet.webp',{glyphs:order.length,bytes:bytes.length,...stats})
  } finally {
    await browser?.close()
    server.close()
  }
}

main().catch(err=>{console.error(err);process.exitCode=1})
