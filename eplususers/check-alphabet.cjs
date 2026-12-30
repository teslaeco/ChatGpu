// CHROMIUM_PATH=/usr/bin/chromium node eplususers/check-alphabet.cjs
const assert = require('node:assert/strict')
const { once } = require('node:events')
const { createReadStream, realpathSync, statSync } = require('node:fs')
const { createServer } = require('node:http')
const { extname, resolve, sep } = require('node:path')
const { chromium } = require('playwright')

const project = resolve(__dirname, '..')
const folders = ['/blog/letters/', '/eplususers/type3d/']
const mime = {
  '.html':'text/html; charset=utf-8', '.mjs':'text/javascript', '.js':'text/javascript',
  '.css':'text/css', '.json':'application/json', '.glb':'model/gltf-binary',
  '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.svg':'image/svg+xml',
  '.zip':'application/zip', '.txt':'text/plain'
}

// Support full files and a single byte range, including open-ended and suffix
// ranges. Stream slices so that 129 model selections never buffer 129 archives.
function serve(req, res, allowRanges) {
  const reject = () => res.writeHead(404).end()
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname)
    const dir = folders.find(prefix => path.startsWith(prefix))
    const type = mime[extname(path)]
    if (!dir || !type || !['GET','HEAD'].includes(req.method)) return reject()
    const file = realpathSync(resolve(project, '.' + path))
    if (!file.startsWith(resolve(project, '.' + dir) + sep)) return reject()
    const {size} = statSync(file)
    let start = 0, end = size - 1
    const headers = {'Content-Type':type, 'Accept-Ranges':'bytes'}
    const range = allowRanges && req.headers.range
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range)
      const invalid = () => res.writeHead(416, {'Content-Range':'bytes */'+size}).end()
      if (!match || !match[1] && !match[2]) return invalid()
      start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
      if (match[1] && match[2]) end = Math.min(end, Number(match[2]))
      if (start > end) return invalid()
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
    }
    headers['Content-Length'] = end - start + 1
    res.writeHead(range ? 206 : 200, headers)
    if (req.method === 'HEAD' || size === 0) return res.end()
    const stream = createReadStream(file, {start, end})
    res.on('close', () => stream.destroy())
    stream.on('error', () => res.destroy()).pipe(res)
  } catch { reject() }
}

async function snapshot(model, key) {
  const result = await model.evaluate(async canvas => {
    // Wait for the renderer's queued frame before checking the actual pixels.
    await new Promise(requestAnimationFrame)
    const tile = document.createElement('canvas')
    tile.width = 96
    tile.height = 80
    const ctx = tile.getContext('2d')
    ctx.drawImage(canvas, 0, 0, tile.width, tile.height)
    const pixels = ctx.getImageData(0, 0, tile.width, tile.height).data
    const colors = new Set(new Uint32Array(pixels.buffer))
    const hash = await crypto.subtle.digest('SHA-256', pixels)
    return {glyph:canvas.dataset.glyph, colors:colors.size, signature:new Uint8Array(hash).join(',')}
  })
  assert.equal(result.glyph, key)
  assert(result.colors > 8, 'Empty or flat preview for ' + key)
  return result.signature
}

async function check() {
  let allowRanges = true
  const server = createServer((req, res) => serve(req, res, allowRanges))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  let browser
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
    const page = await browser.newPage({
      viewport:{width:1240,height:900}, serviceWorkers:'block', acceptDownloads:false
    })
    page.setDefaultTimeout(20000)
    const errors = [], downloads = [], responses = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('download', d => downloads.push(d.suggestedFilename()))
    page.on('response', r => {
      if (r.status() >= 400) errors.push(r.status()+' '+r.url())
      if (r.url().endsWith('/alphabet.glb')) responses.push(r.status())
    })
    await page.context().route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin === origin || url.protocol === 'data:') return route.continue()
      errors.push('Blocked external request to ' + url.origin)
      return route.abort()
    })
    await page.goto(origin + '/blog/letters/index.html#alfabet')
    const grid = page.locator('#alphabet-grid')
    const visible = grid.locator('button:visible')
    const keys = () => visible.evaluateAll(list => list.map(button => button.dataset.key))
    await visible.first().waitFor()
    await page.locator('#alphabet-filters button[value=digits]').click()
    assert.deepEqual((await keys()).sort(), [...'0123456789'])
    await page.locator('#alphabet-filters button[value=all]').click()
    const glyphs = await keys()
    const ascii = Array.from({length:94}, (_,i) => String.fromCharCode(i+33))
    const expected = [...ascii, ...'ĄĆĘŁŃÓŚŹŻąćęłńóśźż€£§©®°±×÷…—„”→♥★', 'S2']
    assert.equal(glyphs.length, 129)
    assert.deepEqual([...glyphs].sort(), expected.sort())
    assert.equal(await grid.locator('a[download]').count(), 0)
    const single = page.locator('#single')
    assert.equal(await single.count(), 1)
    const model = page.locator('#model')
    const signatures = new Map()
    for (const [i, key] of glyphs.entries()) {
      const button = grid.locator('button').nth(i)
      if (i === 0 || key === 'S2' || i === glyphs.length - 1) await button.click()
      else await button.evaluate(b => b.click())
      await page.waitForFunction(k => document.getElementById('model').dataset.glyph === k, key)
      assert(await model.isVisible(), 'Missing model for ' + key)
      assert(await single.isHidden(), 'Download link shown for ' + key)
      const picture = await snapshot(model, key)
      assert(!signatures.has(picture), 'Identical renders for ' + key + ' and ' + signatures.get(picture))
      signatures.set(picture, key)
      assert.deepEqual(downloads, [])
      assert.deepEqual(errors, [])
      if (signatures.size % 32 === 0) console.log('Rendered', signatures.size, 'of', glyphs.length)
    }
    assert.equal(signatures.size, 129)
    assert(responses.length >= 129 && responses.every(status => status === 206),
      'Expected partial GLB reads on a host supporting Range')
    assert.equal(await page.locator('a[download][href$="alphabet.glb"]:visible, a[download][href$="glyphs.zip"]:visible').count(), 0)
    await model.press('ArrowRight')
    assert(!signatures.has(await snapshot(model, glyphs.at(-1))), 'Keyboard rotation did not update the model')
    await page.setViewportSize({width:390,height:844})
    await page.locator('#alphabet-filters button[value=digits]').click()
    assert.equal(await visible.count(), 10)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile horizontal overflow')
    // A plain static host may ignore Range. The cached full GLB must give the
    // same previews for both S variants without a second download.
    allowRanges = false
    responses.length = 0
    await page.goto(origin + '/blog/letters/index.html?fallback#alfabet-0053-2')
    await page.waitForSelector('#model[data-glyph="S2"]')
    assert.equal(signatures.get(await snapshot(model, 'S2')), 'S2')
    await page.locator('#previous').click()
    await page.waitForSelector('#model[data-glyph="S"]')
    assert.equal(signatures.get(await snapshot(model, 'S')), 'S')
    assert.deepEqual(responses, [200])
    assert.deepEqual(errors, [])
    assert.deepEqual(downloads, [])
    console.log('OK 129 unique renders, S2, filters, rotation, mobile, no downloads, Range and full GLB')
  } finally {
    await browser?.close()
    server.close()
  }
}

check().catch(error => { console.error(error); process.exitCode = 1 })
