// Indexed glyphs use the local type3d GLB format. Keep texture data in the
// browser and use the same surface for both drawing and the exported mesh.
export function canvas(w,h=w) {
  const c=document.createElement('canvas')
  c.width=w
  c.height=h
  return c
}
const cache=new Map()
const galleryFile='../../eplususers/type3d/alphabet.glb'
let galleryIndex
export function resource(path) {
  // A range probe may already be receiving the whole file on a static host.
  if(path===galleryFile && galleryIndex && !cache.has(path))
    return galleryIndex.then(()=>wholeFile(path))
  return wholeFile(path)
}
function wholeFile(path) {
  if (!cache.has(path)) {
    const url=globalThis.embedded?.[path] || path
    cache.set(path,fetch(url).then(r=>{
      if(!r.ok) throw Error('Nie udało się pobrać pliku '+path)
      return r.blob()
    }).catch(e=>{cache.delete(path);throw e}))
  }
  return cache.get(path)
}

// The local type3d writer packs each glyph into consecutive, aligned views.
// Both complete GLBs and partial responses use this same decoder.
function glyphLayout(doc,node){
  const {attributes:a,indices,material}=doc.meshes[node.mesh].primitives[0]
  const {min,max}=doc.accessors[a.POSITION]
  const mat=doc.materials?.[material]?.pbrMetallicRoughness
  const map=mat?.baseColorTexture
  const png=map ? doc.images[doc.textures[map.index].source].bufferView : null
  const fields={position:a.POSITION,normal:a.NORMAL,uv:a.TEXCOORD_0,indices}
  const views=Object.values(fields).map(i=>doc.bufferViews[doc.accessors[i].bufferView])
  if(png!==null)views.push(doc.bufferViews[png])
  return {
    start:Math.min(...views.map(v=>v.byteOffset||0)),
    end:Math.max(...views.map(v=>(v.byteOffset||0)+v.byteLength)),
    read(bytes,offset){
      function view(index,Type){
        const v=doc.bufferViews[index]
        return new Type(bytes,offset+(v.byteOffset||0),v.byteLength/Type.BYTES_PER_ELEMENT)
      }
      const mesh={min,max,advance:node.extras.advance,metal:mat?.metallicFactor,
        rough:mat?.roughnessFactor,png:png===null?null:view(png,Uint8Array)}
      for(const [field,i] of Object.entries(fields)){
        const acc=doc.accessors[i]
        mesh[field]=view(acc.bufferView,acc.componentType===5126?Float32Array:Uint16Array)
      }
      return mesh
    }
  }
}
function geometryHeader(bytes){
  const header=new DataView(bytes)
  const size=header.getUint32(12,true)
  if(header.getUint32(0,true)!==0x46546c67 || header.getUint32(4,true)!==2 ||
     header.getUint32(16,true)!==0x4e4f534a || size+28>header.getUint32(8,true))
    throw Error('Nieprawidłowy plik GLB.')
  return size
}
function geometryDocument(bytes,size){
  return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,size)))
}
const fonts=new Map()
export async function loadGeometry(file) {
  if(!fonts.has(file)){
    const pending=resource(file).then(blob=>blob.arrayBuffer()).then(bytes=>{
      const size=geometryHeader(bytes),doc=geometryDocument(bytes,size)
      return new Map(doc.nodes.map(node=>[
        node.extras.glyph,glyphLayout(doc,node).read(bytes,size+28)
      ]))
    }).catch(e=>{fonts.delete(file);cache.delete(file);throw e})
    fonts.set(file,pending)
  }
  return fonts.get(file)
}

