// A time-addressable flame field. No simulation history, timers or asset requests.
export function makeFire({scale=1, feather=3.4, samples=96}={}) {
  let state = 1731419
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const grain = Float32Array.from({length: 65536}, () => random() * 2 - 1)
  const specks = Array.from({length: 384}, () => ({
    start: random(), phase: random() * 6.283, x: random(), drift: random() - .46,
    life: .49 + random() * 1.04, size: .45 + random() * .85, height: .43 + random()
  }))
  const clamp = n => n < 0 ? 0 : n > 1 ? 1 : n
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y)
    let a = x - i, b = y - j
    a *= a * (3 - 2*a)
    b *= b * (3 - 2*b)
    const k = (i + j * 256) & 65535
    return (grain[k] * (1-a) + grain[(k+1)&65535] * a) * (1-b)
      + (grain[(k+256)&65535] * (1-a) + grain[(k+257)&65535] * a) * b
  }

  // Small shared work surfaces, including the soft falloff of each glowing ember.
  let buffer, pixels, glow, spark
  const stride = 152
  function init(ctx) {
    function surface(w, h) {
      if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h)
      if (ctx.canvas.ownerDocument) {
        const el = ctx.canvas.ownerDocument.createElement('canvas')
        el.width = w
        el.height = h
        return el
      }
      return new ctx.canvas.constructor(w, h)
    }
    function halo(colors) {
      const canvas = surface(96, 96)
      const c = canvas.getContext('2d')
      const g = c.createRadialGradient(48,48,0,48,48,48)
      for (const [offset, color] of colors) g.addColorStop(offset, color)
      c.fillStyle = g
      c.fillRect(0,0,96,96)
      return canvas
    }
    glow = halo([[0,'#ff8f32ca'],[.29,'#fe43179c'],[.65,'#eb230a40'],[1,'#be100200']])
    spark = halo([[0,'#ffffed'],[.17,'#fff08c'],[.3,'#ff952fdb'],[.6,'#ff471339'],[1,'#ff330000']])
    buffer = surface(stride, 154).getContext('2d')
    pixels = buffer.createImageData(stride, 154)
  }

  // Three independently advected layers: rising turbulence, fine edges, cooler smoke.
  function field(nx, ny, width, height, seed, time, heat) {
    const data = pixels.data
    const rise = time * (1.46 + heat * .63)
    const pulse = noise(seed + 15, time * 4.1) * .095
    const wind = .10 * Math.sin(1.47 * time) + .075 * Math.sin(time * 2.61 + seed)
    const strength = .44 + .56 * heat
    for (let row = 0; row < ny; row++) {
      const y = 1.48 - (row + .5) * height / ny
      const up = Math.max(y, 0)
      const t = up / strength
      const lean = up * wind + .037 * Math.sin(seed + rise*3 - y*5)
      const tail = clamp((1.48-y)*3.5)
      const adv = y-rise
      let k = row * stride * 4
      for (let col = 0; col < nx; col++, k+=4) {
        const x = ((col+.5)/nx-.5) * width
        const edge = Math.abs(x) - (width-.76)*.5
        if (y < -.09 && Math.abs(edge) > .097) {
          data[k+3] = 0
          continue
        }
        const f = seed+x
        const roll = noise(f*3.4,adv*2.15)
        const warped = x - lean - roll * (.025 + up*.145)
        const u = seed + warped
        const tongue = noise(u*6.4,adv*2.56+21)
        const curl = noise(u*12.1 + roll*1.8,adv*5.5)
        const thread = noise(u*26 + curl*1.64,adv*11.8)
        const outer = Math.abs(warped) - (width-.76)*.5
        const side = clamp(1 - Math.abs(edge - .019 - curl*.018)*15)
        const heatField = 1.02 + pulse - t*1.37 + roll*.25 + tongue*.47 + curl*.225 + thread*.115
        const contact = .77 + y*17 + roll*.42 + tongue*.38 + curl*.27
        const core = Math.min(heatField - Math.max(0, outer+.025)*9, contact)
        const wisp = side * (.53 - Math.abs(y)*1.46 + tongue*.31 + curl*.23) - .08 - up*1.8
        const fire = Math.max(core, wisp)
        const intensity = clamp(fire * .94)
        const body = clamp((fire+.04)*feather) * tail
        const soot = clamp((roll*.48+curl*.24+thread*.12+.34) * 1.5)
          * clamp(1 - Math.max(0, outer) * 4.8) * clamp((t-.24)*2.6) * tail
        const haze = (1-body) * soot * .29
        const opacity = haze + body
        if (opacity < .004) {
          data[k+3] = 0
          continue
        }
        const mix = body/opacity
        data[k] = 43 + (159 + 53*clamp(intensity*3.4+thread*.09))*mix
        data[k+1] = 37 + (181*intensity + 46*intensity*intensity - 17)*mix
        data[k+2] = 45 + (9*intensity + 139*intensity*intensity*intensity*intensity - 38)*mix
        data[k+3] = opacity * 255
      }
    }
    // Transparent gutter keeps filtering independent of the previous letter's size.
    for (let j = 0; j < ny; j++) data[(j*stride+nx)*4+3] = 0
    data.fill(0, ny*stride*4, (ny+1)*stride*4)
    buffer.putImageData(pixels,0,0,0,0,nx+1,ny+1)
  }

  return (ctx, seconds, glyphs) => {
    ctx.save()
    try {
      const alpha = ctx.globalAlpha
      const sampleLimit = Math.min(samples, Math.sqrt(6 * samples * samples / Math.max(1, glyphs.length)))
      ctx.imageSmoothingEnabled = true
      for (let i = 0; i < glyphs.length; i++) {
        const {x,y,w,h,heat} = glyphs[i]
        if (!(heat > 0 && h > 0 && w > 0)) continue
        if (!buffer) init(ctx)
        const power = clamp(heat)
        const unit = scale * Math.min(149, h*.93, w*1.26)
        const dw = w + .76*unit, dh = 2.17*unit
        const detail = Math.min(.64, sampleLimit/Math.sqrt(dw*dh))
        const nx = Math.min(stride-1, Math.max(32, Math.ceil(dw*detail)))
        const ny = Math.min(153, Math.max(38, Math.ceil(dh*detail)))
        const seed = 5.711 + i * 13.421
        const flicker = .89 + noise(seed, seconds*5.5)*.10
        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = alpha * power * flicker * .77
        ctx.drawImage(glow,x-unit*.54,y-unit*.76,w+unit*1.08,unit*1.27)
        ctx.globalAlpha *= .38
        for (const sx of [x,x+w]) ctx.drawImage(glow,sx-unit*.24,y-unit*.2,unit*.48,unit*.97)
        field(nx, ny, dw/unit, dh/unit, seed, seconds, power)
        ctx.globalAlpha = alpha * power
        ctx.drawImage(buffer.canvas,0,0,nx,ny,x-unit*.38,y-unit*1.48,dw,dh)
        ctx.globalCompositeOperation = 'lighter'
        const count = Math.min(29, Math.ceil(13 + w/15))
        for (let j=0; j<count; j++) {
          const p = specks[(i*31+j)%specks.length]
          const age = (seconds/p.life + p.start) % 1
          const a = clamp(6*age) * (1-age*age) * power
          const lift = (.4+power*.6) * p.height * age
          const emberX = x + p.x*w + unit*lift*(p.drift*.67+.073*Math.sin(p.phase + age*9))
          const emberY = y - unit*(.03 + lift*1.62)
          const r = p.size * Math.min(6.3, 1.9 + unit*.028)
          ctx.globalAlpha = alpha*a*(.82+.18*Math.sin(p.phase+seconds*19))
          ctx.drawImage(spark,emberX-r,emberY-r*1.7,r*2,r*3.4)
        }
      }
    } finally {
      ctx.restore()
    }
  }
}
