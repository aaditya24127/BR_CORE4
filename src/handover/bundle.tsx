import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { toCanvas } from 'html-to-image'
import JSZip from 'jszip'
import type { Project } from '../model'
import { Canvas } from '../editor/canvas'
import { fontCSS, fonts } from '../editor/library'
import type { Design } from '../editor/schema'
import { photoIndex, source } from '../editor/media'
import { makePDF, type Plate } from './pdf'
import { deliveryDesign } from './document'
import { previewSignature } from './preview-signature'
import { plain, section, type Snapshot } from './contract'
function jpeg(node: HTMLCanvasElement, width = 900, limit = 20000, offset = 0) {
  const factor = Math.min(1, width / node.width)
  const out = document.createElement('canvas')
  out.width = Math.round(node.width * factor)
  out.height = Math.min(limit, Math.ceil((node.height - offset) * factor))
  out.getContext('2d')!.drawImage(node, 0, -offset * factor, out.width, node.height * factor)
  return { src: out.toDataURL('image/jpeg', 0.91), width: out.width, height: out.height }
}
const nap = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
async function capture(d: Design, page: Design['pages'][number], width: number, sample = false) {
  const mount = document.createElement('div')
  Object.assign(mount.style, {
    width: width + 'px',
    position: 'fixed',
    left: '-20000px',
    top: '0',
    pointerEvents: 'none',
    background: 'white',
  })
  mount.setAttribute('aria-hidden', 'true')
  document.body.append(mount)
  const root = createRoot(mount)
  try {
    const t = d.theme
    flushSync(() =>
      root.render(
        <>
          <style>{fontCSS + '.br-frozen *{animation:none!important;transition:none!important;}'}</style>
          <div className="br-frozen">
            {sample ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '22px',
                  background: t.background,
                  color: t.ink,
                  fontFamily: t.heading,
                }}
              >
                <b style={{ fontSize: 28 }}>{t.theme}</b>
                <span
                  className="site-button"
                  data-style={t.button}
                  style={
                    {
                      '--button-bg': t.primary,
                      '--button-color': 'white',
                      '--button-radius': t.radius + 'px',
                      '--accent-site': t.accent,
                      '--paper': t.background,
                    } as React.CSSProperties
                  }
                >
                  {t.button}
                </span>
              </div>
            ) : (
              <Canvas
                d={d}
                page={page}
                preview
                thumbnail
                selected={0}
                select={() => {}}
                reorder={() => {}}
                go={() => {}}
              />
            )}
          </div>
        </>,
      ),
    )
    const el = mount.querySelector<HTMLElement>('.br-frozen')!
    const start = Date.now()
    while (
      [
        ...el.querySelectorAll(
          '[data-media="upload"],[data-media="photo"],[data-media="art"],[data-media="arena"]',
        ),
      ].some((node) => !node.querySelector('img,video'))
    ) {
      if (Date.now() - start > 10000)
        throw Error('A visual is unavailable on ' + page.name + '. Check the asset and retry.')
      await nap(40)
    }
    for (const img of el.querySelectorAll('img')) img.loading = 'eager'
    await Promise.all(
      [...el.querySelectorAll('img')].map(async (img) => {
        try {
          await img.decode()
        } catch {
          throw Error('Could not load an image on ' + page.name + '. Replace it or retry.')
        }
      }),
    )
    for (const video of el.querySelectorAll('video')) {
      const label = document.createElement('div')
      label.innerText = 'Video included in assets'
      video.replaceWith(label)
    }
    await document.fonts.ready
    await nap(40)
    const height = Math.ceil(el.getBoundingClientRect().height)
    if (height > 14500) throw Error('Split ' + page.name + ' into shorter pages before approving.')
    if (!height) throw Error('Add content to ' + page.name + ' before approving.')
    const image = await toCanvas(el, {
      pixelRatio: 1,
      backgroundColor: t.background,
      waitForFonts: true,
      timeout: 30000,
    })
    if (!image.width || !image.height || image.toDataURL('image/jpeg', 0.3) === 'data:,')
      throw Error('Capture failed for ' + page.name + '. Please retry.')
    return image
  } finally {
    root.unmount()
    mount.remove()
  }
}
async function assetPlate(blob: Blob, a: Design['assets'][number]) {
  const img = new Image(),
    url = URL.createObjectURL(blob)
  try {
    img.src = url
    await img.decode()
    const c = document.createElement('canvas'),
      scale = Math.min(1, 1300 / Math.max(img.naturalWidth, img.naturalHeight))
    c.width = Math.max(1, img.naturalWidth * scale)
    c.height = Math.max(1, img.naturalHeight * scale)
    const ctx = c.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    if (a.region) {
      const [x, y, w, h] = a.region
      ctx.strokeStyle = '#7045ee'
      ctx.lineWidth = Math.max(2, c.width / 170)
      ctx.strokeRect(
        (x * c.width) / 100,
        (y * c.height) / 100,
        (w * c.width) / 100,
        (h * c.height) / 100,
      )
    }
    return {
      title: a.name,
      ...jpeg(c, 1300),
      note: [a.preferences?.join(', '), a.reference].filter(Boolean).join(' · '),
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}
async function fetchFile(url: string, label: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!res.ok || res.headers.get('content-type')?.includes('text/html'))
    throw Error('Cannot read ' + label + '. Restore the file or exclude it and try again.')
  return res.blob()
}
// This cache is opt-in for the unedited storefront sample only. Any difference
// in the saved visuals or missing file falls back to live React rendering.
async function samplePreviews(d: Design) {
  const fallback = (page: Design['pages'][number], width: number, style = false) =>
    capture(d, page, width, style)
  try {
    const res = await fetch('/storefront/visuals.json')
    if (!res.ok || (await res.text()) !== previewSignature(d)) return fallback
  } catch {
    return fallback
  }
  return async (page: Design['pages'][number], width: number, style = false) => {
    const name = style
      ? 'buttons'
      : String(d.pages.indexOf(page) + 1).padStart(2, '0') + (width === 390 ? '-mobile' : '-desktop')
    try {
      const img = new Image()
      img.src = '/storefront/' + name + '.jpg'
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      c.getContext('2d')!.drawImage(img, 0, 0)
      return c
    } catch {
      return fallback(page, width, style)
    }
  }
}
export async function draftVisuals(project: Project) {
  const d = deliveryDesign(project.design || project.approvedDesign)
  if (!d || project.skipDesign) return
  const sample = jpeg(await capture(d, d.pages[0], 640, true))
  const page = await capture(d, d.pages[0], 1000)
  const preview = jpeg(page, 620, 348)
  return { theme: d.theme, sample: sample.src, preview: preview.src }
}
export async function bundle(
  p: Project,
  input: Snapshot,
  notice: (m: string) => void,
  options?: { storefrontDemo: boolean },
) {
  const s = { ...input, files: [] as Snapshot['files'] },
    d = p.skipDesign ? undefined : deliveryDesign(p.design || p.approvedDesign)
  const pages: Plate[] = [],
    assets: Plate[] = [],
    zip = new JSZip()
  const library: Record<string, string> = {}
  let sample: Plate | undefined
  let total = 0
  async function put(path: string, data: string | Blob, type: string, name = path) {
    const file = typeof data === 'string' ? new Blob([data]) : data
    total += file.size
    if (total > 50 * 1024 * 1024)
      throw Error('The package exceeds 50 MB. Reduce the included files or page count and try again.')
    zip.file(path, await file.arrayBuffer())
    s.files.push({ path, name, type, size: file.size })
  }
  if (d) {
    for (const [i, a] of d.assets.entries()) {
      notice('Preparing ' + a.name)
      const file = await fetchFile(await source('upload:' + a.id), a.name)
      const safe = a.name.replace(/[^a-zA-Z0-9._()-]+/g, '_').replace(/\.+/g, '.')
      await put(
        (a.region || a.reference || a.preferences?.length ? 'references/' : 'assets/') +
          (i + 1) +
          '-' +
          safe,
        file,
        file.type,
        a.name,
      )
      if (!file.type.includes('video')) assets.push(await assetPlate(file, a))
    }
    for (const a of d.assets) {
      if (!a.scene) continue
      const { sceneFile } = await import('../editor/three-view')
      const model = await sceneFile(a.scene)
      const path = 'models/' + a.id + '.glb'
      await put(path, model, model.type, a.name.replace(/\.png$/i, '') + '.glb')
      library['scene:' + a.id] = path
    }
    const keys = new Set(
      d.pages
        .flatMap((page) => page.content.flatMap((b) => [b.props.image, ...b.props.media]))
        .filter(Boolean),
    )
    const credits = [
      'BriefReady ' + s.id,
      'Client-supplied originals retain their original ownership. Verify usage permissions before publication.',
      'Layout settings use BriefReady renderer 1. Tabler webfont and Microsoft Fluent Emoji Flat are used under their bundled notices.',
      'Prototype product sheet and arena scene were generated for BriefReady.',
      'Website examples are provisional. Video originals are included as files.',
    ]
    for (const key of keys) {
      const stock = key.startsWith('photo:br-') ? (await photoIndex())[key.slice(6)] : undefined
      const path = stock?.url.startsWith('/stock/')
        ? 'library/' + stock.url.slice(7)
        : key.startsWith('product:')
          ? 'library/products.png'
          : key === 'arena'
            ? 'library/arena.png'
            : key.startsWith('art:')
              ? 'library/' + key.slice(4) + '.svg'
              : ''
      if (path) {
        if (!zip.file(path)) {
          const file = await fetchFile(
            key.startsWith('product:') ? '/products.png' : await source(key),
            key,
          )
          await put(path, file, file.type, path.slice(8))
        }
        library[key] = path
      }
      if (key.startsWith('photo:')) {
        const info = (await photoIndex())[key.slice(6)]
        if (!info) throw Error('Missing photo credit for ' + key)
        credits.push(
          [
            info.credit || info.title,
            info.by,
            info.source,
            info.license || 'Review usage before publication.',
          ].join(' · '),
        )
      }
    }
    for (const name of ['fluent-license.txt', 'tabler-license.txt']) {
      await put('licenses/' + name, await fetchFile('/' + name, name), 'text/plain')
    }
    const families = new Set([
      d.theme.heading,
      d.theme.body,
      ...d.pages.flatMap((a) => a.content.map((c) => c.props.font)),
    ])
    for (const f of families)
      if (fonts.includes(f)) {
        const name = f.toLowerCase().replaceAll(' ', '-') + '.txt'
        await put('licenses/' + name, await fetchFile('/fonts/' + name, f), 'text/plain')
      }
    await put('attribution.txt', credits.join('\n'), 'text/plain')
    notice('Capturing design choices')
    const render = options?.storefrontDemo
      ? await samplePreviews(d)
      : (page: Design['pages'][number], width: number, style = false) => capture(d, page, width, style)
    sample = { title: 'Style guide', ...jpeg(await render(d.pages[0], 640, true)) }
    await put(
      'style/buttons.jpg',
      await (await fetch(sample.src)).blob(),
      'image/jpeg',
      'Design style and buttons.jpg',
    )
    for (const [i, page] of d.pages.entries()) {
      notice('Capturing ' + page.name + ' (' + (i + 1) + ' of ' + d.pages.length + ')')
      for (const width of i === 0 ? [1000, 390] : [1000]) {
        const c = await render(page, width),
          mobile = width === 390
        if (i === 0 && !mobile) s.thumb = jpeg(c, 480, 274).src
        const path =
          'previews/' + String(i + 1).padStart(2, '0') + (mobile ? '-mobile' : '-desktop') + '.jpg'
        const title = page.name + (mobile ? ' · Mobile' : ' · Desktop')
        const file = await new Promise<Blob>((ok, no) =>
          c.toBlob((b) => (b ? ok(b) : no(Error('Could not encode ' + page.name))), 'image/jpeg', 0.94),
        )
        await put(path, file, 'image/jpeg', title)
        const slice = Math.ceil(c.height / Math.ceil(c.height / (width * (mobile ? 2.45 : 1.8))))
        for (let y = 0; y < c.height; y += slice)
          pages.push({
            title:
              title +
              (c.height > slice
                ? ' · ' + (1 + Math.floor(y / slice)) + ' / ' + Math.ceil(c.height / slice)
                : ''),
            ...jpeg(c, width, Math.min(slice, c.height - y), y),
          })
        c.width = 0
      }
    }
  } else await put('attribution.txt', 'No visual assets attached.', 'text/plain')
  notice('Creating the visual brief')
  await put(
    'brief.pdf',
    await makePDF(
      s,
      pages,
      assets,
      d ? { theme: d.theme, sample: sample?.src, preview: s.thumb } : undefined,
    ),
    'application/pdf',
    'Approved brief',
  )
  await put('brief.txt', plain(s), 'text/plain')
  await put('development-prompt.txt', section(s, 'Development prompt'), 'text/plain')
  await put(
    'project.json',
    JSON.stringify(
      {
        schema: 1,
        renderer: 'BriefReady 1',
        id: s.id,
        project: s.project,
        name: s.name,
        version: s.version,
        approvedBy: s.author,
        approvedAt: s.date,
        sections: s.sections,
        design: d,
        technical: p.technical,
        skipDesign: p.skipDesign,
        skipTechnical: p.skipTechnical,
        designQA: p.skipDesign ? undefined : p.designQA,
        tasks: s.tasks,
      },
      null,
      2,
    ),
    'application/json',
  )
  await put(
    'asset-index.json',
    JSON.stringify(
      {
        id: s.id,
        files: s.files,
        library,
        assets: d?.assets.map((a, i) => ({ ...a, path: s.files[i].path })) || [],
      },
      null,
      2,
    ),
    'application/json',
  )
  notice('Packaging ' + s.files.length + ' files')
  const zipBlob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/zip',
    compression: 'STORE',
  })
  s.bytes = zipBlob.size
  return { snapshot: s, zip: zipBlob }
}
