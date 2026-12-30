// Volumetric cumulus. Integrate the light field once per formation; the camera can
// then move between three depth planes without marching a ray on every frame.
export function buildClouds(sheet) {
  const sat = x => Math.min(1, Math.max(0, x))
  function ease(a,b,x) {
    const u = sat((x-a)/(b-a))
    return u*u*(3-2*u)
  }
  let seed = 16393
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return seed / 4294967296
  }
  const noise = new Float32Array(64**3)
  for(let k=0;k<noise.length;k++)noise[k]=random()-.5
  function lattice(x,y,z) {
    const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z)
    x-=X;y-=Y;z-=Z
    x*=x*(3-2*x);y*=y*(3-2*y);z*=z*(3-2*z)
    const i=X&63, j=(X+1)&63, l=(Y&63)<<6, m=((Y+1)&63)<<6
    const a=(Z&63)<<12,b=((Z+1)&63)<<12
    return ((noise[a+l+i]*(1-x)+noise[a+l+j]*x)*(1-y)+(noise[a+m+i]*(1-x)+noise[a+m+j]*x)*y)*(1-z)
         + ((noise[b+l+i]*(1-x)+noise[b+l+j]*x)*(1-y)+(noise[b+m+i]*(1-x)+noise[b+m+j]*x)*y)*z
  }

  function volume(variant,W,H,D) {
    const area=W*H, unit=W/512, dz=W*.50/D
    const density=new Float32Array(area*D)
    // The signed distance approximation is the union of recursively smaller cells.
    function lobe(x,y,z,r,ratio,level) {
      const sx=x*unit,sy=y*unit,sz=(z+39)*unit
      const width=r*unit, height=width*ratio
      const left=Math.max(0,Math.floor(sx-1.32*width)),right=Math.min(W,Math.ceil(sx+1.32*width))
      const top=Math.max(0,Math.floor(sy-1.32*height)),bottom=Math.min(H,Math.ceil(sy+1.32*height))
      const z0=Math.max(0,Math.floor((sz-1.32*width)/dz)),z1=Math.min(D,Math.ceil((sz+1.32*width)/dz))
      for(let a=z0;a<z1;a++){
        const section=1.68-((a*dz-sz)/width)**2
        for(let b=top;b<bottom;b++){
          const slice=section-((b-sy)/height)**2
          if(slice<=0)continue
          let p=a*area+b*W+left
          for(let c=left;c<right;c++,p++){
            const d=(slice-((c-sx)/width)**2)
            if(d>0)density[p]=Math.max(density[p],d*(.19+.81*Math.min(1,r/54)))
          }
        }
      }
      if(!level)return
      for(let k=0;k<10;k++){
        const phi=(k+random())*.62832,lat=random()*1.98-1
        const a=Math.sqrt(1-lat*lat)*.85*r
        const r1=(.29+.31*random())*r
        lobe(x+a*Math.cos(phi),y+a*Math.sin(phi)*ratio,z+lat*r*.83,r1,ratio*.4+.44+.26*random(),level-1)
      }
    }
    const shape = variant===0
      ? [[99,197,106,63,.64],[171,151,112,73,.94],[247,112,108,78,.91],[324,158,118,74,.85],[395,193,117,64,.64],[250,205,85,105,.51],[157,212,95,78,.5]]
      : [[100,202,115,63,.6],[177,179,120,78,.81],[241,134,114,80,.91],[320,123,123,71,.89],[385,178,100,68,.9],[287,201,86,96,.53],[188,208,75,62,.6]]
    for(const cell of shape)lobe(...cell,2)
    const ox=variant*23.11
    for(let z=0;z<D;z++){
      const zz=z*dz/unit-39
      let k=z*area
      for(let y=0;y<H;y++){
        const yy=y/unit
        const base=ease(290,223,yy)*ease(0,26,yy)
        for(let x=0;x<W;x++,k++){
          const f=density[k]
          if(f<.12){density[k]=0;continue}
          const X=x/unit+ox+.22*zz,Y=yy+.25*x/unit,Z=zz-.25*yy
          let d=f-.75+1.15*lattice(X*.029,Y*.029,Z*.029)
          d+=.59*lattice(X*.062+2,Y*.062,Z*.062)
          d+=.34*lattice(X*.133,Y*.133+8,Z*.133)
          d+=.21*lattice(X*.28,Y*.28,Z*.28)
          d+=.13*lattice(X*.55,Y*.55,Z*.55+3)
          density[k]=ease(-.075,.49,d)*base*ease(0,40,x/unit)*ease(512,472,x/unit)
        }
      }
    }
    // Propagate sunlight obliquely into the volume, then composite toward
    // the camera by Beer–Lambert extinction along the viewing direction.
    const field=new Float32Array(area*D)
    const side=variant?-1:1, sx=.76, sz=.45/dz
    for(let z=1;z<D;z++){
      for(let y=1;y<H;y++){
        let k=z*area+y*W+1
        for(let x=1;x<W-1;x++,k++){
          const a=k-W,b=a-area
          field[k]=density[k]/unit+(field[a]*(1-sx)+field[a+side]*sx)*(1-sz)+(field[b]*(1-sx)+field[b+side]*sx)*sz
        }
      }
    }
    const tau=new Float32Array(area),lum=new Float32Array(area)
    for(let z=0;z<D;z++){
      const off=z*area
      for(let i=0;i<area;i++){
        const k=off+i
        if(!density[k]||tau[i]>.9998)continue
        const amount=(1-tau[i])*(1-Math.exp(-.139*(dz/unit)*density[k]))
        const depth=field[k]
        lum[i]+=amount*(.67*Math.exp(-.095*depth)+.53*Math.exp(-.017*depth))
        tau[i]+=amount
      }
    }
    function plate(storm) {
      const image=sheet(W,H),c=image.getContext('2d'),data=c.createImageData(W,H),p=data.data
      for(let i=0;i<area;i++) {
        if(!tau[i])continue
        const y=Math.floor(i/W)/H
        const l=Math.min(1.15,lum[i]/tau[i]+.19*(.49-y)+(random()-.5)*.021)
        if(storm) {
          p[i*4]=18+l*130
          p[i*4+1]=33+l*146
          p[i*4+2]=61+l*156
        } else {
          p[i*4]=89+l*181
          p[i*4+1]=119+l*141
          p[i*4+2]=161+l*91
        }
        p[i*4+3]=Math.round(255*tau[i])
      }
      c.putImageData(data,0,0)
      return image
    }
    return [plate(false),plate(true)]
  }
  const banks=[volume(0,568,334,63),volume(1,568,334,63)]
  return function draw(ctx,t,layer) {
    if(t<0||t>=9.4)return
    ctx.save()
    const opacity=ctx.globalAlpha
    function bank(i,cx,cy,w,h,storm,a,angle=0){
      if(a<=.001)return
      const [bright,dark]=banks[i]
      ctx.save()
      ctx.translate(cx,cy)
      if(angle)ctx.rotate(angle)
      if(storm<1){
        ctx.globalAlpha=opacity*a
        ctx.drawImage(bright,-w/2,-h/2,w,h)
      }
      if(storm>0){
        ctx.globalAlpha=opacity*a*storm
        ctx.drawImage(dark,-w/2,-h/2,w,h)
      }
      ctx.restore()
    }
    const strike=Math.exp(-(((t-6.55)*8.3)**2))
    const move=Math.min(6.35,t)/6.35
    const spread=ease(6.35,9.4,t)
    const collide=ease(6.19,6.55,t)*ease(7.08,6.55,t)
    const storm=ease(3.4,6.18,t)
    const fog=ease(3.03,4.44,t)*ease(6.18,5.36,t)
    const flight=(t-4.95)
    if(layer==='back'&&fog<1){
      for(let i=0;i<2;i++){
        const side=i?1:-1
        const drift=i ? 237 : 256
        const accel=i ? 67 : 205
        const cx=(i?1280:0)-side*(drift*ease(-1,4.73,t)+accel*ease(5.08,6.59,t)) + side*(spread*362-collide*82)
        const cy=146+side*(16-13*move)-31*Math.sin(move*Math.PI)-104*spread
        const s=1+.14*move+.65*spread
        const fade=1-ease(7.45,9.4,t)
        bank(i,cx+side*36,cy-51,608*s,304*s,storm,.60*fade,side*.045)
        bank(i,cx,cy,(540-40*collide)*s,(299+47*collide)*s,storm,fade,-side*(.05+.075*move))
        bank(1-i,cx-side*(76+37*move),cy+53,305*s,153*s,storm,.88*fade,.03*side)
      }
      if(t>2.6&&t<5.96){
        bank(1,735-80*fog,460-60*fog,100+1130*fog,55+720*fog,.4,ease(2.6,3.21,t)*ease(5.96,5.42,t))
      }
    }else if(layer==='front'){
      if(t>=3.03&&t<=6.18) {
        const d=ease(3.6,4.435,t)*ease(6.05,5.36,t)
        const a=ease(3.03,3.7,t)*ease(6.18,5.78,t)
        const w=140+1780*fog
        const x=734-94*fog
        const y=440-95*fog
        if(d>.002){
          const grad=ctx.createLinearGradient(0,0,0,720)
          grad.addColorStop(0,'#bbd3ed')
          grad.addColorStop(1,'#1b3658')
          ctx.fillStyle=grad;ctx.globalAlpha=d*opacity;ctx.fillRect(0,0,1280,720)
        }
        bank(0,x-flight*64,y-30*fog,w,w*.64,.49+.32*storm,a,-.08)
        if(d>.01)bank(1,x+120*flight,y-w*.28,w*1.45,w*.55,.95,.64*d,.19)
        const lens=ease(3.35,4.64,t)*ease(6.02,5.29,t)
        bank(1,x+w*.34+flight*160,y+w*.08,w*(.55+.25*lens),w*(.37+.21*lens),.66+.26*storm,a*lens,-.17)
        bank(0,x-w*.36-flight*220,y+w*.17,w*(.45+.34*lens),w*(.38+.2*lens),.47+.38*storm,a*lens,.12)
        bank(1,x+w*.08-flight*230,y+w*.26,w*.83,w*(.42+.1*lens),.98,a*lens*.87,.08)
      }
      if(strike>.002){
        const light=ctx.createRadialGradient(730,163,12,730,163,340)
        light.addColorStop(0,'#e1f7ff')
        light.addColorStop(.25,'#84caffbf')
        light.addColorStop(1,'#4ba4ff00')
        ctx.globalAlpha=opacity*strike
        ctx.globalCompositeOperation='lighter'
        ctx.fillStyle=light
        ctx.fillRect(382,0,696,510)
      }
    }
    ctx.restore()
  }
}
