import { useState, useEffect, type ReactNode } from 'react'
import { Heart, Search, Sparkles, Plus, Eye } from 'lucide-react'
import { Modal } from '../ui'
import { kinds, counts, type Block, type Design, type Kind, type Props } from './schema'
import { applyTheme } from './themes'
import { Visual, photoIndex } from './media'
import { switchVariant } from './controls'
import {
  block,
  buttons,
  displayName,
  variant,
  font,
  fonts,
  gradient,
  palette,
  pattern,
  themes,
  variantName,
} from './library'
import { templates, industries, compose, rank } from './templates'
import { projectContext, decodeChoice } from '../br'
import { useBR } from '../use-br'
import { Canvas, shadow, border, effects } from './canvas'
import { useMemo } from 'react'
import type { Project } from '../model'
type PhotoCredit = { source: string; by: string }
export const tabs = [
  'Templates',
  'Themes',
  'Components',
  'Variants',
  'Buttons',
  'Assets',
  'Icons',
  'Illustrations',
  'Decorations',
  'Photos',
  'Shapes',
  'Palettes',
  'Fonts',
  'Gradients',
  'Patterns',
  'Textures',
  'Effects',
]
export { productNames as products } from './schema'
import { productNames as products } from './schema'
export function Swatch({ i }: { i: number }) {
  return <img className="theme-swatch" src={'/themes/' + i + '.jpg'} alt="" loading="lazy" />
}
export function Catalogue({
  demo,
  initial,
  d,
  b,
  apply,
  close,
  p,
  add,
  placePhoto,
  uploadPhoto,
  working,
}: {
  demo: boolean
  initial: string
  working: boolean
  placePhoto: (key: string, where: string) => void
  uploadPhoto: (file: File, where: string) => Promise<void>
  d: Design
  b?: Block
  apply: (d: Design, index?: number) => void
  close: () => void
  p: Project
  add: (kind: Kind, n: number) => void
}) {
  const where = initial.startsWith('Photo ')
    ? initial.slice(6)
    : initial.startsWith('Media ')
      ? 'media-' + initial.slice(6)
      : ''
  const [tab, choose] = useState(where ? 'Assets' : initial),
    [filter, setFilter] = useState(''),
    [type, setType] = useState('All'),
    [limit, more] = useState(28)
  const [icons, setIcons] = useState<string[]>([]),
    [art, setArt] = useState<string[]>([])
  const [photos, store] = useState<Awaited<ReturnType<typeof photoIndex>>>({})
  const [liked, like] = useState<string[]>(() => JSON.parse(localStorage.getItem('br-liked') || '[]'))
  const [recent] = useState<string[]>(() => JSON.parse(localStorage.getItem('br-recent') || '[]'))
  const [scope, setScope] = useState('All')
  const [sample, setSample] = useState<{ title: string; node: ReactNode; act: () => void } | null>(null)
  const preview = (design: Design, small: boolean) => {
    const page =
      (tab === 'Themes' && design.pages.find((page) => b && page.content.includes(b))) || design.pages[0]
    return (
      <div className={small ? 'mini-canvas' : 'library-preview'} inert={small}>
        <Canvas
          preview
          thumbnail
          d={design}
          page={page}
          select={() => {}}
          selected={0}
          reorder={() => {}}
          go={() => {}}
        />
      </div>
    )
  }
  const fragment = (blocks: Block[]) => ({ ...d, pages: [{ ...d.pages[0], content: blocks }] })
  useEffect(() => {
    if (tab === 'Photos') photoIndex().then(store)
    if (tab === 'Icons') void import('./icons.json').then((m) => setIcons(m.default))
    if (tab === 'Illustrations' || tab === 'Decorations')
      void import('./art.json').then((m) => setArt(m.default))
  }, [tab])
  const change = (s: string) => {
    choose(s)
    setType('All')
    more(28)
    setFilter('')
    setSample(null)
  }
  const put = (patch: Partial<Props>) => {
    if (b)
      apply({
        ...d,
        pages: d.pages.map((page) => ({
          ...page,
          content: page.content.map((o) => (o === b ? { ...o, props: { ...o.props, ...patch } } : o)),
        })),
      })
  }
  const media = (key: string) => {
    if (where) {
      placePhoto(key, where)
      return
    }
    if (!b) return
    if (tab === 'Icons' && ['Header', 'Hero', 'CTA', 'Button', 'Banner', 'Modal'].includes(b.type))
      put({ icon: key.slice(5), ...(b.type === 'Header' ? { image: '' } : {}) })
    else put({ image: key })
  }
  const token = (patch: Partial<Design['theme']>) => apply({ ...d, theme: { ...d.theme, ...patch } })
  let list: {
    title: string
    id: string
    view: (small: boolean) => ReactNode
    act: () => void
    keywords: string
    credit?: PhotoCredit
  }[] = []
  function push(
    title: string,
    view: (small: boolean) => ReactNode,
    act: () => void,
    keywords = '',
    credit?: PhotoCredit,
  ) {
    const id = tab + '|' + title
    if ((scope === 'Favourites' && !liked.includes(id)) || (scope === 'Recent' && !recent.includes(id)))
      return
    if (!(title + ' ' + keywords).toLowerCase().includes(filter.toLowerCase())) return
    list.push({ title, view, act, id, keywords, credit })
  }
  const ranked = useMemo(() => rank(p), [p])
  const best = ranked[0]
  const recommendation = useMemo(() => compose(best, p), [best, p])
  const options =
    tab === 'Templates'
      ? industries
      : tab === 'Components'
        ? kinds
        : tab === 'Effects'
          ? ['Animation', 'Shadow', 'Hover', 'Border']
          : []
  if (tab === 'Templates')
    for (const t of templates) {
      if (type !== 'All' && type !== t.category) continue
      push(
        t.key,
        (small) => {
          const design = compose(t, p)
          if (small) design.pages[0].content = design.pages[0].content.slice(0, 3)
          return preview(design, small)
        },
        () => {
          if (
            confirm(
              'Replace the current pages with ' +
                t.key +
                '? Uploads and previously approved designs will be kept.',
            )
          )
            apply({ ...compose(t, p), assets: d.assets }, 0)
        },
        t.parts.join(' ') + (best === t ? ' BR recommended' : ''),
      )
    }
  if (tab === 'Themes')
    themes.forEach((t, i) =>
      push(
        t.theme,
        (small) => (small ? <Swatch i={i} /> : preview(applyTheme(d, t), false)),
        () => apply(applyTheme(d, t)),
      ),
    )
  if (tab === 'Buttons')
    for (const [i, scale] of [1, 0.8, 0.9, 1.15, 1.3].entries())
      buttons.forEach((s) =>
        push(
          s + (i ? ' · ' + Math.round(scale * 100) + '%' : ''),
          (small) => (
            <div
              className="button-example"
              style={{ background: d.theme.background, fontSize: (small ? 11 : 16) * scale }}
            >
              <span
                className="site-button"
                style={
                  {
                    '--button-bg': d.theme.primary,
                    '--button-color': 'white',
                    '--button-radius': '9px',
                    '--accent-site': d.theme.accent,
                  } as React.CSSProperties
                }
                data-style={s}
              >
                {s === 'Icon' ? <Sparkles /> : 'Primary'}
              </span>
            </div>
          ),
          () => token({ button: s, buttonScale: scale }),
        ),
      )
  if (tab === 'Components' || tab === 'Variants') {
    for (const k of kinds) {
      if ((tab === 'Variants' && b?.type !== k) || (type !== 'All' && k !== type)) continue
      for (let n = 0; n < counts[k]; n++) {
        if (type === 'All' && tab === 'Components' && n > 0) continue
        push(
          displayName(k) + ' · ' + variantName(k, n) + ' #' + (n + 1),
          (small) => {
            const example =
              tab === 'Variants' && b
                ? {
                    ...b,
                    props: { ...b.props, ...(k === 'Header' ? switchVariant(b, n) : variant(k, n)) },
                  }
                : block(k, {}, n)
            return preview(fragment([example]), small)
          },
          () => {
            if (tab === 'Variants' && b) put(switchVariant(b, n))
            else add(k, n)
          },
          k,
        )
      }
    }
  }
  if (tab === 'Assets') {
    products.forEach((s, i) =>
      push(
        s,
        () => <Visual image={'product:' + i} />,
        () => media('product:' + i),
      ),
    )
    push(
      'Arena',
      () => <Visual image="arena" />,
      () => media('arena'),
    )
    for (const a of d.assets.filter((a) => !where || !a.name.toLowerCase().endsWith('.mp4')))
      push(
        a.name,
        () => <Visual image={'upload:' + a.id} video={/mp4$/i.test(a.name)} />,
        () => media('upload:' + a.id),
      )
  }
  const decoration =
    /(?:flower|heart|star|diamond|circle|moon|spark|square|sun|rainbow|ribbon|snow|confetti|leaf|tree|cloud|balloon|spiral|comet|gem|fire|butterfly|crystal|music|wave|plant|blossom|rose|bouquet|daisy|glitter|tulip|globe|shell|clover|lotus|cactus|rain|cherry|feather|crown|wind|petal|mountain|umbrella|rock|bow|glow|lightning)/
  if (tab === 'Illustrations' || tab === 'Icons' || tab === 'Decorations')
    for (const key of tab === 'Icons'
      ? icons
      : tab === 'Decorations'
        ? art.filter((a) => decoration.test(a) && !a.includes('flag-'))
        : art) {
      const img = (tab === 'Icons' ? 'icon:' : 'art:') + key
      push(
        key,
        () => <Visual image={img} />,
        () => media(img),
      )
    }
  if (tab === 'Photos')
    for (const [id, a] of Object.entries(photos)) {
      push(
        a.title + ' · ' + id,
        () => <Visual image={'photo:' + id} />,
        () => media('photo:' + id),
        a.tag,
        a,
      )
    }
  if (tab === 'Fonts')
    fonts.forEach((name, i) =>
      push(
        name + ' + ' + fonts[(i + 1) % fonts.length],
        () => <span style={{ fontFamily: font(name), fontSize: 22 }}>Aa Bb</span>,
        () => token({ heading: name, body: fonts[(i + 1) % fonts.length] }),
      ),
    )
  for (let i = 1; i <= 200; i++) {
    if (tab === 'Shapes' && i <= 150)
      push(
        'Abstract ' + i,
        () => <Visual image={'shape:' + i} />,
        () => media('shape:' + i),
      )
    if (tab === 'Palettes') {
      const [primary, secondary, accent] = palette(i)
      push(
        'Palette ' + i,
        () => (
          <div className="colour-bars">
            {[primary, secondary, accent].map((c) => (
              <i key={c} style={{ background: c }} />
            ))}
          </div>
        ),
        () => token({ primary, secondary, accent }),
      )
    }
    if (tab === 'Gradients')
      push(
        'Gradient ' + i,
        () => <div style={{ background: gradient(i) }} />,
        () => put({ gradient: String(i), pattern: '' }),
      )
    if ((tab === 'Patterns' && i <= 150) || (tab === 'Textures' && i <= 100))
      push(
        tab + ' ' + i,
        () => <div style={pattern(i, tab === 'Textures')} />,
        () => put({ pattern: tab + ':' + i, gradient: '' }),
      )
    if (tab === 'Effects')
      for (const x of options) {
        if ((type !== 'All' && type !== x) || i > (x === 'Border' ? 30 : 50)) continue
        push(
          x + ' ' + i,
          () => (
            <span
              className="site-button"
              data-hover={x === 'Hover' ? i % 5 : -1}
              style={{
                ...effects(x === 'Animation' ? i : 0, i),
                background: '#633fed',
                color: 'white',
                boxShadow: x === 'Shadow' ? shadow(i) : '',
                border: x === 'Border' ? border(i, '#241350') : '',
                animationIterationCount: 'infinite',
              }}
            >
              Preview
            </span>
          ),
          () => put({ [x === 'Animation' ? 'motion' : x.toLowerCase()]: i }),
        )
      }
  }
  if (scope === 'Recent') list = list.sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id))
  const canPreview = ['Variants', 'Templates', 'Components', 'Themes'].includes(tab)
  const applyEntry = (entry: (typeof list)[number]) => {
    localStorage.setItem(
      'br-recent',
      JSON.stringify([entry.id, ...recent.filter((a) => a !== entry.id)].slice(0, 80)),
    )
    entry.act()
    close()
  }
  const inspect = (entry: (typeof list)[number]) =>
    setSample({ title: entry.title, node: entry.view(false), act: () => applyEntry(entry) })
  const suggested =
    tab === 'Templates'
      ? list.find((a) => a.title === best.key)
      : tab === 'Themes'
        ? list.find((a) => a.title === recommendation.theme.theme)
        : tab === 'Variants' && b
          ? list[recommendation.pages[0].content.find((c) => c.type === b.type)?.props.variant || 0]
          : tab === 'Buttons'
            ? list.find((a) => a.title === d.theme.button)
            : tab === 'Components'
              ? list.find((a) => best.parts.some((k) => a.title.startsWith(displayName(k))))
              : undefined
  const context = projectContext(p)
  const br = useBR(JSON.stringify([p.id, context, tab, scope, filter, type, b?.props.id, d.theme.theme]))
  async function recommend() {
    const available = new Map(list.map((entry) => [entry.title, entry]))
    const entries =
      tab === 'Templates'
        ? ranked.flatMap((t) => (available.has(t.key) ? [available.get(t.key)!] : []))
        : list
    // Keep the closest candidates, then sample across remaining families and treatments.
    const shortlist =
      entries.length <= 30
        ? entries
        : [
            ...entries.slice(0, 12),
            ...Array.from(
              { length: 18 },
              (_, i) => entries[12 + Math.floor((i * (entries.length - 12)) / 18)],
            ),
          ]
    if (suggested && !shortlist.includes(suggested)) shortlist[shortlist.length - 1] = suggested
    const options = shortlist.map((entry) => entry.title)
    const result = await br.run({
      task: 'pick',
      demo,
      context,
      question:
        'Choose the most suitable ' +
        tab +
        ' option for this website, its features, style and audience. Current design: ' +
        d.theme.theme +
        '.',
      options,
      multi: false,
      current: '',
    })
    if (result) inspect(shortlist[options.indexOf(decodeChoice(result.options[0], options))])
  }
  if (sample)
    return (
      <Modal title={sample.title} wide close={close}>
        {br.result && (
          <small role="status">
            BR · {br.result.provider} · Preview this suggestion before applying.
          </small>
        )}
        {sample.node}
        <div className="row between">
          <button
            className="link"
            onClick={() => {
              br.clear()
              setSample(null)
            }}
          >
            ← Back to library
          </button>
          <button className="link" onClick={sample.act}>
            Apply selection →
          </button>
        </div>
      </Modal>
    )
  return (
    <Modal title="Design Library" wide close={close}>
      {where && (
        <div className="row between">
          <b>
            {where === 'new'
              ? 'Add an image to this page'
              : where === 'append'
                ? 'Add a gallery image'
                : 'Replace selected image'}
          </b>
          <label className="part-upload">
            {working ? 'Uploading…' : 'Upload image'}
            <input
              aria-label="Upload a new image"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              disabled={working}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void uploadPhoto(f, where)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      )}
      <div className="ed-tabs">
        {tabs
          .filter(
            (tab) =>
              !where ||
              ['Assets', 'Photos', 'Icons', 'Illustrations', 'Decorations', 'Shapes'].includes(tab),
          )
          .map((s) => (
            <button key={s} className={s === tab ? 'on' : ''} onClick={() => change(s)}>
              {s}
            </button>
          ))}
      </div>
      <div className="ed-filter row">
        <Search />
        <input
          placeholder={'Search ' + tab.toLowerCase()}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {!!options.length && (
          <select
            aria-label="Filter type"
            value={type}
            onChange={(e) => {
              setType(e.target.value)
              more(28)
            }}
          >
            {['All', ...options].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        <select aria-label="Library history" value={scope} onChange={(e) => setScope(e.target.value)}>
          <option>All</option>
          <option>Favourites</option>
          <option>Recent</option>
        </select>
      </div>
      {(suggested || canPreview || tab === 'Buttons') && list.length > 0 && (
        <button className="link" onClick={br.loading ? br.clear : recommend}>
          <Sparkles />
          {br.loading
            ? 'BR is comparing options… Cancel'
            : 'Let BR Select · Match your brief and project style'}
        </button>
      )}
      {br.error && (
        <div role="status">
          <small>{br.error}</small>
          {suggested && (
            <button className="link" onClick={() => inspect(suggested)}>
              Preview built-in match
            </button>
          )}
        </div>
      )}
      {tab === 'Components' && (
        <small>
          Select a component family in the filter to see all its variants. Click a tile to add it.
        </small>
      )}
      {tab === 'Photos' && (
        <small>
          {Object.keys(photos).filter((k) => k.startsWith('br-')).length} local CC0 photos and online
          NASA references · Check credits before publication.
        </small>
      )}
      {tab === 'Themes' && (
        <small>
          Choose a layout, type style and palette. Use the eye to try it with your own content.
        </small>
      )}
      <div className={'library-grid' + (tab === 'Themes' ? ' theme-gallery' : '')}>
        {list.slice(0, limit).map((entry) => {
          const { id, title, view, credit } = entry
          return (
            <article key={id}>
              <div className="sample" inert>
                {view(true)}
              </div>
              <button className="apply-entry" onClick={() => applyEntry(entry)}>
                {title}
              </button>
              {credit && (
                <a className="ed-credit" href={credit.source} target="_blank" rel="noreferrer">
                  {credit.by} · Source ↗
                </a>
              )}
              {canPreview && (
                <button
                  className="ed-inspect"
                  aria-label={'Preview ' + title}
                  onClick={() => {
                    br.clear()
                    inspect(entry)
                  }}
                >
                  <Eye />
                </button>
              )}
              <button
                className="ed-like"
                aria-label={'Favourite ' + title}
                onClick={() => {
                  const next = liked.includes(id) ? liked.filter((a) => a !== id) : [...liked, id]
                  localStorage.setItem('br-liked', JSON.stringify(next))
                  like(next)
                }}
              >
                <Heart fill={liked.includes(id) ? '#7038fd' : 'white'} />
              </button>
            </article>
          )
        })}
        {!list.length && <small>No matching results</small>}
      </div>
      <div className="row between">
        <small>{list.length} results</small>
        {limit < list.length && (
          <button className="link" onClick={() => more(limit + 40)}>
            <Plus />
            Show more
          </button>
        )}
      </div>
    </Modal>
  )
}
