// Software rasterizer for the project's indexed glTF meshes, including their
// face UVs, emissive textures, bevels, normal vectors and hidden surfaces.
const fs=require('node:fs')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const clamp=(x)=>Math.min(1,Math.max(0,x))
const palettes={
  '+':[57,144,255],U:[89,239,144],S:[65,242,220],E:[217,197,255],R:[255,179,78],S2:[42,181,255],
  C:[61,242,231],H:[180,105,255],A:[247,138,55],T:[241,84,134],G:[139,244,47],P:[111,213,255]
}
function color(key){
  const a=key.codePointAt(0)*1.74
  return palettes[key]||[0,1,2].map(i=>137+Math.cos(a+i*2.094)*116)
}
async function readGlyphs(path,keys) {
 const file=fs.readFileSync(path)
 const header=file.readUInt32LE(12)
 const data=JSON.parse(file.toString('utf8',20,20+header))
 const part=i=>{
   const view=data.bufferViews[i],o=28+header+(view.byteOffset||0)
   return file.subarray(o,o+view.byteLength)
 }
 const read=i=>{
   const a=data.accessors[i],buf=part(a.bufferView)
   const Type=a.componentType===5126?Float32Array:Uint16Array
   return new Type(buf.buffer,buf.byteOffset,buf.length/Type.BYTES_PER_ELEMENT)
 }
 const output={}
 for(const node of data.nodes){
   const key=node.extras.glyph
   if(!keys.includes(key))continue
   const face=data.meshes[node.mesh].primitives[0],attr=face.attributes
   const position=read(attr.POSITION),normal=read(attr.NORMAL),uv=read(attr.TEXCOORD_0)
   const bounds=data.accessors[attr.POSITION]
   const material=data.materials[face.material]
   async function plate(id){
     const image=await loadImage(part(data.images[data.textures[id].source].bufferView))
     const layer=createCanvas(image.width,image.height),ctx=layer.getContext('2d')
     ctx.drawImage(image,0,0)
     return ctx.getImageData(0,0,image.width,image.height)
   }
   const tex=await plate(material.pbrMetallicRoughness.baseColorTexture.index)
   const light=await plate(material.emissiveTexture.index)
   const texels=tex.data, emission=light.data
   for(let i=0;i<texels.length;i+=4)texels[i+3]=Math.max(emission[i],emission[i+1],emission[i+2])
   // Downfilter in object space before sampling each triangle. The fine lines
   // on R and the mesh on S2 otherwise shimmer as the camera approaches.
   const levels=[{tex:texels,N:tex.width}]
   while(levels.at(-1).N>=64){
     const {tex:src,N}=levels.at(-1)
     const dst=new Uint8ClampedArray(N*N)
     for(let y=0,k=0;y<N;y+=2)for(let x=0;x<N;x+=2){
       const j=(y*N+x)*4
       for(let h=j;h<j+4;h++)dst[k++]=(src[h]+src[h+4]+src[h+N*4]+src[h+N*4+4])*.25
     }
     levels.push({tex:dst,N:N>>1})
   }
   output[key]={position,normal,uv,levels,f:read(face.indices),tint:color(key),
     min:bounds.min,max:bounds.max,advance:node.extras.advance}
 }
 return output
}

