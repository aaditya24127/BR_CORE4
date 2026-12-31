// Refresh from the bundled example release. Only its generic screenshots are published.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import JSZip from 'jszip'
import { compose, templates } from '../src/editor/templates.ts'
import { previewSignature } from '../src/handover/preview-signature.ts'

const zip = await JSZip.loadAsync(await readFile('BriefReady-Capsule/preview/storefront-handover.zip'))
const { design } = JSON.parse(await zip.file('project.json').async('string'))
if (design.assets.length || previewSignature(design) !== previewSignature(compose(templates[0])))
  throw new Error('Create a current, unmodified storefront demo package first.')
await mkdir('public/storefront', { recursive: true })
for (const name of [
  'style/buttons.jpg',
  'previews/01-desktop.jpg',
  'previews/01-mobile.jpg',
  'previews/02-desktop.jpg',
  'previews/03-desktop.jpg',
  'previews/04-desktop.jpg',
]) {
  const file = await zip.file(name).async('nodebuffer')
  if (file.readUInt16BE(0) !== 0xffd8) throw Error('Missing JPEG preview')
  await writeFile('public/storefront/' + name.split('/')[1], file)
}
await writeFile('public/storefront/visuals.json', previewSignature(design))
