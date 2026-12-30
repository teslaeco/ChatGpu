import fs from 'node:fs'
const [src, dst] = process.argv.slice(2)
const m = JSON.parse(fs.readFileSync(src, 'utf-8'))
const pack = (a, Type) => Buffer.from(new Type(a).buffer)
const logo = ['+', 'U', 'S', 'E', 'R', 'S2']
fs.writeFileSync(dst, Buffer.concat(logo.flatMap(k=>[
  pack([m[k].v.length/3, m[k].f.length/3], Uint32Array), pack(m[k].v, Float32Array), pack(m[k].f, Uint32Array)
])))
