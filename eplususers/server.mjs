import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { Invitations, InputError, sampleCsv, roles, consentText } from './invitations.mjs'

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/ocr/core.js',['ocr/core.js','text/javascript']], ['/ocr/core.wasm',['ocr/core.wasm','application/wasm']],
  ...['pol','eng'].map(lang=>['/ocr/'+lang+'.traineddata',['ocr/'+lang+'.traineddata','application/octet-stream']]),
  ...['groups.mjs','scan.mjs','clouds.mjs','fire.mjs','wash.mjs','elements.mjs','led-model.mjs','led.mjs'].map(name=>['/'+name,[name,'text/javascript']]),
  ...['alphabet.glb','plus-users.glb','glyphs.zip'].map(name=>['/'+name,['../type3d/'+name,name.endsWith('.zip')?'application/zip':'model/gltf-binary']]),
  ...['weather.mp4','Plususers-Zywioly-HD.mp4','Plususers-Trailer.mp4','Plususers-Planeta.mp4'].map(name=>['/'+name,[name,'video/mp4']]),
  ['/plususers-detail.svg',['plususers-detail.svg','image/svg+xml']],
  ['/trailer-pl.vtt',['trailer-pl.vtt','text/vtt']],
  ['/planet-scenes.webp',['planet-scenes.webp','image/webp']],
  ['/planet-poster.webp',['planet-poster.webp','image/webp']],
  ['/planeta-pl.vtt',['planeta-pl.vtt','text/vtt']],
  ['/scenes.webp',['scenes.webp','image/webp']],
  ['/poster.webp',['poster.webp','image/webp']],
  ['/plususers-archiwum.png',['plususers-archiwum.png','image/png']],
  ['/contacts.mjs', ['contacts.mjs', 'text/javascript']],
  ['/plususers.mjs', ['plususers.mjs', 'text/javascript']],
  ['/plususers.css', ['plususers.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']]
].map(([path, [name, mime]]) => [path, { mime, url: new URL('public/' + name, import.meta.url) }]))

// Deliberately separate the synthetic web demo from all private CLI data.
export function createDemo() {
  const db = new Invitations()
  let lastImport = null
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src blob:; media-src 'self' blob:; connect-src 'self' blob:; img-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    const reply = (code, data) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    const host = '127.0.0.1:' + req.socket.localPort
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://' + host))
      return reply(403, { error: 'Wymagane połączenie lokalne.' })
    const asset = assets.get(req.url)
    if (asset && req.method === 'GET') {
      const headers = { 'Content-Type': asset.mime.startsWith('text/') ? asset.mime + '; charset=utf-8' : asset.mime }
      const size=statSync(asset.url,{throwIfNoEntry:false})?.size
      if (!size) {res.writeHead(404);return res.end()}
      let start=0, end=size-1, code=200
      if (asset.mime.startsWith('video/')) {
        headers['Accept-Ranges']='bytes'
        const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
        if (range) {
          start=Number(range[1])
          if(range[2]) end=Math.min(size-1,Number(range[2]))
          if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
          headers['Content-Range']='bytes '+start+'-'+end+'/'+size
          code=206
        }
      }
      res.writeHead(code,{...headers,'Content-Length':end-start+1})
      const stream=createReadStream(asset.url,{start,end})
      res.on('close',()=>stream.destroy())
      stream.on('error',error=>res.destroy(error))
      return stream.pipe(res)
    }
    if (req.method === 'GET' && req.url === '/api/state') {
      return reply(200, { ...db.snapshot(), lastImport, roles, consentText })
    }
    if (req.method !== 'POST' || !['/api/prepare', '/api/confirm', '/api/revoke'].includes(req.url))
      return reply(404, { error: 'Nie znaleziono strony.' })
    if (req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json')
      return reply(403, { error: 'Niedozwolone żądanie.' })
    try {
      let body = ''
      for await (const part of req) {
        body += part
        if (body.length > 1024) return reply(413, { error: 'Zbyt duże żądanie.' })
      }
      const input = JSON.parse(body)
      if (req.url === '/api/prepare') {
        lastImport = db.importCsv(sampleCsv(), input.authorized)
        return reply(200, lastImport)
      }
      if (!Number.isSafeInteger(input.id) || input.id < 1) throw new InputError('Wybierz zaproszenie.')
      // This impersonation is only for the in-memory example.test recipients.
      // It is never available against the CLI database.
      const message = db.message(input.id)
      const changed = message && (req.url === '/api/revoke'
        ? db.revoke(input.id)
        : db.accept(message.email, message.token, input.consent))
      if (!changed) return reply(409, { error: 'Zaproszenie nie jest już aktywne.' })
      reply(200, { ok: true })
    } catch (error) {
      reply(400, { error: error instanceof InputError ? error.message : 'Błędne żądanie.' })
    }
  })
  server.once('close', () => db.close())
  return server
}

if (import.meta.main) {
  const port = Number(process.argv[2] ?? 4179)
  const server = createDemo()
  server.on('error', () => {
    console.error('Nie można uruchomić wersji lokalnej. Sprawdź port.')
    process.exitCode = 1
  })
  server.listen(port, '127.0.0.1', () => console.log('+users • demonstracja lokalna • port', server.address().port))
}
