import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
import { icons } from '@iconify-json/fluent-emoji-flat'
import { entries } from 'tar'
/* global fetch, console, Buffer */
import { createHash } from 'node:crypto'
mkdirSync('public/fonts', { recursive: true })
mkdirSync('src/editor', { recursive: true })
const css = read('node_modules/@tabler/icons-webfont/dist/tabler-icons.css', 'utf8')
const names = [...css.matchAll(/^\.ti-([\w-]+):before/gm)].map((m) => m[1])
write('src/editor/icons.json', JSON.stringify(names))
const art = Object.entries(icons.icons)
  .filter(([, i]) => !i.body.includes('href='))
  .map(([name, i]) => [
    name,
    'data:image/svg+xml,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' + i.body + '</svg>',
      ),
  ])
mkdirSync('public/art', { recursive: true })
for (const prefix of new Set(art.map(([name]) => name[0])))
  write(
    'public/art/' + prefix + '.json',
    JSON.stringify(Object.fromEntries(art.filter(([name]) => name.startsWith(prefix)))),
  )
write('src/editor/art.json', JSON.stringify(art.map((a) => a[0])))
console.log('Tabler', names.length, 'Fluent', art.length)
const fonts =
  'Roboto|Open Sans|Montserrat|Lato|Oswald|Raleway|Nunito|Playfair Display|Merriweather|Ubuntu|Rubik|Work Sans|Quicksand|Mulish|Barlow|Manrope|DM Sans|Outfit|Karla|Fira Sans|Kanit|Anton|Bebas Neue|Lora|Arvo|Crimson Text|Cabin|PT Sans|PT Serif|Dosis|Exo 2|Oxygen|Libre Baskerville|Inconsolata|Pacifico|Lobster|Josefin Sans|Archivo|Rajdhani|Comfortaa|Bitter|Varela Round|Hind|Caveat|Urbanist|Asap|Abril Fatface|Signika|Prompt|Heebo|Cinzel|Righteous|Fredoka|Acme|Fjalla One|Permanent Marker|Space Grotesk|Space Mono|Syne|DM Serif Display|Cormorant Garamond|Zilla Slab|Archivo Black|Lexend|Plus Jakarta Sans|League Spartan|Sora|Jost|Unbounded|Alfa Slab One|Dancing Script|Sacramento|Courgette|Bree Serif|Assistant|Chivo|Figtree|Geist|Alegreya|Catamaran|Cardo|Orbitron|Teko|Fraunces|Rokkitt|Ruda|Play|Marcellus|Spectral|Questrial|Kalam|Marck Script|Prata|Libre Franklin|Shadows Into Light|Alice|Amatic SC|Bangers|Khand|Oleo Script|Exo|Yanone Kaffeesatz|Lobster Two|Vollkorn|Kreon|Gelasio|Fira Code|Tinos|Assistant|Yeseva One|Maven Pro|Public Sans'.split(
    '|',
  )
const done = new Set()
async function font(name) {
  const slug = name.toLowerCase().replaceAll(' ', '-')
  const { dist } = await fetch('https://registry.npmjs.org/@fontsource/' + slug + '/latest').then((r) =>
    r.json(),
  )
  const archive = Buffer.from(await (await fetch(dist.tarball)).arrayBuffer())
  if (dist.integrity !== 'sha512-' + createHash('sha512').update(archive).digest('base64'))
    throw Error('checksum')
  const found = {}
  for await (const entry of entries(archive)) {
    const key =
      entry.path === 'package/LICENSE'
        ? 'txt'
        : entry.path === 'package/files/' + slug + '-latin-400-normal.woff2'
          ? 'woff2'
          : null
    if (key) found[key] = Buffer.from(await entry.arrayBuffer())
  }
  if (found.txt && found.woff2) {
    for (const [k, v] of Object.entries(found)) write('public/fonts/' + slug + '.' + k, v)
    done.add(name)
  }
}
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (fonts.length) {
      const f = fonts.shift()
      try {
        await font(f)
      } catch (e) {
        console.warn(f, e.message)
      }
    }
  }),
)
write('src/editor/fonts.json', JSON.stringify([...done].sort()))
console.log('fonts', done.size)
