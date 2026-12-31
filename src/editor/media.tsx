import { useEffect, useState, lazy, Suspense } from 'react'
import { client } from '../api'
import { staticVector } from './svg'
import type { Props, Scene3D } from './schema'
import '@tabler/icons-webfont/dist/tabler-icons.css'
type Photo = {
  title: string
  url: string
  source: string
  by: string
  tag: string
  credit?: string
  license?: string
}
let photos: Promise<Record<string, Photo>> | undefined
const art: Record<string, Promise<Record<string, string>>> = {}
export const photoIndex = (): Promise<Record<string, Photo>> =>
  (photos ??= Promise.all(
    ['/stock.json', '/photos.json'].map((url) => fetch(url).then((r) => r.json())),
  ).then(([stock, remote]) => ({ ...stock, ...remote })))
const temporary = new Map<string, string>()
export async function upload(file: File, demo: boolean) {
  if (
    file.size > 10485760 ||
    !['image/png', 'image/webp', 'image/jpeg', 'image/svg+xml', 'video/mp4'].includes(file.type)
  )
    throw Error('Choose a PNG, JPEG, WebP, static SVG or MP4 under 10 MB.')
  if (file.type === 'image/svg+xml') {
    if (!staticVector(await file.text()))
      throw Error(
        'Use a simple static SVG with presentation attributes, up to 1 MB. Alternatively, upload PNG.',
      )
  } else if (file.type !== 'video/mp4') {
    const bm = await createImageBitmap(file)
    const large = bm.width * bm.height > 32000000
    bm.close()
    if (large) throw Error('Choose a smaller image (32 megapixels maximum).')
  }
  if (file.type === 'video/mp4' && (await file.slice(4, 8).text()) !== 'ftyp')
    throw Error('Choose a valid MP4 video.')
  const id = crypto.randomUUID(),
    c = await client
  if (demo) {
    temporary.set(id, URL.createObjectURL(file))
    return id
  }
  if (c) {
    const user = (await c.auth.getUser()).data.user!
    const { error } = await c.storage.from('br-assets').upload(user.id + '/' + id, file)
    if (error) throw error
  } else {
    const reader = new FileReader()
    const bytes = await new Promise<string>((ok, no) => {
      reader.onload = () => ok(String(reader.result).split(',')[1])
      reader.onerror = no
      reader.readAsDataURL(file)
    })
    const res = await fetch('/api/media/' + id, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ bytes }),
    })
    if (!res.ok) throw Error('Upload failed. Check your session and file type.')
  }
  return id
}
export async function source(key: string) {
  const [type, id] = key.split(':')
  if (type === 'upload') {
    if (temporary.has(id)) return temporary.get(id)!
    const c = await client
    if (!c) return '/api/media/' + id
    const user = (await c.auth.getUser()).data.user!
    return (
      (await c.storage.from('br-assets').createSignedUrl(user.id + '/' + id, 3600)).data?.signedUrl || ''
    )
  }
  if (type === 'photo') return (await photoIndex())[id]?.url || ''
  if (type === 'art')
    return (await (art[id[0]] ??= fetch('/art/' + id[0] + '.json').then((r) => r.json())))[id] || ''
  return type === 'arena' ? '/arena.png' : ''
}
const Turntable = lazy(() => import('./three-view').then((m) => ({ default: m.Turntable })))
export function Visual({
  scene,
  image,
  settings,
  editKey,
  video = false,
  preview = false,
}: {
  image: string
  settings?: Props
  editKey?: string
  video?: boolean
  preview?: boolean
  scene?: Scene3D
}) {
  const [url, setUrl] = useState('')
  const [type, id] = image.split(':')
  const n = Number(id)
  useEffect(() => {
    let live = true
    setUrl('')
    if (['upload', 'photo', 'art', 'arena'].includes(type))
      source(image)
        .then((s) => {
          if (live) setUrl(s)
        })
        .catch(() => {})
    return () => {
      live = false
    }
  }, [image, type])
  const inner = {
    objectFit: settings?.fit || 'contain',
    objectPosition: (settings?.cropX ?? 50) + '% ' + (settings?.cropY ?? 50) + '%',
    transformOrigin: (settings?.cropX ?? 50) + '% ' + (settings?.cropY ?? 50) + '%',
    transform: 'scale(' + (settings?.zoom || 100) / 100 + ')',
  }
  const still = (
    <img
      loading="lazy"
      src={url}
      referrerPolicy="no-referrer"
      alt={settings?.alt || id || 'Arena'}
      style={inner}
    />
  )
  return (
    <span
      className="media-view"
      data-media={type}
      data-edit={editKey}
      style={{
        borderRadius: settings?.imgRadius,
        width: settings && settings.imgWidth !== 100 ? settings.imgWidth + '%' : undefined,
        height: settings?.imgHeight || undefined,
        aspectRatio: settings?.ratio === 'Auto' ? undefined : settings?.ratio,
      }}
    >
      {type === 'product' ? (
        <span
          className="product-photo"
          role="img"
          aria-label={settings?.alt || 'Product'}
          style={{
            backgroundPosition: (n % 3) * 50 + '% ' + Math.floor(n / 3) * 50 + '%',
            transform: inner.transform,
            transformOrigin: inner.objectPosition,
          }}
        />
      ) : type === 'icon' ? (
        <i style={{ transform: inner.transform }} className={'ti ti-' + id} />
      ) : type === 'shape' ? (
        <span
          className="shape-art"
          style={{
            background:
              'linear-gradient(' +
              n * 37 +
              'deg,hsl(' +
              n * 17 +
              ' 80% 60%),hsl(' +
              (n * 17 + 60) +
              ' 85% 75%))',
            borderRadius:
              20 +
              (n % 60) +
              '% ' +
              (64 - (n % 50)) +
              '% ' +
              (32 + (n % 39)) +
              '% ' +
              (18 + (n % 75)) +
              '%',
            transform: 'rotate(' + n * 32 + 'deg) ' + inner.transform,
          }}
        />
      ) : url ? (
        video ? (
          <video muted controls={preview} src={url} style={inner} />
        ) : scene && scene.interactive !== false ? (
          <Suspense fallback={still}>
            <Turntable data={scene} style={inner} fallback={still} />
          </Suspense>
        ) : (
          still
        )
      ) : null}
    </span>
  )
}