// The end offset is exclusive, unlike the inclusive HTTP Range syntax.
async function galleryRange(start,end){
  const r=await fetch(galleryFile,{headers:{Range:'bytes='+start+'-'+(end-1)}})
  if(r.status===200){
    if(!cache.has(galleryFile)){
      cache.set(galleryFile,r.blob().catch(e=>{cache.delete(galleryFile);throw e}))
      await cache.get(galleryFile)
    }else await r.body?.cancel()
    return null
  }
  if(r.status===416)return null
  if(r.status!==206)throw Error('Nie udało się pobrać modelu 3D.')
  const range=r.headers.get('Content-Range')
  const bytes=await r.arrayBuffer()
  if(bytes.byteLength!==end-start || (range && !range.startsWith('bytes '+start+'-'+(end-1)+'/')))
    throw Error('Niepełne dane modelu 3D.')
  return bytes
}
async function galleryHeader(){
  // One request normally covers the directory, even if the file is regenerated.
  let head=await galleryRange(0,192*1024)
  if(!head)return null
  const size=geometryHeader(head)
  if(size+20>head.byteLength){
    const tail=await galleryRange(head.byteLength,size+20)
    if(!tail)return null
    head=await new Blob([head,tail]).arrayBuffer()
  }
  const doc=geometryDocument(head,size)
  return {offset:size+28,layouts:new Map(doc.nodes.map(node=>[node.extras.glyph,glyphLayout(doc,node)]))}
}
async function galleryMesh(key){
  if(!cache.has(galleryFile) && !globalThis.embedded?.[galleryFile]){
    galleryIndex??=galleryHeader().catch(e=>{galleryIndex=undefined;throw e})
    const index=await galleryIndex
    if(index && !cache.has(galleryFile)){
      const layout=index.layouts.get(key)
      if(!layout)throw Error('Nie znaleziono wybranego znaku.')
      const data=await galleryRange(index.offset+layout.start,index.offset+layout.end)
      if(data)return layout.read(data,-layout.start)
    }
  }
  const mesh=(await loadGeometry(galleryFile)).get(key)
  if(!mesh)throw Error('Nie znaleziono wybranego znaku.')
  // Keep decoded canvases off the persistent full-font map.
  return {...mesh}
}

const galleryRecent=new Map(), galleryPending=new Map()
export async function galleryGlyph(key){
  if(galleryRecent.has(key)){
    const result=galleryRecent.get(key)
    galleryRecent.delete(key)
    galleryRecent.set(key,result)
    return result
  }
  if(!galleryPending.has(key)){
    const pending=galleryMesh(key).then(async mesh=>{
      const result={mesh,source:await materialOf(mesh)}
      galleryRecent.set(key,result)
      if(galleryRecent.size>6)galleryRecent.delete(galleryRecent.keys().next().value)
      return result
    }).finally(()=>galleryPending.delete(key))
    galleryPending.set(key,pending)
  }
  return galleryPending.get(key)
}
export function surface(c,metal,rough) {
  const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  return {canvas:c,metal,rough,data}
}
export async function texture(blob,metal=.32,rough=.32) {
  const image=await createImageBitmap(blob)
  const n=Math.min(1024,Math.max(image.width,image.height))
  const c=canvas(n),ctx=c.getContext('2d')
  const d=Math.min(image.width,image.height)
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,n,n)
  ctx.drawImage(image,(image.width-d)/2,(image.height-d)/2,d,d,0,0,n,n)
  image.close()
  return surface(c,metal,rough)
}
export async function materialOf(mesh) {
  if(!mesh.coating) mesh.coating=texture(new Blob([mesh.png],{type:'image/png'}),mesh.metal,mesh.rough)
  return mesh.coating
}
export function foil(hex,finish){
  const rgb=hex.match(/[a-f\d]{2}/ig).map(v=>parseInt(v,16))
  const metal=finish==='foil'
  const c=canvas(512),ctx=c.getContext('2d'),pic=ctx.createImageData(512,512)
  let seed=325
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(let y=0;y<512;y++){
    const brushing=rand()-.5
    for(let x=0;x<512;x++){
      const i=4*(y*512+x), t=(y+x*.23)/512
      const wave=Math.cos(t*11-3)+.4*Math.sin(t*17)
      const gr=rand()+rand()-1
      const amt=metal?.78+wave*.145+brushing*.07+gr*.09:.94+gr*.06
      const gleam=metal?Math.max(0,Math.sin(t*17-1))**9*.44+Math.max(0,wave)*.23:0
      for(let k=0;k<3;k++)pic.data[i+k]=rgb[k]*amt+gleam*(255-rgb[k]*.62)
      pic.data[i+3]=255
    }
  }
  ctx.putImageData(pic,0,0)
  return surface(c,metal?.76:.06,metal?.27:.54)
}

