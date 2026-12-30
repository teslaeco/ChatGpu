// Run with Node.js 24 and Pandoc. Inline the shared form so file:// works offline.
import { readFileSync, writeFileSync } from 'node:fs'
import { alphabetEntries } from './letters/gallery.mjs'
import { collection } from './letters/design.mjs'
import { execFileSync } from 'node:child_process'

const here = name => new URL(name, import.meta.url)
const read = name => readFileSync(here(name), 'utf8')
const base = '2026-12-29-chatgpu'
const assets = '../eplususers/public/'
const parser = read(assets + 'contacts.mjs').replace(/^export /gm, '')
const form = ['groups.mjs','scan.mjs','clouds.mjs','fire.mjs','wash.mjs','elements.mjs','led-model.mjs','led.mjs','plususers.mjs'].map(name=>
  read(assets + name).replace(/^import .* from .*$/gm,'').replace(/^export /gm,'')
).join('\n')
const shared = `<template id="plus-style"><style>${read(assets + 'plususers.css')}</style></template>
<script>(() => {
'use strict'
${parser}
${form}
})()</script>`
function save(template, output, article = '', theme = 'new') {
  const page = read('templates/' + template + '.html')
    .replace('<plus-users autostart>', `<plus-users autostart data-theme="${theme}">`)
    .replace('%%ARTICLE%%', () => article)
    .replace('%%COMPONENT%%', () => shared)
  writeFileSync(here(output), page)
}

const html = execFileSync('pandoc', ['-f', 'gfm', '-t', 'html5', '--wrap=none'], {
  input: read(base + '.md'), encoding: 'utf8'
})
// On GitHub the two links are a static preview and a download. Embed the live component instead.
const cta = /<p><a href="Plususers\.html">[^\n]+<\/a><\/p>/g
const heading = '<h2 id="jak-liczymy-dopłatę-ultra">'
const original = html.match(/<p><a href="(https:\/\/github.com\/user-attachments\/assets\/[a-f0-9-]+)"><img [^>]+><\/a><\/p>/)
if (!original || html.match(cta)?.length !== 2 || !html.includes(heading)) throw Error('Sprawdź odnośniki i nagłówki w artykule.')
const image = original[1]
const figure = `<figure>
<a href="${image}" referrerpolicy="no-referrer"><img loading="lazy" referrerpolicy="no-referrer" src="${image}" alt="+users — rejestracja wieloosobowa" onerror="this.parentNode.hidden=true"></a>
<figcaption><a href="${image}" referrerpolicy="no-referrer">Oryginalna grafika +users z repozytorium Terraforming-Planet →</a></figcaption>
</figure>`
const gallery = '<div class="letter-samples">' + collection.map(([id,key,name]) =>
  `<div><a href="letters/index.html#modele-${id}"><img src="letters/art/${id}.webp" loading="lazy" alt="">${key} · ${name}</a><a href="letters/models/${id}.glb" download="Plususers-${key}.glb">Pobierz ${key} · GLB ↓</a></div>`
).join('') + '</div>'
// The atlas is rendered in GLB node order. Escape user-visible punctuation
// before placing the labels (including <, > and &) in the generated article.
const alphabetShelf = '<div class="alphabet-shelf" role="group" aria-label="Galeria 129 znaków 3D">' + alphabetEntries.map(({label,link,position})=>{
  const text=label.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return `<a href="letters/index.html${link}"><span style="background-position:${position}"></span>${text}</a>`
}).join('') + '</div>'
const article = html.replace(heading, () => read('templates/calculator.html') + heading)
  .replaceAll('<table>', '<div class="scroll"><table>').replaceAll('</table>', '</table></div>')
  .replace(original[0], () => figure + '\n<plus-users id="plususers"></plus-users>')
  .replace(cta, '')
  .replaceAll('https://teslaeco.github.io/ChatGpu/blog/letters/#','letters/index.html#')
  .replace('<!-- LETTER-STUDIO -->',()=>read('templates/letter-studio.html'))
  .replace('<!-- LETTER-GALLERY -->',()=>gallery)
  .replace('<!-- ALPHABET-GALLERY -->',()=>alphabetShelf)
if(!article.includes('class="alphabet-shelf"')||!article.includes('id="letter-window"')||!article.includes('class="letter-samples"'))throw Error('Brakuje galerii liter.')
save('article', base + '.html', article)
save('group', 'Plususers.html')
save('group', 'Plususers-2023.html', '', 'old')
save('group', 'Plususers-LED.html', '', 'led')
