// One photo, one short-lived worker. No upload, persistent storage or third-party loader.
// The offline export supplies blob URLs in place of same-origin static asset paths.
export async function scanList(file, asset, progress = () => {}) {
  if (!file || file.size > 16 * 1024 * 1024) throw new Error('Wybierz zdjęcie do 16 MB.')
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const starts = (...bytes) => bytes.every((b, i) => head[i] === b)
  const signature = String.fromCharCode(...head)
  const type = starts(255, 216, 255) ? 'image/jpeg'
    : starts(137, 80, 78, 71, 13, 10, 26, 10) ? 'image/png'
    : signature.startsWith('RIFF') && signature.endsWith('WEBP') ? 'image/webp' : ''
  if (!type || (file.type && type !== file.type)) throw new Error('Wybierz zdjęcie JPG, PNG lub WebP.')
  progress(0)

  // A printed register can have a continuous grid, even in a slightly tilted photo.
  // Find connected dark strokes spanning much of the page and erase only thin rules
  // or sparse grids, not broad shadows. Work on the bounded canvas, never the file.
  function removeGrid(ctx, width, height) {
    const pixels = ctx.getImageData(0, 0, width, height)
    const rgba = pixels.data
    const mask = new Uint8Array(width * height)
    for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4 + 1] < 190
    const queue = new Int32Array(mask.length)
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue
      let left = width, right = 0, top = height, bottom = 0, size = 1
      mask[i] = 0
      queue[0] = i
      for (let j = 0; j < size; j++) {
        const pos = queue[j], x = pos % width, y = Math.floor(pos / width)
        left = Math.min(x, left)
        right = Math.max(x, right)
        top = Math.min(y, top)
        bottom = Math.max(y, bottom)
        for (let row = Math.max(0, y - 1); row <= Math.min(y + 1, height - 1); row++) {
          const end = row * width + Math.min(x + 1, width - 1)
          for (let k = row * width + Math.max(x - 1, 0); k <= end; k++) {
            if (!mask[k]) continue
            mask[k] = 0
            queue[size++] = k
          }
        }
      }
      const w = right - left + 1, h = bottom - top + 1
      if (w < Math.max(120, width * 0.35) && h < Math.max(120, height * 0.4)) continue
      if (Math.min(w, h) > 8 && size > w * h * 0.15) continue
      for (let j = 0; j < size; j++) {
        const offset = queue[j] * 4
        rgba[offset] = rgba[offset + 1] = rgba[offset + 2] = 255
      }
    }
    ctx.putImageData(pixels, 0, 0)
  }

  // Flatten transparency and apply EXIF orientation before discarding the metadata.
  const canvas = document.createElement('canvas')
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
    const { width, height } = bitmap
    if (width * height > 48000000) throw new Error()
    const scale = Math.min(2, Math.max(1, 1600 / width), 3000 / Math.max(width, height),
      Math.sqrt(6000000 / (width * height)))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d', { alpha: false })
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    removeGrid(ctx, canvas.width, canvas.height)
  } catch {
    throw new Error('Nie można otworzyć zdjęcia. Wybierz czytelne zdjęcie do 48 megapikseli.')
  } finally {
    bitmap?.close()
  }
  const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  canvas.width = canvas.height = 1
  if (!png) throw new Error('Nie udało się odczytać zdjęcia. Spróbuj mniejszego pliku.')
  const image = await png.arrayBuffer()
  progress(0.1)

  // This function runs in a classic worker alongside the pinned Tesseract core.
  function recognize() {
    self.onmessage = async ({ data: { wasm, language, symbols, image } }) => {
      try {
        let secondPass = false
        const core = await TesseractCore({
          wasmBinary: new Uint8Array(wasm),
          print() {}, printErr() {},
          TesseractProgress(percent) {
            const fraction = Math.max(0, Math.min(1, (percent - 30) / 70))
            self.postMessage({ fraction: secondPass ? 0.72 + 0.25 * fraction : 0.35 + 0.37 * fraction })
          }
        })
        core.FS.writeFile('/pol.traineddata', new Uint8Array(language))
        core.FS.writeFile('/input', new Uint8Array(image))
        const api = new core.TessBaseAPI()
        if (api.Init(null, 'pol', 1, null) === -1) throw new Error()
        api.SetVariable('user_defined_dpi', '300')
        // Estimate camera tilt, then read as a single block so names and emails stay on one row.
        api.SetVariable('tessedit_pageseg_mode', '3')
        if (api.SetImageFile(1, 0) === 1) throw new Error()
        api.FindLines()
        const angle = api.GetGradient()
        const deskew = Math.abs(angle) >= 0.005 && Math.abs(angle) < 0.24 ? angle : 0
        api.SetVariable('tessedit_pageseg_mode', '6')
        if (api.SetImageFile(1, deskew) === 1) throw new Error()
        self.postMessage({ fraction: 0.35 })
        api.Recognize(null)
        let text = api.GetUTF8Text()
        api.End()

        // The Polish character set has no @. Never invent an address by swapping Q for @.
        // Accept a symbol only when a second OCR pass reads it in the same word and
        // the rest of that word is identical, preserving all Polish spellings.
        if (/\S\.[a-z]{2,}/i.test(text)) {
          secondPass = true
          core.FS.writeFile('/eng.traineddata', new Uint8Array(symbols))
          const email = new core.TessBaseAPI()
          if (email.Init(null, 'eng', 1, null) === -1) throw new Error()
          email.SetVariable('user_defined_dpi', '300')
          email.SetVariable('tessedit_pageseg_mode', '6')
          if (email.SetImageFile(1, deskew) === 1) throw new Error()
          email.Recognize(null)
          const lines = email.GetUTF8Text().split('\n')
          email.End()
          const rows = text.split('\n')
          if (lines.length === rows.length) {
            text = rows.map((row, i) => {
              const expected = lines[i].match(/\S+/g) || []
              if (expected.length !== (row.match(/\S+/g) || []).length) return row
              let word = 0
              return row.replace(/\S+/g, token => {
                const candidate = expected[word++]
                const at = candidate.indexOf('@')
                if (at < 1 || !candidate.slice(at).includes('.')) return token
                const check = token.slice(0, at) + '@' + token.slice(at + 1)
                return check.toLowerCase() === candidate.toLowerCase() ? check : token
              })
            }).join('\n')
          }
        }
        self.postMessage({ text })
      } catch {
        self.postMessage({ failed: true })
      }
    }
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 90000)
  const load = async (name, integrity) => {
    const url = new URL(asset('ocr/' + name), document.baseURI)
    if (url.protocol !== 'blob:' && (url.origin !== location.origin || !['https:', 'http:'].includes(url.protocol))) {
      throw new Error()
    }
    const response = await fetch(url, {
      signal: controller.signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', integrity
    })
    if (!response.ok) throw new Error()
    return response.arrayBuffer()
  }

  let worker, src
  try {
    const [js, wasm, language, symbols] = await Promise.all([
      load('core.js', 'sha256-ZRDvxOi0XFRl3zBnm5kR/+AHHNLumC+gZOb1E27y3oU='),
      load('core.wasm', 'sha256-ZrF99uIMUymhf/qcICpH6qPjJQCyU9TH845/K8AUV8M='),
      load('pol.traineddata', 'sha256-AricrYGfE3RjG0o8kr2secIUFQ+Xo2ht943myMMHgts='),
      load('eng.traineddata', 'sha256-shEYUc1gNvQil98fHd+UaYX4ZWpzYA87kkEcMvaRyrA=')
    ])
    progress(0.25)
    src = URL.createObjectURL(new Blob([js, '\n(', recognize.toString(), ')()'], { type: 'text/javascript' }))
    worker = new Worker(src)
    const text = await new Promise((resolve, reject) => {
      let last = 0.25
      controller.signal.onabort = () => reject(new Error())
      worker.onerror = event => { event.preventDefault(); reject(new Error()) }
      worker.onmessage = ({ data }) => {
        if (data.failed) reject(new Error())
        else if (typeof data.text === 'string') resolve(data.text)
        else if (data.fraction > last) progress(last = data.fraction)
      }
      worker.postMessage({ wasm, language, symbols, image }, [wasm, language, symbols, image])
    })
    progress(1)
    return text
  } catch {
    if (controller.signal.aborted) throw new Error('Odczyt trwał za długo. Przytnij zdjęcie do samej listy i spróbuj ponownie.')
    throw new Error('Nie udało się uruchomić odczytu zdjęcia. Spróbuj w aktualnej przeglądarce lub wklej tekst.')
  } finally {
    clearTimeout(timeout)
    controller.abort()
    worker?.terminate()
    if (src) URL.revokeObjectURL(src)
  }
}
