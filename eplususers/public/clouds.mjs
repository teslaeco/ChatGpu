// Two small, deterministic height fields. All surface lighting is baked once,
// leaving only sprite motion, the lightning response and the wave per frame.
export function makeClouds() {
  const width = 760, height = 440
  const clamp = n => Math.max(0, Math.min(1, n))
  const ease = n => clamp(n) ** 2 * (3 - 2 * clamp(n))
  let seed = 7473
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  function bank(direction) {
    const field = new Float32Array(width * height)
    function puff(x, y, rx, ry, depth) {
      const left = Math.max(0, Math.floor(width/2 + 2*(x-rx)))
      const right = Math.min(width, Math.ceil(width/2 + 2*(x+rx)))
      const top = Math.max(0, Math.floor(height/2 + 2*(y-ry)))
      const bottom = Math.min(height, Math.ceil(height/2 + 2*(y+ry)))
      for (let j=top; j<bottom; j++) {
        const slice = 1 - ((j/2-height/4-y)/ry) ** 2
        for (let i=left; i<right; i++) {
          const z = slice - ((i/2-width/4-x)/rx) ** 2
          if (z <= 0) continue
          const k = j*width+i
          const h = depth*Math.sqrt(z)
          // A soft union flattens the seams between overlapping billows.
          const blend = Math.max(0, 1-Math.abs(h-field[k])/9)
          field[k] = Math.max(h, field[k]) + 2.25*blend*blend
        }
      }
    }
    const lobes = [
      [-106,18,38,25],[-65,0,46,41],[-15,-20,54,54],
      [40,-8,42,39],[85,9,44,33],[120,22,26,20],
      [-39,23,72,25],[34,25,63,26],
    ]
    for (const [cx,cy,rx,ry] of lobes) {
      const x = direction*cx, y = cy+random()*12-6
      puff(x,y,rx,ry,ry)
      for (let i=0; i<15; i++) {
        const angle = random()*Math.PI*2
        const size = ry*(.24+random()*.32)
        const px = x + Math.cos(angle)*rx*.76
        const py = y + Math.sin(angle)*ry*.78
        puff(px,py,size*1.05,size,size*.8+ry*.42)
        for (let j=0; j<10; j++) {
          const a = random()*Math.PI*2
          const r = size*(.17+.32*random())
          puff(px+Math.cos(a)*size*.85,py+Math.sin(a)*size*.85,r,r*.89,r+ry*.28)
        }
      }
    }
    const layers = Array.from({length:3}, () => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      return { canvas, ctx, data:ctx.createImageData(width,height) }
    })
    const [day,storm,light] = layers.map(layer=>layer.data.data)
    for (let j=0; j<height; j++) for (let i=0; i<width; i++) {
      const k = j*width+i
      const h = field[k]
      if (!h) continue
      const a = 4*k
      const y = j/2-height/4
      const slope = h-(field[k-4*width-3] || 0)
      const relief = h-(field[k-18*width-11] || 0)
      const sun = clamp(.54-y*.005 + .028*slope + .007*relief + (random()-.5)*.037)
      const opacity = ease(h/18)*(.72+.28*ease(h/34))
      day[a] = 127+137*sun
      day[a+1] = 158+100*sun
      day[a+2] = 196+53*sun
      storm[a] = 42+132*sun
      storm[a+1] = 60+137*sun
      storm[a+2] = 98+125*sun
      day[a+3] = storm[a+3] = opacity*255
      const inner = clamp(.54+direction*(i/2-width/4)/255)
      const flash = opacity*inner*clamp(.65+y/95-slope*.023)
      light[a] = 192
      light[a+1] = 221
      light[a+2] = 255
      light[a+3] = flash*255
    }
    return layers.map(({ canvas, ctx, data }) => {
      ctx.putImageData(data,0,0)
      return canvas
    })
  }

  const clouds = [bank(1), bank(-1)]
  return function drawClouds(ctx,t,x,y,flash=0) {
    if (!(t>0 && t<1)) return
    const approach = clamp(t/.61)
    const after = clamp((t-.61)/.39)
    const collision = Math.sin(Math.PI*clamp(after*3))
    const alpha = ease(t/.13)*(1-ease((after-.14)/.86))
    const dark = ease((t-.52)/.16)
    const gap = 141+690*(1-approach)*(.97+.21*approach)-66*collision+165*after*after
    ctx.save()
    const opacity = ctx.globalAlpha
    function sprite(image,cx,cy,w,h,amount) {
      if (amount<=0) return
      ctx.globalAlpha = opacity*amount
      ctx.drawImage(image,cx-w/2,cy-h/2,w,h)
    }
    for (let i=0; i<2; i++) {
      const side = i ? 1 : -1
      const [day,storm,light] = clouds[i]
      const cx = x+side*gap
      const cy = y-14 + side*(7+12*Math.sin(approach*Math.PI)) - 65*after
      const w = 380*(1-.09*collision+.53*after)
      const h = 220*(1+.17*collision-.28*after)
      sprite(day,cx,cy,w,h,alpha*(1-dark))
      sprite(storm,cx,cy,w,h,alpha*dark)
      if (after>0) {
        for (let j=0; j<5; j++) {
          const angle = (j-2)*.49
          const radius = (92+j*27)*Math.sqrt(after)
          const size = (53+78*after)*(1+.3*Math.cos(j*8))
          sprite(storm,x+side*radius*Math.cos(angle),y-12+radius*Math.sin(angle)*.36-50*after,
            size,size*.68,.24*alpha*ease(after*6))
        }
      }
      if (flash>0) {
        ctx.globalCompositeOperation='lighter'
        sprite(light,cx,cy,w,h,alpha*clamp(flash))
        ctx.globalCompositeOperation='source-over'
      }
    }
    if (after>0 && after<.42) {
      const f = after/.42
      ctx.translate(x,y)
      ctx.scale(1,.39)
      ctx.globalCompositeOperation='lighter'
      ctx.beginPath()
      ctx.arc(0,0,12+310*f*(1.65-.65*f),0,2*Math.PI)
      ctx.strokeStyle='#b4ddff'
      ctx.globalAlpha = opacity*(1-f)**2*.15
      ctx.lineWidth=23+8*f
      ctx.stroke()
      ctx.globalAlpha = opacity*(1-f)**2*.83
      ctx.lineWidth=5-3*f
      ctx.stroke()
    }
    ctx.restore()
  }
}
