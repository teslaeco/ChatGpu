// The funnel is a shaded, turbulent conical shell. Its axis and cross-sections
// track the helix used by the flying type. Lengths are in 1280 x 720 film units.
export function buildVortex(sheet) {
  const scaleFactor=.45, width=Math.round(1120*scaleFactor), height=Math.round(658*scaleFactor)
  const circle = Math.PI * 2
  const clamp = v => Math.max(0, Math.min(1, v))
  const smooth = x => { x = clamp(x); return x*x*(3 - 2*x) }
  const ramp = (a,b,x) => smooth((x-a)/(b-a))
  const centre = (y,t) => 640 + 65*Math.sin((1-y/570)*4 + (t-13)*1.7)
  const radius = y => 60 + 245*Math.pow(clamp(1-y/570),1.55)
  let seed = 73481
  const random = () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return seed/4294967296
  }

  // Periodic noise permits smooth advection over the seam behind the funnel.
  const noise = new Float32Array(1024*1024)
  const sine = new Float32Array(1024)
  for (let i=0;i<1024;i++) sine[i]=Math.sin(i*circle/1024)
  function makeField() {
    let amplitude=.50
    for(let n=8;n<=1024;n*=2) {
      const points=new Float32Array(n*n)
      for(let i=0;i<points.length;i++) points[i]=(random()-.5)*amplitude
      for(let y=0;y<1024;y++) {
        const v=y*n/1024, row=v|0, f=smooth(v-row)
        const a=row*n, b=((row+1)&(n-1))*n
        for(let x=0;x<1024;x++) {
          const u=x*n/1024, i=u|0, j=(i+1)&(n-1), g=smooth(u-i)
          const m=points[a+i]+g*(points[a+j]-points[a+i])
          const p=points[b+i]+g*(points[b+j]-points[b+i])
          noise[(y<<10)+x] += m+f*(p-m)
        }
      }
      amplitude *= .73
    }
  }
  const sample=(u,v)=>noise[((v&1023)<<10)+(u&1023)]
  const arc=new Float32Array(4097)
  for(let i=0;i<=4096;i++) arc[i]=Math.asin((i-2048)/2048)*1024/circle
  const axisAngle = u => arc[2048+Math.max(-2048,Math.min(2048,u*2048))|0]
  const specs=Array.from({length:980},()=>[random(),random(),random(),random()])
  let image, film, paper, field
  function init() {
    if (image) return
    makeField()
    paper=sheet(width,height)
    film=paper.getContext('2d')
    image=film.createImageData(width,height)
    field=image.data
  }

  function cone(t,growth,lift) {
    field.fill(0)
    const top=t-13
    const foot=580*growth - lift*670
    const h=Math.min(603,Math.ceil(foot+54))
    for(let j=0;j<h*scaleFactor;j++) {
      const y=j/scaleFactor
      const x0=centre(y,t)-80
      const fade=ramp(foot+42,foot-39,y)
      const spread=ramp(148,0,y)
      const toe=ramp(411,564,y)
      const r=radius(y)*(.46+.54*fade) * (.79+.21*growth)
      const reach=1.28+.27*spread+1.5*toe
      const left=Math.max(0,Math.floor(x0-r*reach)),right=Math.min(1120,Math.ceil(x0+r*reach))
      const texY=4096+1.1*y+.0019*y*y+top*85
      const spin=4096-top*177+y*.55
      const phase=4096+top*266+y*7.4+.005*y*y
      const w=1/r
      const bulge=.85+.06*sine[(y*4.35+top*222)&1023]+spread*.32
      for(let i=Math.ceil(left*scaleFactor);i<right*scaleFactor;i++) {
        const x=i/scaleFactor
        const d=(x-x0)*w, a=Math.abs(d)
        const angle=a<1.08?axisAngle(d*.821):Math.sign(d)*(177.2+(a-1.08)*254)
        const u=spin+angle
        const v=texY-angle*.55
        const cloud=sample(u,v)
        const curl=sample(2*u+23*cloud+top*36,2*v+73*cloud)
        const detail=sample(4*u-59*curl,3*v+54*curl)
        const grit=sample(7*u+35*detail,7*v+138*cloud)
        const bump=cloud+.55*curl+.25*detail+.1*grit
        const line=phase-angle*2.13+132*cloud+52*curl+16*grit
        const band=sine[line&1023]
        const threads=sine[(line*3.1+60*detail)&1023]
        const shape=bulge-a+.38*bump+.135*band+.034*threads
        const mist=toe*clamp((2.28-a)*.41+.93*curl+.59*detail+.27*grit)
        const alpha=clamp(2.5*(shape+.14)+mist*.2)+mist*.93
        if(alpha<=0)continue
        const boundary=clamp(1-a)
        const glow=clamp((1-boundary)*1.2-.28*d)
        const cloudLight=sample(u+3,v-10)+.47*sample(2*u+8,2*v-18)
        const shade=.15-.145*d+.32*glow*glow + .12*band + .05*threads +
          .50*bump + .35*(bump-cloudLight) + .075*detail + .05*grit
        const rim=ramp(.28,-.09,shape)*.32
        const lum=clamp(shade+rim+mist*.5+toe*.08)
        const k=(j*width+i)*4
        field[k]=3+204*lum*lum
        field[k+1]=14+174*lum+26*lum*lum
        field[k+2]=25+209*lum
        field[k+3]=255*fade*clamp(alpha)*ramp(reach,reach-.12,a)*ramp(594,539,y)
      }
    }
    // A shallow elliptical ocean footprint, with a foamy moving rim.
    const bx=centre(568,t)-80
    const scale=ramp(.76,1,growth)*ramp(.22,0,lift)
    if(scale>0) for(let j=Math.floor(492*scaleFactor);j<height;j++) {
      const y=j/scaleFactor
      const dy=(y-571)*4.5
      for(let i=Math.max(0,(bx-399)*scaleFactor|0);i<Math.min(1120,bx+399)*scaleFactor;i++) {
        const x=i/scaleFactor
        const dx=x-bx
        const r=Math.sqrt(dx*dx+dy*dy)
        const a=sample(x-top*78,y*5+top*65)
        const f=sample(x*2+top*53,y*15+top*11)
        const n=sample(x*5+f*21,y*42+a*31)
        const crinkle=sample(x*11,y*71+top*45)
        const stripe=2*Math.abs(((r*.0098+a*.24+f*.14-top*.69+4)%1)-.5)
        const foam=clamp(.58+.47*stripe+.71*a+1.32*f+1.45*n+crinkle)
        const amount=scale*clamp((303-r)/167+.43*f+.41*a)*ramp(12,101,r)*ramp(371,299,r)
        const k=(j*width+i)*4
        const opacity=amount*(.24+.74*foam)
        const l=(.4+.53*foam+.17*f)*foam
        if(y<565&&field[k+3]>99)continue
        field[k]=field[k]*(1-opacity)+opacity*(3+200*l)
        field[k+1]=field[k+1]*(1-opacity)+opacity*(55+177*l)
        field[k+2]=field[k+2]*(1-opacity)+opacity*(71+178*l)
        field[k+3]=Math.max(field[k+3],230*opacity)
      }
    }
    film.putImageData(image,0,0)
  }

  function traces(c,t,growth,lift,front) {
    const T=t-13
    const strength=ramp(.74,1,growth)*ramp(.6,0,lift)
    c.globalAlpha*=strength
    for(let i=0;i<32;i++) {
      const [a,b,d,e]=specs[i]
      const phi=a*circle + T*(1.7+.85*b)
      const y=(((d-T*.113+2)%1)*595)
      const r=radius(y)*(1.04+.45*b)
      if((Math.cos(phi)>0)!==front)continue
      c.beginPath()
      for(let k=0;k<18;k++) {
        const A=phi-k*.046
        const Y=y+k*(1.25+b*1.1)+r*.066*Math.cos(A)+4*Math.sin(A*3+t)
        const X=centre(Y,t)+r*Math.sin(A)
        if(k)c.lineTo(X,Y)
        else c.moveTo(X,Y)
      }
      c.lineWidth=.5+e*1.05
      c.strokeStyle=front?'rgba(187,244,255,.24)':'rgba(190,220,232,.14)'
      c.stroke()
    }
    c.fillStyle=front?'rgba(186,247,255,.73)':'rgba(110,191,220,.74)'
    for(const [a,b,d,e] of specs) {
      const q=(a+T*(.71+b*.58)+2)%1
      const p=circle*d+T*(1.89+.86*b)
      const s=Math.sin(p), k=Math.cos(p)
      if((k>0)!==front)continue
      const r=53+q*(82+177*e)
      const y=570+r*.18*k-4*q*(1-q)*(21+107*b*b)-lift*620
      const x=centre(y,t)+r*s
      const w=(.59+e*1.88)*(1-q)*ramp(0,.075,q)
      c.fillRect(x,y,w*2.1,w)
    }
  }
  return (ctx,t,layer)=>{
    if(t<=12.3||t>=19.1)return
    const growth=ramp(12.3,13.4,t), lift=ramp(17.75,19.1,t)
    const front=layer==='front'
    ctx.save()
    ctx.globalAlpha*=ramp(12.3,12.77,t)*(1-lift)
    if(!front) {
      init()
      cone(t,growth,lift)
      ctx.imageSmoothingEnabled=true
      ctx.drawImage(paper,80,0,1120,658)
    }
    traces(ctx,t,growth,lift,front)
    ctx.restore()
  }
}
