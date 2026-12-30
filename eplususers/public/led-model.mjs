// The static, indexed primitives and embedded PNGs written by type3d/glb.py.
// No scene graph, camera or network requests are needed for this alphabet.
const vertexSource = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 tint;
layout(location=3) in vec2 texcoord;
uniform vec4 placement, turn, bounds;
out vec2 uv, scene;
out vec3 alloy, n;
out float depth;
vec3 rotate(vec3 p) {
  p.xz = mat2(turn.y, -turn.x, turn.x, turn.y) * p.xz;
  p.yz = mat2(turn.w, turn.z, -turn.z, turn.w) * p.yz;
  return p;
}
void main() {
  uv = texcoord;
  scene = (point.xy - bounds.xy) * bounds.zw;
  n = rotate(normal);
  depth = point.z;
  alloy = tint;
  vec3 p = rotate(point);
  float w = 1. - .085*p.z;
  gl_Position = vec4(placement.xy*w + placement.zw*p.xy, -p.z, w);
}`

const fragmentSource = `#version 300 es
precision highp float;
in vec2 uv, scene;
in vec3 alloy, n;
in float depth;
uniform sampler2D plate, sky;
uniform float clock, showScene;
out vec4 color;
void main() {
  vec4 print = texture(plate, uv);
  vec3 N = normalize(n);
  vec3 sun = normalize(vec3(-.38, .51, .84));
  float diffuse = max(dot(N, sun), 0.);
  float gloss = pow(max(dot(N,normalize(sun+vec3(0.,0.,1.))),0.),64.);
  float pulse = 1. + .23*sin(3.4*clock - 7.*uv.x + 3.*uv.y);
  float led = print.a*pulse;
  // Wider mip levels scatter a little of the LED energy onto nearby metal.
  float bloom = .7*textureLod(plate,uv,3.6).a + .65*textureLod(plate,uv,5.0).a;
  vec3 base = pow(print.rgb,vec3(.86)) * alloy * (.64 + .75*diffuse);
  vec3 metal = vec3(.075,.105,.19) * (.4 + diffuse);
  vec3 face = mix(metal, base, .22+.78*abs(N.z)) + vec3(.58,.82,1.)*gloss*.21;
  face += vec3(.24,.58,1.)*bloom*pulse;
  float front = smoothstep(.085, .08995, depth);
  if (showScene > .5) {
    vec3 view = texture(sky, scene).rgb;
    // Keep the bevel exposed, preserving a live perimeter around the video.
    face = mix(face, view*(.98+.1*diffuse), front);
    led *= 1.-.94*front;
  }
  float edge = (1.-front)*smoothstep(.059,.079,depth);
  vec3 rim = mix(vec3(.33,.78,1.),vec3(.86,.94,1.),gloss);
  color = vec4(face + led*(.36+.57*print.rgb) + rim*edge*pulse*(.69+.41*showScene), 1.);
}`

function alphabet(bytes) {
  const header = new DataView(bytes)
  const length = header.getUint32(12, true)
  const start = 28 + length
  if (header.getUint32(0,true) !== 0x46546c67 || header.getUint32(4,true) !== 2 ||
      header.getUint32(8,true) !== bytes.byteLength || start > bytes.byteLength ||
      header.getUint32(16,true) !== 0x4e4f534a || header.getUint32(start-4,true) !== 0x004e4942)
    throw new Error('Invalid +USERS GLB')
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)))
  function view(index) {
    const section = doc.bufferViews[index]
    return new Uint8Array(bytes, start + section.byteOffset, section.byteLength)
  }
  function bitmap(index) {
    const image = doc.images[doc.textures[index].source]
    return createImageBitmap(new Blob([view(image.bufferView)], {type:'image/png'}))
  }
  const letters = doc.nodes.map(node => {
    const {attributes, indices, material} = doc.meshes[node.mesh].primitives[0]
    const {min, max} = doc.accessors[attributes.POSITION]
    const surface = doc.materials[material]
    return {
      ...node.extras, min, max, width:max[0]-min[0],
      attributes:['POSITION','NORMAL','COLOR_0','TEXCOORD_0'].map(k=>doc.accessors[attributes[k]].bufferView),
      indices:doc.accessors[indices], albedo:surface.pbrMetallicRoughness.baseColorTexture.index,
      light:surface.emissiveTexture.index
    }
  })
  return {letters, view, bitmap}
}

// Camera units are fractions of frame height, with the origin at image centre.
function arrange(glyphs, word, aspect, active) {
  const digits = word.length === 16 && word.slice(6).every((key,i)=>key === String(i))
  const logo = (word.length === 6 || digits) && ['+','U','S','E','R','S2'].every((key,i)=>word[i] === key)
  const lift = logo && digits ? .035 : 0
  const line = word.map(key=>key === ' ' ? null : glyphs.get(key) ?? glyphs.get('?'))
  const row = logo ? line.slice(1,6) : line
  const advance = g => !g ? .55 : logo ? g.width+.133 : Math.max(g.advance, g.width+.115)
  const width = row.reduce((total,g)=>total+advance(g),0)
  const visible = row.filter(Boolean)
  if (!visible.length) return []
  const top = Math.max(...visible.map(g=>g.max[1])), bottom = Math.min(...visible.map(g=>g.min[1]))
  const scale = logo ? Math.min(.246, .91*aspect/width) : Math.min(.68, .72/(top-bottom), .92*aspect/width)
  const result = []
  let cursor = -width/2
  line.forEach((glyph,i) => {
    if (logo && !i) {
      result.push({glyph,i,x:0,y:.56*scale+lift,size:1.85*scale})
      return
    }
    if (logo && i >= 6) {
      const pitch = width*scale/10
      result.push({glyph,i,x:(i-10.5)*pitch,y:-.407,size:pitch*(active===i ? .91 : .72)})
      return
    }
    const span = advance(glyph)
    if (glyph) result.push({glyph,i,x:(cursor+span/2)*scale,y:(logo ? -.965 : -(top+bottom)/2)*scale+lift,size:scale})
    cursor += span
  })
  return result
}

export async function createLetters(canvas, bytes) {
  const data = alphabet(bytes)
  const gl = canvas.getContext('webgl2', {
    alpha:true, antialias:canvas.width*canvas.height < 9e6, preserveDrawingBuffer:true
  })
  if (!gl) throw new Error('WebGL 2 is unavailable')
  const release = []
  const glyphs = new Map()
  const own = (object, destroy) => {
    if (!object) throw new Error('WebGL resource allocation failed')
    release.push(()=>destroy.call(gl, object))
    return object
  }
  function dispose() {
    gl.bindVertexArray(null)
    gl.useProgram(null)
    while (release.length) release.pop()()
    glyphs.clear()
  }
  function texture(mipmaps) {
    const tex = own(gl.createTexture(), gl.deleteTexture)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return tex
  }
  function buffer(target, index) {
    gl.bindBuffer(target, own(gl.createBuffer(), gl.deleteBuffer))
    gl.bufferData(target, data.view(index), gl.STATIC_DRAW)
  }

  try {
    const program = own(gl.createProgram(), gl.deleteProgram)
    for (const [type, source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]) {
      const shader = own(gl.createShader(type), gl.deleteShader)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const uniform = name=>gl.getUniformLocation(program,name)
    const placement=uniform('placement'), turn=uniform('turn'), bounds=uniform('bounds')
    const clock=uniform('clock'), showScene=uniform('showScene')
    gl.uniform1i(uniform('plate'),0)
    gl.uniform1i(uniform('sky'),1)

    // Combine albedo and LED energy into a single RGBA texture per glyph. Bounded
    // batches avoid decoding all 258 images into separate browser surfaces at once.
    const scratch = document.createElement('canvas')
    const ctx = scratch.getContext('2d', { willReadFrequently:true })
    async function load(glyph) {
      const face = await data.bitmap(glyph.albedo)
      let light
      try {
        light = await data.bitmap(glyph.light)
        const {width:w,height:h} = face
        if (scratch.width !== w || scratch.height !== h) {
          scratch.width=w
          scratch.height=h
        }
        ctx.drawImage(face,0,0)
        const rgba = ctx.getImageData(0,0,w,h).data
        ctx.drawImage(light,0,0)
        const emit = ctx.getImageData(0,0,w,h).data
        for (let i=0;i<rgba.length;i+=4) rgba[i+3] = Math.max(emit[i],emit[i+1],emit[i+2])
        glyph.texture = texture(true)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(rgba.buffer))
        gl.generateMipmap(gl.TEXTURE_2D)
      } finally {
        face.close()
        light?.close()
      }
      glyph.array = own(gl.createVertexArray(), gl.deleteVertexArray)
      gl.bindVertexArray(glyph.array)
      glyph.attributes.forEach((view, index) => {
        buffer(gl.ARRAY_BUFFER, view)
        gl.enableVertexAttribArray(index)
        gl.vertexAttribPointer(index,index === 3 ? 2 : 3,gl.FLOAT,false,0,0)
      })
      buffer(gl.ELEMENT_ARRAY_BUFFER,glyph.indices.bufferView)
      glyphs.set(glyph.glyph,glyph)
    }
    for (let i=0;i<data.letters.length;i+=4) {
      const batch = await Promise.allSettled(data.letters.slice(i,i+4).map(load))
      for (const result of batch) if (result.status === 'rejected') throw result.reason
    }
    scratch.width=scratch.height=1
    gl.bindVertexArray(null)
    gl.activeTexture(gl.TEXTURE1)
    const sky = texture(false)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw new Error('Could not upload alphabet')
    let lastImage, lastSource
    function draw({ time=0, word, active=-1, weather }) {
      if (!glyphs.size || gl.isContextLost()) throw new Error('WebGL renderer unavailable')
      const w=gl.drawingBufferWidth, h=gl.drawingBufferHeight
      if (!w || !h) return
      gl.useProgram(program)
      gl.enable(gl.DEPTH_TEST)
      gl.enable(gl.CULL_FACE)
      gl.viewport(0,0,w,h)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      const list=arrange(glyphs,word,w/h,active)
      const video = weather && 'videoWidth' in weather
      const ready = weather && list.some(g=>g.i===active) &&
        (video ? weather.readyState>=2 && weather.videoWidth : weather.complete && weather.naturalWidth)
      if (ready && (video || lastImage!==weather || lastSource!==weather.currentSrc)) {
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_2D,sky)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,weather)
        lastImage=weather
        lastSource=weather.currentSrc
      }
      gl.activeTexture(gl.TEXTURE0)
      for (const {glyph,i,x,y,size} of list) {
        const phase = i*1.42 + time*1.24
        const yaw = .29*Math.sin(phase+.72)
        const pitch = .13*Math.cos(phase*.78)
        gl.uniform4f(turn,Math.sin(yaw),Math.cos(yaw),Math.sin(pitch),Math.cos(pitch))
        gl.uniform4f(placement,2*x*h/w,2*y+.008*Math.sin(phase),2*size*h/w,2*size)
        gl.uniform4f(bounds,glyph.min[0],glyph.max[1],1/glyph.width,1/(glyph.min[1]-glyph.max[1]))
        gl.uniform1f(clock,time+i*.27)
        gl.uniform1f(showScene,ready && active===i ? 1 : 0)
        gl.bindTexture(gl.TEXTURE_2D,glyph.texture)
        gl.bindVertexArray(glyph.array)
        gl.drawElements(gl.TRIANGLES,glyph.indices.count,gl.UNSIGNED_SHORT,0)
      }
      gl.bindVertexArray(null)
      return list.map(({glyph,x,y,size,i})=>({
        x:640+720*(x+size*glyph.min[0]),
        y:360-720*(y+size*glyph.max[1]+.004*Math.sin(i*1.42+time*1.24)),
        w:720*size*glyph.width,h:720*size*(glyph.max[1]-glyph.min[1])
      }))
    }
    return { draw, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