// Orthographic relief for lettering, perspective-free rotation for the gallery.
// Screen Y points down. Body colour and the light on the rounded bevel use
// separate terms so that the hand-drawn artwork remains legible.
export function raster(items,width,height,turn=null){
  const layer=canvas(width,height),ctx=layer.getContext('2d')
  const pic=ctx.createImageData(width,height),out=pic.data
  const zBuffer=new Float32Array(width*height)
  let verts=new Float32Array(0)
  const yaw=turn?.yaw || 0,pitch=turn?.pitch || 0
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  for(const {mesh,source,x,y,size,depth} of items){
    const {position,normal,uv,indices}=mesh
    const {data,metal,canvas:tex}=source
    const N=tex.width,scale=size*width
    if(verts.length<position.length*3)verts=new Float32Array(position.length*3)
    const v=verts
    for(let i=0,j=0,k=0;i<position.length;i+=3,j+=2,k+=9){
      const X=position[i],Y=position[i+1],Z=position[i+2]*depth
      const z=Z*cy-X*sy
      const rise=turn?0:.09*depth-Z
      v[k]=width*x+scale*(X*cy+Z*sy+.31*rise)
      v[k+1]=width*y-scale*(Y*cp-z*sp-.46*rise)
      v[k+2]=10+(Y*sp+z*cp)*size
      v[k+3]=Math.max(0,Math.min(1,uv[j]))*(N-1)
      v[k+4]=Math.max(0,Math.min(1,uv[j+1]))*(N-1)
      const a=normal[i],b=normal[i+1],c=normal[i+2]/depth,norm=1/Math.hypot(a,b,c)
      const nx=(a*cy+c*sy)*norm,ny=(b*cp-(c*cy-a*sy)*sp)*norm
      const nz=(b*sp+(c*cy-a*sy)*cp)*norm
      const front=Math.abs(normal[i+2])
      const dot=Math.max(0,-.51*nx+.65*ny+.56*nz)
      const rim=Math.max(0,.72*nx-.49*ny+.48*nz)
      v[k+5]=.27+.71*front+.07*metal+.57*dot*(1-front)
      v[k+6]=(1-front**5)*((dot**5)*.96+(rim**5)*.88+.08)
      v[k+7]=Math.max(0,Math.min(1,1-Math.abs(Math.abs(position[i+2])-.09)*105))
      v[k+8]=Math.max(0,-.32*nx+.35*ny+.88*nz)**25
    }
    for(let t=0;t<indices.length;t+=3){
      const a=indices[t]*9,b=indices[t+1]*9,c=indices[t+2]*9
      const x0=v[a],y0=v[a+1],x1=v[b],y1=v[b+1],x2=v[c],y2=v[c+1]
      const u=x1-x0,s=y1-y0,q=x2-x0,r=y2-y0,det=u*r-s*q
      if(det>=-1e-7)continue
      const mx=r/det,my=-q/det,nx=-s/det,ny=u/det
      const left=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),right=Math.min(width-1,Math.floor(Math.max(x0,x1,x2)-.5))
      const top=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),bottom=Math.min(height-1,Math.floor(Math.max(y0,y1,y2)-.5))
      for(let row=top;row<=bottom;row++){
        let m=(row+.5-y0)*my+(left+.5-x0)*mx,n=(row+.5-y0)*ny+(left+.5-x0)*nx
        let pixel=row*width+left
        for(let col=left;col<=right;col++,pixel++,m+=mx,n+=nx){
          if(m<-.00001||n<-.00001||m+n>1.00001)continue
          const f=1-m-n
          const z=v[a+2]*f+v[b+2]*m+v[c+2]*n
          if(z<zBuffer[pixel])continue
          zBuffer[pixel]=z
          const U=v[a+3]*f+v[b+3]*m+v[c+3]*n,V=v[a+4]*f+v[b+4]*m+v[c+4]*n
          const p=4*(Math.round(V)*N+Math.round(U))
          const diffuse=v[a+5]*f+v[b+5]*m+v[c+5]*n
          const edge=v[a+6]*f+v[b+6]*m+v[c+6]*n
          const highlight=v[a+8]*f+v[b+8]*m+v[c+8]*n
          const face=v[a+7]*f+v[b+7]*m+v[c+7]*n
          const shine=255*(edge*(1+metal*.53)+highlight*.46)
          const factor=diffuse*(.74+face*.26)
          for(let i=0;i<3;i++)out[4*pixel+i]=data[p+i]*factor+shine
          out[4*pixel+3]=255
        }
      }
    }
  }
  ctx.putImageData(pic,0,0)
  return layer
}
