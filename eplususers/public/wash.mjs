// The advancing face is shared with the flame cutoff. Coordinates are in the
// 1280 × 720 stage, independent of the display resolution or playback speed.
export function makeWave() {
  let seed = 0x23c00de
  function random() {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
  const clamp = v => Math.min(1, Math.max(0, v))
  const ease = v => { v = clamp(v); return v*v*(3-2*v) }
  const spray = Array.from({length: 880}, () => ({
    phase: random(), lifetime: .065+.26*random(), spread: random(),
    reach: random(), speed: random(), size: .65+3.6*random()**3
  }))

  // Periodic billows. Build a tile once and advect it at different scales
  // rather than evaluating multiple octaves of noise per frame per pixel.
  const side = 128
  const tile = new Float32Array(side*side)
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y)
    const a = (iy & 127) << 7, b = ((iy+1) & 127) << 7
    const left = ix & 127, right = (ix+1) & 127
    const u = x-ix, v = y-iy
    return (tile[a+left]*(1-u)+tile[a+right]*u)*(1-v)
         + (tile[b+left]*(1-u)+tile[b+right]*u)*v
  }
  const mobile=typeof matchMedia==='function' && matchMedia('(max-width: 760px)').matches
  const width=mobile ? 234 : 352, height=mobile ? 144 : 220
  let sheet, surface, frame
  function prepare() {
    const lattice=new Float32Array(tile.length)
    for (let n=4, amp=.67; n<=128; n*=2, amp*=.68) {
      for (let k=0;k<n*n;k++) lattice[k]=2*random()-1
      for (let j=0;j<side;j++) {
        const y=j*n/side, row=y|0
        const a=row*n, b=((row+1)%n)*n, v=ease(y-row)
        for (let i=0;i<side;i++) {
          const x=i*n/side, l=x|0, r=(l+1)%n, u=ease(x-l)
          tile[(j<<7)+i]+=amp*((lattice[a+l]*(1-u)+lattice[a+r]*u)*(1-v)
            +(lattice[b+l]*(1-u)+lattice[b+r]*u)*v)
        }
      }
    }
    sheet=typeof OffscreenCanvas==='function' ? new OffscreenCanvas(width,height) : document.createElement('canvas')
    sheet.width=width
    sheet.height=height
    surface=sheet.getContext('2d')
    frame=surface.createImageData(width,height)
  }
  // Leave the main animation loop free of one-time setup when supported.
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => { if (!sheet) prepare() })
  }
  function heightAt(t) {
    const peak = (t-.44)/.077
    return 116+37*Math.sin(13*t+2)-81*Math.exp(-peak*peak)+460*ease((t-.71)/.29)
  }
  function crest(d, rise) {
    const x=d-157
    return rise + (x<0 ? .0049*x*x : 780*x*x/(191000+x*x))
  }

  return (ctx,t) => {
    if (!(t>0 && t<1)) return
    if (!sheet) prepare()
    const head=1280*(-.20+1.50*Math.min(1,t/.8))
    const fade=ease(t/.11)*ease((1-t)/.17)
    const rise=heightAt(t)
    const pixels=frame.data
    const span=1160, reach=90
    // Local coordinates d behind the front, h below the overturning lip.
    // A fast, thin sheet runs ahead of the mass of the breaker at the base.
    // Crop the buffer to the visible area before the expensive water pass.
    const left=head+reach-span
    const start=Math.max(0,Math.floor(-left*width/span)-1)
    const end=Math.min(width,Math.ceil((1280-left)*width/span)+1)
    for (let i=start; i<end; i++) {
      const d=span*(1-(i+.5)/width)-reach
      const top=crest(d,rise)+11*Math.sin(.031*d+13*t)
      const tail=ease((1030-d)/412)
      for(let j=0;j<height;j++) {
        const y=720*(j+.5)/height
        const h=y-top
        const k=4*(j*width+i)
        if (h< -82 || d< -70 || d>1030) { pixels[k+3]=0; continue }
        const curl=clamp((y-rise-130)/295)
        const edge=d-82*curl*(1-curl)*4+31*ease((y-405)/236)
        const a=noise(.205*d+66*t,.32*y-132*t)
        const b=noise(.65*d+140*t+9*a,.74*y-178*t+7*a)
        const c=noise(2.85*d+409*t+11*b,2.64*y-373*t+7*a)
        const boundary=Math.min(h,edge*1.3)+28*a+12*b+7*c
        if (boundary < -46) { pixels[k+3]=0; continue }
        const water=ease((boundary+13)/24)
        const flow=d+.28*h-.00051*h*h+7*a+3*b
        const streak=noise(1.63*flow+53*t,.19*h-99*t)
        const sun=clamp(1-h/560+.19*streak+.16*a+.063*c)
        const spec=clamp(.41*streak+.3*b+.23*c+.11)
        const boil=65+39*a+20*b+19*c+22*streak
        const foam=clamp(.38+(boil-boundary)/75+.32*b+.25*c)
        const light=clamp(.79+.22*a+.16*b+.19*c+.14*streak)
        const froth=foam*(.84+.16*light)
        const glint=spec*spec*79
        pixels[k]=(6+21*sun+glint)*(1-froth)+froth*(45+216*light)
        pixels[k+1]=(60+155*sun+glint)*(1-froth)+froth*(145+120*light)
        pixels[k+2]=(142+88*sun+glint)*(1-froth)+froth*(183+85*light)
        const haze=ease((boundary+47)/50)*(.32+.19*b)
        pixels[k+3]=255*tail*(water*(.54+.19*sun+.17*foam+.09*spec)+(1-water)*haze)
      }
    }
    if(end>start) surface.putImageData(frame,0,0,start,0,end-start,height)
    ctx.save()
    ctx.globalAlpha*=fade
    ctx.imageSmoothingEnabled=true
    if(end>start) ctx.drawImage(sheet,start,0,end-start,height,left+start*span/width,0,(end-start)*span/width,720)

    // Crest spray, impact splashes and draining droplets. Evaluate the
    // trajectory at the playhead so seeking or pausing cannot leave trails.
    for (let band=0;band<3;band++) {
      ctx.beginPath()
      for(let i=band; i<spray.length; i+=3) {
        const p=spray[i]
        const age=(p.phase+t/p.lifetime)%1
        const dt=age*p.lifetime
        const born=t-dt
        if(born<0) continue
        const launch=1280*(-.20+1.50*Math.min(1,born/.8))
        let x,y
        if (i<428) {
          const d=p.spread*439-18
          x=launch-d+(1500+1460*p.speed)*dt
          y=crest(d,heightAt(born))+dt*(5400*dt-1850*p.reach)
        } else if (i<710) {
          x=launch-73*p.spread+dt*(1230+1910*p.reach)
          y=526+188*p.spread+dt*(5940*dt-1930*p.speed)
        } else {
          x=launch-625*p.spread+dt*460
          y=307+178*p.speed+dt*(305+3310*dt)
        }
        if (x<0 || x>1280 || y<0 || y>720) continue
        const r=p.size*(1-age*age)*ease(age*11)
        ctx.moveTo(x+r,y)
        ctx.arc(x,y,r,0,2*Math.PI)
      }
      ctx.fillStyle=['#c6f9ff85','#edffffed','#85dfefbf'][band]
      ctx.fill()
    }
    ctx.restore()
  }
}
