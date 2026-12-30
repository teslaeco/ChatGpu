// CHROMIUM_PATH=/usr/bin/chromium node eplususers/check-letters.cjs
const assert = require('node:assert/strict')
const { once } = require('node:events')
const { readFileSync, realpathSync } = require('node:fs')
const { createServer } = require('node:http')
const { extname, resolve, sep } = require('node:path')
const { chromium } = require('playwright')

const publicDirs = ['/blog/letters/', '/eplususers/type3d/']
const project = resolve(__dirname, '..')
const mime = {
  '.html':'text/html; charset=utf-8', '.mjs':'text/javascript', '.css':'text/css',
  '.glb':'model/gltf-binary', '.png':'image/png', '.webp':'image/webp',
  '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.zip':'application/zip', '.txt':'text/plain'
}

function serve(req, res) {
  const reject = () => res.writeHead(404).end()
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname)
    const dir = publicDirs.find(prefix => path.startsWith(prefix))
    const type = mime[extname(path)]
    if (!dir || !type || req.method !== 'GET') return reject()
    const file = realpathSync(resolve(project, '.' + path))
    if (!file.startsWith(resolve(project, '.' + dir) + sep)) return reject()
    const bytes = readFileSync(file)
    res.writeHead(200, {'Content-Type':type}).end(bytes)
  } catch {
    reject()
  }
}

function pngSize(data) {
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(data.toString('ascii', 12, 16), 'IHDR')
  assert.equal(data.toString('ascii', data.length-8, data.length-4), 'IEND')
  const size = [data.readUInt32BE(16),data.readUInt32BE(20)]
  assert(size.every(n => n > 0))
  return size
}

function verifyGLB(data, title, withBase) {
  const u32 = offset => data.readUInt32LE(offset)
  assert.equal(data.toString('ascii', 0, 4), 'glTF')
  assert.equal(u32(4), 2)
  assert.equal(u32(8), data.length)
  assert.equal(data.toString('ascii', 16, 20), 'JSON')
  const end = 20 + u32(12)
  const doc = JSON.parse(data.toString('utf8', 20, end))
  assert.equal(doc.asset.version, '2.0')
  assert.equal(u32(end+4), 0x004e4942) // BIN
  const bin = data.subarray(end+8)
  assert.equal(u32(end), bin.length)
  assert.equal(doc.buffers[0].byteLength, bin.length)
  assert(doc.images.length >= (withBase ? 2 : 1))
  for (const image of doc.images) {
    assert.equal(image.mimeType, 'image/png')
    const view = doc.bufferViews[image.bufferView]
    const start = view.byteOffset || 0
    assert(start + view.byteLength <= bin.length)
    pngSize(bin.subarray(start, start + view.byteLength))
  }

  const nodes = doc.scenes[doc.scene].nodes.map(i => doc.nodes[i])
  const bases = nodes.filter(n => !n.extras?.glyph)
  assert.equal(bases.length, withBase ? 1 : 0)
  if (withBase) {
    const primitives = doc.meshes[bases[0].mesh].primitives
    assert.equal(primitives.length, 2) // textured front and untextured sides
  }
  const glyphs = nodes.filter(n => n.extras?.glyph)
  // Both short captions are part of the 3D geometry when relief is enabled.
  assert.deepEqual(glyphs.map(n => n.extras.glyph).sort(), [...(title.replace(/\s/g, '')+'MAJTOR')].sort())
  const titleNodes = []
  for (const letter of title.replace(/\s/g, '')) {
    const node = glyphs.find(n => n.extras.glyph === letter)
    assert(node, 'Missing glyph ' + letter)
    titleNodes.push(node)
    const primitive = doc.meshes[node.mesh].primitives[0]
    const attrs = primitive.attributes
    assert(doc.accessors[attrs.POSITION].count > 0)
    assert.equal(doc.accessors[attrs.TEXCOORD_0].count, doc.accessors[attrs.POSITION].count)
    assert(doc.accessors[primitive.indices].count > 0)
    const material = doc.materials[primitive.material].pbrMetallicRoughness
    assert(doc.images[doc.textures[material.baseColorTexture.index].source])
  }
  assert(titleNodes[0].translation[1] > titleNodes.at(-1).translation[1], 'Missing line break')
}

async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)])
  const stream = await file.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  assert.equal(await file.failure(), null)
  await file.delete()
  return Buffer.concat(chunks)
}

async function check() {
  const server = createServer(serve)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  let browser
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
    const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true})
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => {if (r.status() >= 400) errors.push(r.status()+' '+r.url())})
    const ready = () => page.waitForSelector('#png:enabled')
    async function fits() {
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Horizontal overflow on mobile')
    }

    await page.goto(origin+'/blog/letters/index.html')
    await ready()
    assert.equal(await page.locator('.layout').evaluate(el=>getComputedStyle(el).display),'grid')
    assert(await page.locator('#preview').evaluate(canvas => {
      const thumb = document.createElement('canvas')
      thumb.width = thumb.height = 16
      const ctx = thumb.getContext('2d')
      ctx.drawImage(canvas,0,0,16,16)
      return new Set(new Uint32Array(ctx.getImageData(0,0,16,16).data.buffer)).size > 8
    }), 'Default artwork is blank')
    await fits()
    const title = 'ŁÓDŹ\nŻUK'
    await page.fill('#headline', title)
    await ready()
    assert.deepEqual(pngSize(await download(page,'#png')), [2400,2400])

    await page.click('#format button[value=invite]')
    await page.fill('#headline', title)
    await page.fill('#kicker','MAJ')
    await page.fill('#copy','TOR')
    await page.check('#relief')
    await ready()
    await fits()
    assert.deepEqual(pngSize(await download(page,'#png')), [2160,2700])
    verifyGLB(await download(page,'#plaque'), title, true)
    verifyGLB(await download(page,'#word'), title, false)

    await page.click('#models-tab')
    await page.click('#atelier-tab')
    await page.waitForSelector('#samples button')
    const samples = page.locator('#samples button')
    assert.equal(await samples.count(),8)
    await samples.nth(1).click()
    await page.waitForSelector('#single[href$="C.glb"]')
    assert.match(await page.innerText('#sample-name'), /Marmur/)
    await fits()
    await page.click('#use')
    await ready()
    assert.equal(await page.inputValue('#headline'), title)
    assert.equal(await page.inputValue('#finish'), 'C')
    assert(await page.isHidden('#collection'))
    await fits()
    assert.deepEqual(errors, [])
    console.log('OK mobile layout, Polish title, square & invitation PNG, GLB with and without plaque, Atelier')
  } finally {
    await browser?.close()
    server.close()
  }
}

check().catch(error => {console.error(error); process.exitCode = 1})