class GlyphBuffer{
 constructor(width,height,meshes){
   this.w=width; this.h=height;this.r=width/1280;this.models=meshes
   this.layer=createCanvas(width,height);this.cx=this.layer.getContext('2d')
   this.image=this.cx.createImageData(width,height)
   this.depth=new Float32Array(width*height)
   this.points=new Float32Array(240000)
 }
 clear(){
   this.depth.fill(0)
   this.image.data.fill(0)
 }
 draw(o,t) {
   const {key,x,y,size,rx=0,ry=0,rz=0,z=0,shine=0,hot=0,fade=1}=o
   const mesh=this.models[key]
   if(!mesh || size<1 || fade<.005)return
   const {position:v,uv,normal:vn,levels,f,tint}=mesh
   const level=Math.floor(Math.log2(levels[0].N/(size*this.r*.88)))
   const {tex,N}=levels[Math.min(levels.length-1,Math.max(0,level))]
   const {w,h,r,depth,points:p}=this,buf=this.image.data
   const co=Math.cos(rx),so=Math.sin(rx),ca=Math.cos(ry),sa=Math.sin(ry),cb=Math.cos(rz),sb=Math.sin(rz)
   const xx=cb*ca,xy=cb*sa*so-sb*co,xz=cb*sa*co+sb*so
   const yx=sb*ca,yy=sb*sa*so+cb*co,yz=sb*sa*co-cb*so
   const zx=-sa,zy=ca*so,zz=ca*co
   const hX=-.21+.54*Math.sin(t*2.1+key.codePointAt(0)),hY=.52
   for(let j=0,i=0;j<v.length;j+=3,i+=8){
     const a=v[j],b=v[j+1],c=v[j+2],Z=size*(a*zx+b*zy+c*zz),scale=1/(1-Z/1800)
     p[i]=(x+size*scale*(a*xx+b*xy+c*xz))*r
     p[i+1]=(y-size*scale*(a*yx+b*yy+c*yz))*r
     p[i+2]=Z+z+4000
     p[i+3]=uv[j/3*2]*(N-1)
     p[i+4]=uv[j/3*2+1]*(N-1)
     const nx=vn[j]*xx+vn[j+1]*xy+vn[j+2]*xz
     const ny=vn[j]*yx+vn[j+1]*yy+vn[j+2]*yz
     const nz=vn[j]*zx+vn[j+1]*zy+vn[j+2]*zz
     p[i+5]=Math.max(0,-.32*nx+.55*ny+.77*nz)
     p[i+6]=Math.pow(clamp((hX*nx+hY*ny+nz)/Math.sqrt(1+hX*hX+hY*hY)),26)
     p[i+7]=clamp((.09-Math.abs(c))*103)
   }
   const pulse=1+.13*Math.sin(t*4+x*.025),alpha=255*clamp(fade)
   const scroll=(t*.82+x/1600)%1.6-.3
   const tr=tint[0],tg=tint[1],tb=tint[2]
   for(let k=0;k<f.length;k+=3){
     const A=f[k]*8,B=f[k+1]*8,C=f[k+2]*8
     const x0=p[A],y0=p[A+1],x1=p[B],y1=p[B+1],x2=p[C],y2=p[C+1]
     const u=x1-x0,vv=y1-y0,q=x2-x0,s=y2-y0,det=u*s-vv*q
     if(det>=-.000001)continue
     const dx=s/det,dy=-q/det,ex=-vv/det,ey=u/det
     const minx=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),maxx=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)-.5))
     const miny=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),maxy=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)-.5))
     if(maxx<minx||maxy<miny)continue
     for(let row=miny;row<=maxy;row++){
        let m=(row+.5-y0)*dy+(minx+.5-x0)*dx,n=(row+.5-y0)*ey+(minx+.5-x0)*ex
        let K=row*w+minx
        for(let col=minx;col<=maxx;col++,K++,m+=dx,n+=ex){
          if(m<-.00001||n<-.00001||m+n>1.00001)continue
          const a=1-m-n
          const d=p[A+2]*a+p[B+2]*m+p[C+2]*n
          if(d<depth[K])continue
          depth[K]=d
          const U=p[A+3]*a+p[B+3]*m+p[C+3]*n, V=p[A+4]*a+p[B+4]*m+p[C+4]*n
          const light=p[A+5]*a+p[B+5]*m+p[C+5]*n, glint=p[A+6]*a+p[B+6]*m+p[C+6]*n
          const bevel=p[A+7]*a+p[B+7]*m+p[C+7]*n
          const ix=Math.min(U|0,N-2),iy=Math.min(V|0,N-2)
          const fx=U-ix,fy=V-iy,idx=4*(iy*N+ix),below=idx+4*N
          const aa=(1-fx)*(1-fy),ab=fx*(1-fy),ba=(1-fx)*fy,bb=fx*fy
          const shineLine=Math.max(0,1-Math.abs(U/N+V/N*.23-scroll)*8)
          const emit=(aa*tex[idx+3]+ab*tex[idx+7]+ba*tex[below+3]+bb*tex[below+7])/255
          const led=(.29+shine*.94+emit*.49)*bevel+shine*(.043+.29*emit)
          const metal=(.49+light*.89+shine*.11+shineLine*.15)*(1-bevel*.49)
          const spec=glint*84+shineLine*shineLine*36+bevel*light*27
          const l=(.62+.34*shine)*emit*pulse
          const offset=K*4
          buf[offset]=(aa*tex[idx+0]+ab*tex[idx+4]+ba*tex[below+0]+bb*tex[below+4])*(metal+l)+spec+tr*led+hot*102
          buf[offset+1]=(aa*tex[idx+1]+ab*tex[idx+5]+ba*tex[below+1]+bb*tex[below+5])*(metal+l)+spec+tg*led+hot*27
          buf[offset+2]=(aa*tex[idx+2]+ab*tex[idx+6]+ba*tex[below+2]+bb*tex[below+6])*(metal+l)+spec+tb*led+hot*4
          // Melted couverture over the original relief. The leading meniscus
          // curves around each praline and catches the strip light.
          if(o.cocoa>0){
            const u=U/N,v=V/N,x=col/r
            const front=o.front===undefined?40:o.front-x+6*Math.sin(row*.057/r+u*9)
            const amount=o.cocoa*clamp(.5+front*.28)
            const rim=1/(1+front*front*.017)
            const edge=Math.min(u,1-u,v,1-v)
            const band=.52+.48*Math.cos((u*.76+v*.45+ry*.22+t*.085)*8)
            const strip=band**13
            const texture=(.48*buf[offset]+.37*buf[offset+1]+.15*buf[offset+2])/255
            const foil=clamp(2.9*texture-1.28)
            const body=(.37+.64*light+.3*edge-.25*bevel)*(.83+.32*band+.14*texture)
            const gloss=glint*90+strip*(14+26*edge)+bevel*light*55+rim*119
            const gold=foil*(o.sugar||.72)
            const shade=1-amount
            buf[offset]=buf[offset]*shade+amount*(body*124+gloss+gold*175)
            buf[offset+1]=buf[offset+1]*shade+amount*(body*53+gloss*.79+gold*135)
            buf[offset+2]=buf[offset+2]*shade+amount*(body*26+gloss*.68+gold*74)
          }
          buf[offset+3]=alpha
        }
     }
   }
 }
 finish(){
   this.cx.putImageData(this.image,0,0)
   return this.layer
 }
}
module.exports={readGlyphs,GlyphBuffer,color}
