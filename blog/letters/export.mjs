// Geometry uses cap heights. The whole page is one unit wide, with +Z toward
// the viewer. The studio camera only affects the preview, never these nodes.
function plaque(ratio) {
  const h = ratio / 2, depth = Math.min(.012, .018 * ratio)
  const corners = [[-.5,h,0],[-.5,-h,0],[.5,-h,0],[.5,h,0]]
  const back = corners.map(([x,y]) => [x,y,-depth])
  const position = [], normal = [], indices = []
  function quad(a, b, c, d, direction) {
    const i = position.length / 3
    position.push(...a, ...b, ...c, ...d)
    for (let j = 0; j < 4; j++) normal.push(...direction)
    indices.push(i, i+1, i+2, i, i+2, i+3)
  }
  quad(...corners, [0,0,1])
  quad(back[3], back[2], back[1], back[0], [0,0,-1])
  const edges = [[-1,0,0], [0,-1,0], [1,0,0], [0,1,0]]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    quad(corners[i], back[i], back[j], corners[j], edges[i])
  }
  const uv = new Float32Array(48)
  uv.set([0,0, 0,1, 1,1, 1,0])
  return {
    position: new Float32Array(position), normal: new Float32Array(normal),
    uv, indices: new Uint16Array(indices),
    min: [-.5, -h, -depth], max: [.5, h, 0]
  }
}

function png(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error('Nie udało się zapisać tekstury PNG.')),
    'image/png'
  ))
}

export async function makeGLB(items, base, ratio, license) {
  if (!items.length && !base) throw new Error('Wpisz tekst do eksportu.')
  const doc = {
    asset: { version: '2.0', generator: '+USERS Studio', copyright: license },
    scenes: [{ nodes: [] }], scene: 0, nodes: [], meshes: [], materials: [],
    textures: [], images: [], accessors: [], bufferViews: [],
    samplers: [{ wrapS: 33071, wrapT: 33071, magFilter: 9729, minFilter: 9729 }]
  }
  const parts = []
  let length = 0
  // Typed array views can share a larger font buffer. Append each view itself
  // so unused letters, other textures and original input files stay out.
  function view(data, target) {
    const byteLength = data instanceof Blob ? data.size : data.byteLength
    const index = doc.bufferViews.push({ buffer: 0, byteOffset: length, byteLength, target }) - 1
    const padding = (-byteLength) & 3
    parts.push(data, new Uint8Array(padding))
    length += byteLength + padding
    return index
  }
  function accessor(data, type, bounds) {
    const indices = type === 'SCALAR'
    const count = data.length / (indices ? 1 : type === 'VEC2' ? 2 : 3)
    const entry = {
      bufferView: view(data, indices ? 34963 : 34962),
      componentType: indices ? 5123 : 5126, count, type
    }
    if (bounds) {
      entry.min = Array.from(bounds.min, Math.fround)
      entry.max = Array.from(bounds.max, Math.fround)
    }
    return doc.accessors.push(entry) - 1
  }

  const textures = new Map(), materials = new Map(), geometry = new Map()
  async function material({ canvas, metal, rough }) {
    if (!textures.has(canvas)) {
      const bufferView = view(await png(canvas))
      const source = doc.images.push({ bufferView, mimeType: 'image/png' }) - 1
      textures.set(canvas, doc.textures.push({ sampler: 0, source }) - 1)
    }
    const index = textures.get(canvas)
    const id = [index, metal, rough].join('/')
    if (!materials.has(id)) {
      const pbrMetallicRoughness = {
        baseColorTexture: { index }, metallicFactor: metal, roughnessFactor: rough
      }
      materials.set(id, doc.materials.push({ pbrMetallicRoughness }) - 1)
    }
    return materials.get(id)
  }
  function attributes(mesh) {
    return {
      POSITION: accessor(mesh.position, 'VEC3', mesh),
      NORMAL: accessor(mesh.normal, 'VEC3'),
      TEXCOORD_0: accessor(mesh.uv, 'VEC2')
    }
  }
  function glyph(mesh, mat, name) {
    // In glTF, material belongs to the primitive. Reuse vertex and index
    // buffers even when the same letter has a second painted face.
    if (!geometry.has(mesh)) {
      geometry.set(mesh, {
        attributes: attributes(mesh), indices: accessor(mesh.indices, 'SCALAR'), variants: new Map()
      })
    }
    const { attributes: attrs, indices, variants } = geometry.get(mesh)
    if (!variants.has(mat)) {
      const primitives = [{ attributes: attrs, indices, material: mat, mode: 4 }]
      variants.set(mat, doc.meshes.push({ name, primitives }) - 1)
    }
    return variants.get(mat)
  }
  function node(data) {
    doc.scenes[0].nodes.push(doc.nodes.push(data) - 1)
  }

  let cx = .5, cy = ratio * .5
  if (base) {
    const body = plaque(ratio)
    const front = await material({ canvas: base, metal: 0, rough: .68 })
    const edge = doc.materials.push({
      pbrMetallicRoughness: { baseColorFactor: [.75,.73,.69,1], metallicFactor: 0, roughnessFactor: .78 }
    }) - 1
    const attrs = attributes(body)
    const primitives = [
      { attributes: attrs, indices: accessor(body.indices.subarray(0, 6), 'SCALAR'), material: front },
      { attributes: { POSITION: attrs.POSITION, NORMAL: attrs.NORMAL },
        indices: accessor(body.indices.subarray(6), 'SCALAR'), material: edge }
    ]
    node({ name: 'Okładka', mesh: doc.meshes.push({ primitives }) - 1 })
  } else {
    // Center the actual ink, allowing for descenders, diacritics and multi-line text.
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const { mesh, x, y, size } of items) {
      left = Math.min(left, x + size * mesh.min[0])
      right = Math.max(right, x + size * mesh.max[0])
      top = Math.min(top, y - size * mesh.max[1])
      bottom = Math.max(bottom, y - size * mesh.min[1])
    }
    cx = (left + right) * .5
    cy = (top + bottom) * .5
  }
  for (const { mesh, source, key, x, y, size, depth } of items) {
    const z = size * depth
    node({
      name: key, mesh: glyph(mesh, await material(source), key), extras: { glyph: key },
      translation: [x - cx, cy - y, base ? -z * mesh.min[2] : 0], scale: [size, size, z]
    })
  }

  doc.buffers = [{ byteLength: length }]
  const json = new TextEncoder().encode(JSON.stringify(doc))
  const spaces = new Uint8Array((-json.length) & 3).fill(32)
  const jsonLength = json.length + spaces.length
  const total = 28 + jsonLength + length
  if (total > 0xffffffff) throw new Error('Plik jest za duży do eksportu GLB.')
  const header = new Uint32Array([0x46546c67, 2, total, jsonLength, 0x4e4f534a])
  const bin = new Uint32Array([length, 0x004e4942])
  return new Blob([header, json, spaces, bin, ...parts], { type: 'model/gltf-binary' })
}
