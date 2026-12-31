import { useRef, useState, lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Monitor,
  Tablet,
  Smartphone,
  Undo2,
  Redo2,
  Eye,
  Maximize2,
  ArrowLeft,
  Check,
  FileText,
  SlidersHorizontal,
  Layers,
  Palette,
  Type,
  MousePointer2,
  Image,
  UploadCloud,
  Plus,
  Sparkles,
  CodeXml,
  Folder,
  Lock,
  LayoutGrid,
  Settings2,
  X,
  GripVertical,
  Box,
  ImagePlus,
  Pencil,
} from 'lucide-react'
import { Brand, Button, Modal, CopyAction } from '../ui'
import { brief, draftText, type Project } from '../model'
import { useProjects, flush } from '../api'
import { layout, type Design, type Block, type Kind, type Props } from './schema'
import { StudioDraft } from '../draft'
import { DesignCheck, Questions } from '../design-check'
import { block, buttons, fonts, fontCSS, themes } from './library'
import EditAssistant from './edit-assistant'
import { rank, compose } from './templates'
import { Canvas } from './canvas'
import { Fold, Choose, Inspector, Notes, Color, Numeric } from './controls'
import { Catalogue, products, Swatch } from './catalogue'
import { upload, Visual } from './media'
import Technical from './technical'
import { BriefChoice } from '../deck'
import { ElementInspector } from './element-inspector'
import { imagePart, replaceImage, mediaKey, slot, heroTypes } from './elements'
import { applyTheme, themeBlock } from './themes'
import './studio.css'
import './visuals.css'
const CreateVisual = lazy(() => import('./create-visual'))
const Reference = lazy(() => import('./reference'))
type Args = {
  project: Project
  save: (p: Project) => void
  demo: boolean
  tech: boolean
  guided: boolean
}
const stages = ['Design', 'Canvas', 'Properties']
export default function Studio({ project: p, save, demo, tech, guided }: Args) {
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const [seed] = useState(() => p.design || compose(rank(p)[0], p))
  const destination = useLocation().state?.library
  const [dialog, show] = useState(''),
    [catalogue, library] = useState(
      destination === 'Templates' ? 'Templates' : destination === 'Design Library' ? 'Components' : '',
    ),
    [pi, pageIndex] = useState(0),
    [si, setIndex] = useState(seed.pages[0].content[4]?.type === 'Banner' ? 4 : 1)
  const [device, resize] = useState('Desktop'),
    [panel, tab] = useState(1),
    [full, max] = useState(false),
    [preview, play] = useState(false),
    [notes, showNotes] = useState(false)
  const [maker, create] = useState('')
  const [editingAsset, editAsset] = useState<Design['assets'][number]>()
  const [name, setName] = useState(''),
    [toast, notify] = useState('')
  const [history, remember] = useState<{ past: Design[]; future: Design[] }>({ past: [], future: [] })
  const [working, wait] = useState(false)
  const [selection, setPart] = useState({ id: '', part: 'section' })
  const inspector = useRef<HTMLElement>(null)
  function focus(key: string, id = b?.props.id) {
    setPart({ id: id || '', part: key })
    showNotes(false)
    if (inspector.current) inspector.current.scrollTop = 0
  }
  function select(index: number, key = 'section') {
    setIndex(index)
    focus(key, page.content[index]?.props.id)
  }
  function inspect(index: number, key?: string) {
    if (!key) {
      setIndex(index)
      return
    }
    select(index, key)
    if (key && key !== 'section' && !full && window.matchMedia('(max-width:880px)').matches) tab(2)
  }
  const latest = useRef(p),
    scroller = useRef<HTMLDivElement>(null)
  latest.current = p
  const state = useProjects(),
    d = p.design || seed,
    t = d.theme
  const page = d.pages[pi] || d.pages[0],
    selected = Math.min(si, page.content.length - 1),
    b = page.content[selected]
  const part = b?.props.id === selection.id ? selection.part : 'section'
  const currentKey = b
    ? part.startsWith('media-')
      ? mediaKey(b.props, b.type, slot(part))
      : b.props.image
    : ''
  const original = d.assets.find((a) => 'upload:' + a.id === currentKey)
  const canReplace =
    !!b && (imagePart(part) || part === 'logo' || heroTypes.includes(b.type) || b.type === 'Image')
  function openMaker(mode: string) {
    editAsset(original)
    create(mode)
  }
  const same = JSON.stringify(p.approvedDesign) === JSON.stringify(d)
  useEffect(() => {
    if (!p.design && !tech) save({ ...p, design: seed })
  }, [p, save, seed, tech])
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => notify(''), 3400)
      return () => clearTimeout(timer)
    }
  }, [toast])
  useEffect(() => {
    if (tech) window.scrollTo(0, 0)
  }, [tech])
  function commit(next: Design, nextPage?: number) {
    const valid = layout.safeParse(next)
    if (!valid.success) {
      notify('Check this edit: ' + valid.error.issues[0].message)
      return
    }
    if (JSON.stringify(next) === JSON.stringify(d)) return
    remember({ past: [...history.past.slice(-39), d], future: [] })
    save({
      ...latest.current,
      design: next,
      skipDesign: false,
      designQA: p.designQA && { ...p.designQA, confirmed: false },
    })
    if (nextPage !== undefined) {
      pageIndex(nextPage)
      select(next.pages[nextPage]?.content[4]?.type === 'Banner' ? 4 : 0)
    }
  }
  function travel(undo: boolean) {
    const target = undo ? history.past.at(-1) : history.future[0]
    if (!target) return
    remember(
      undo
        ? { past: history.past.slice(0, -1), future: [d, ...history.future] }
        : { past: [...history.past, d], future: history.future.slice(1) },
    )
    const nextPage = Math.min(pi, target.pages.length - 1)
    const at = target.pages[nextPage].content.findIndex((a) => a.props.id === b?.props.id)
    save({
      ...p,
      design: target,
      skipDesign: false,
      designQA: p.designQA && { ...p.designQA, confirmed: false },
    })
    pageIndex(nextPage)
    select(at >= 0 ? at : Math.max(0, selected))
  }
  function blocks(content: Block[]) {
    commit({ ...d, pages: d.pages.map((a) => (a === page ? { ...a, content } : a)) })
  }
  function patch(props: Partial<Props>) {
    if (b) blocks(page.content.map((a) => (a === b ? { ...a, props: { ...a.props, ...props } } : a)))
  }
  function choosePhoto(where: string) {
    library('Photo ' + where)
  }
  function placeImage(key: string, where: string, asset?: Design['assets'][number]) {
    const current = latest.current.design || d
    const at = current.pages.findIndex((v) => v.id === page.id)
    if (at < 0) return
    const content = current.pages[at].content.slice()
    const pos = content.findIndex((c) => c.props.id === b?.props.id)
    const source = content[pos]
    const index = where === 'new' ? pos + 1 : pos
    let target = where
    if (where === 'new') {
      const next = block('Image', { image: key })
      content.splice(index, 0, next)
      target = 'image'
      setTimeout(
        () =>
          document
            .querySelector('[data-block="' + next.props.id + '"]')
            ?.scrollIntoView({ block: 'center' }),
        100,
      )
    } else if (source) {
      const props = { ...source.props }
      if (where === 'append') {
        target = 'media-' + props.items.length
        props.items = [...props.items, 'Image ' + (props.items.length + 1)]
      }
      content[index] = { ...source, props: { ...props, ...replaceImage(source, target, key) } }
    } else return
    const next = {
      ...current,
      pages: current.pages.map((v, i) => (i === at ? { ...v, content } : v)),
      assets: asset ? [...current.assets, asset] : current.assets,
    }
    commit(next)
    setIndex(index)
    focus(target, content[index].props.id)
    tab(1)
  }
  async function uploadPhoto(file: File, where: string) {
    if (working) return
    wait(true)
    try {
      const id = await upload(file, demo)
      placeImage('upload:' + id, where, {
        id,
        name: file.name.length > 190 ? file.name.slice(0, 176) + file.name.slice(-14) : file.name,
        include: true,
        reference: '',
      })
      library('')
    } catch (e) {
      notify((e as Error).message)
    } finally {
      wait(false)
    }
  }
  function tokens(theme: Partial<Design['theme']>) {
    commit({ ...d, theme: { ...t, ...theme } })
  }
  function action(s: string) {
    if (!b) return
    const list = page.content.slice()
    let at = selected
    if (s === 'Remove') {
      list.splice(at, 1)
      at = Math.max(0, at - 1)
    } else if (s === 'Duplicate') {
      list.splice(++at, 0, { ...b, props: { ...b.props, id: crypto.randomUUID() } })
    } else {
      at = Math.max(0, Math.min(list.length - 1, selected + (s === 'Up' ? -1 : 1)))
      list.splice(at, 0, ...list.splice(selected, 1))
    }
    blocks(list)
    select(at)
  }
  function add(kind: Kind, n = 0) {
    const list = page.content.slice(),
      next = block(kind, {}, n)
    list.splice(selected + 1, 0, next)
    blocks(list)
    select(selected + 1)
    tab(1)
    setTimeout(
      () =>
        document
          .querySelector('[data-block="' + next.props.id + '"]')
          ?.scrollIntoView({ block: 'center' }),
      120,
    )
  }
  function go(dest: string, from?: string) {
    const at = from ? page.content.findIndex((a) => a.props.id === from) : selected
    const index = d.pages.findIndex(
      (a) =>
        a.name.toLowerCase() === dest.toLowerCase() ||
        (dest === 'Home' && a === d.pages[0]) ||
        (dest === 'Shop' && a.name === 'Products'),
    )
    if (index >= 0) {
      pageIndex(index)
      select(0)
      scroller.current?.scrollTo(0, 0)
      return
    }
    const target =
      dest === 'Next section'
        ? page.content[at + 1]
        : page.content.find((a) => a.type === dest || a.props.title === dest)
    if (target)
      document
        .querySelector('[data-block="' + target.props.id + '"]')
        ?.scrollIntoView({ block: 'center' })
    else notify(dest + ' · Prototype action only')
  }
  function approve() {
    save({ ...p, design: d, approvedDesign: d, skipDesign: false })
    show('')
    setConfirming(true)
  }
  async function incoming(files: FileList | null, asReference = false) {
    if (!files?.length || working) return
    wait(true)
    try {
      const incomingFiles = Array.from(files)
      for (const file of incomingFiles) {
        const id = await upload(file, demo)
        const current = latest.current.design || seed
        const next = {
          ...current,
          assets: [
            ...current.assets,
            {
              id,
              name: file.name.length > 190 ? file.name.slice(0, 176) + file.name.slice(-14) : file.name,
              include: true,
              reference: '',
            },
          ],
        }
        latest.current = { ...latest.current, design: next }
        commit(next)
        if (
          incomingFiles.length === 1 &&
          (asReference ||
            (/screen[ _-]?(shot|capture)|clipboard|reference/i.test(file.name) &&
              /^image\/(png|jpeg|webp)$/.test(file.type)))
        ) {
          show(id)
          return
        }
      }
      notify('Upload saved. Choose a file to place or annotate it.')
    } catch (e) {
      notify((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const close = () => {
    show('')
  }
  const bar = (
    <>
      <header className="ed-top">
        <Brand />
        <nav>
          <Link to={demo ? '/' : '/workspace'}>
            <Folder />
            Projects
          </Link>
          <Link to="#design" className={!tech ? 'current' : ''}>
            <Monitor />
            Visual Requirement Studio
          </Link>
          <Link state={{ confirmDesign: true }} to="#technical" className={tech ? 'current' : ''}>
            <CodeXml />
            Technical
          </Link>
          <Link state={{ confirmDesign: true }} to="#handover">
            <FileText />
            Handover
          </Link>
          {!tech && (
            <button onClick={() => library('Templates')}>
              <LayoutGrid />
              Templates
            </button>
          )}
        </nav>
        <div className="row">
          <span className="ed-avatar">{demo ? 'BR' : p.name[0].toUpperCase()}</span>
          <span>{demo ? 'Demo' : p.name}</span>
        </div>
      </header>
      <div className="ed-sub">
        <Link aria-label="Return to discovery" to={guided ? '#overview' : '#discover'}>
          <ArrowLeft /> <b>Project: {p.name}</b>
          <small>{p.skipDesign ? 'Skipped' : same ? 'Approved' : 'Draft'}</small>
        </Link>
        <div>
          <h1>{tech ? 'Technical Requirement Studio' : 'Visual Requirement Studio'}</h1>
          <p>
            {tech
              ? 'Define what happens in real situations and decide what still needs review.'
              : 'Make design decisions visually and turn them into a clear, structured brief.'}
          </p>
        </div>
        <div className="ed-save">
          <button
            onClick={() => {
              if (demo) notify('Temporary demo · sign up to save projects.')
              else
                void flush()
                  .then(() => notify('Changes saved.'))
                  .catch((e) => notify(e.message))
            }}
          >
            <Check />
            {demo ? 'Demo draft' : state.error ? 'Save failed' : state.pending ? 'Saving…' : 'Saved'}
          </button>
          <small>{demo ? 'Temporary session' : 'Auto-save on'}</small>
        </div>
        <button
          className="stage-skip"
          onClick={() => {
            if (tech) {
              save({ ...p, skipTechnical: true, ...(!p.design ? { skipDesign: true } : {}) })
              navigate(guided && (p.skipDesign || !p.design) ? '#basics' : '#review')
            } else {
              save({ ...p, skipDesign: true })
              navigate('#technical')
            }
          }}
        >
          {tech ? 'Skip Technical' : 'Skip Design'} →
        </button>
        {tech && <DesignCheck p={p} save={save} />}
        {!tech && (
          <Button variant="outline" onClick={approve}>
            {same && !p.skipDesign ? 'Approved' : 'Approve design'}
          </Button>
        )}
        {guided ? (
          <BriefChoice p={p} stage={tech ? 'technical' : 'design'} open={() => show('Project brief')} />
        ) : (
          <Button onClick={() => show('Project brief')}>
            <FileText />
            Generate Brief
          </Button>
        )}
      </div>
    </>
  )
  let content: ReactNode
  if (tech) content = <Technical p={p} save={save} demo={demo} />
  else
    content = (
      <>
        <div className="ed-mobile-nav">
          {stages.map((s, i) => (
            <button className={panel === i ? 'on' : ''} key={s} onClick={() => tab(i)}>
              {s}
            </button>
          ))}
        </div>
        <div className={'ed-grid ed-tab-' + panel + (full ? ' ed-full' : '')}>
          <aside className="ed-left">
            <div className="ed-section-head">
              <SlidersHorizontal />
              <div>
                <b>Design Choices</b>
                <small>Choose the visual direction for your website.</small>
              </div>
            </div>
            <Fold title="Theme" initial icon={<Layers />}>
              <div className="choices theme-choices">
                {[...new Set([themes.indexOf(themes.find((x) => x.theme === t.theme)!), 0, 1, 2, 3])]
                  .filter((i) => i >= 0)
                  .slice(0, 4)
                  .map((i) => (
                    <button
                      key={i}
                      className={themes[i].theme === t.theme ? 'picked' : ''}
                      onClick={() => commit(applyTheme(d, themes[i]))}
                    >
                      <Swatch i={i} />
                      {themes[i].theme}
                      {themes[i].theme === t.theme && <Check />}
                    </button>
                  ))}
              </div>
              <button className="more-choice" onClick={() => library('Themes')}>
                All themes →
              </button>
            </Fold>
            <Fold title="Button Style" initial icon={<MousePointer2 />}>
              <div className="choices">
                {[...new Set([t.button, ...buttons])].slice(0, 4).map((s) => (
                  <button
                    key={s}
                    className={s === t.button ? 'picked' : ''}
                    onClick={() => tokens({ button: s, buttonScale: 1 })}
                  >
                    <span className="site-button" data-style={s}>
                      Primary
                    </span>
                    {s}
                    {s === t.button && <Check />}
                  </button>
                ))}
              </div>
              <button className="more-choice" onClick={() => library('Buttons')}>
                All styles →
              </button>
            </Fold>
            <Fold title="Colors" initial icon={<Palette />}>
              <div className="swatches">
                {(['primary', 'secondary', 'accent', 'background'] as const).map((k) => (
                  <Color
                    key={k}
                    label={k}
                    value={t[k]}
                    set={(s) =>
                      tokens({ [k]: s, ...(k === 'background' && { gradient: '', pattern: '' }) })
                    }
                  />
                ))}
              </div>
              <button className="more-choice" onClick={() => library('Palettes')}>
                Palettes →
              </button>
            </Fold>
            <Fold title="Fonts" initial icon={<Type />}>
              <div className="global-fonts">
                <Choose
                  label="Heading font"
                  opts={fonts}
                  value={t.heading}
                  set={(heading) => tokens({ heading })}
                />
                <Choose label="Body font" opts={fonts} value={t.body} set={(body) => tokens({ body })} />
              </div>
            </Fold>
            <Fold title={'Uploaded Assets (' + d.assets.length + ')'} initial icon={<Image />}>
              <div className="br-actions br-entry">
                <button onClick={() => openMaker('generate')}>
                  <ImagePlus /> AI image
                </button>
                <button onClick={() => openMaker('scene')}>
                  <Box /> 3D studio
                </button>
              </div>
              <label className="br-reference">
                <Image /> Analyse a screenshot
                <input
                  hidden
                  aria-label="Analyse screenshot"
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  onChange={(e) => {
                    void incoming(e.target.files, true)
                    e.target.value = ''
                  }}
                />
              </label>
              <div className="asset-tray">
                {d.assets.map((a) => (
                  <button key={a.id} onClick={() => show(a.id)}>
                    <Visual image={'upload:' + a.id} video={/mp4$/i.test(a.name)} />
                    <small>{a.name}</small>
                  </button>
                ))}
                {[0, 8, 7, 2].map((i) => (
                  <button
                    title={'Use ' + products[i]}
                    key={i}
                    onClick={() =>
                      patch(replaceImage(b, imagePart(part) ? part : 'image', 'product:' + i))
                    }
                  >
                    <Visual image={'product:' + i} />
                    <small>{products[i]}</small>
                  </button>
                ))}
              </div>
              <label
                className="drop-assets"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  void incoming(e.dataTransfer.files)
                }}
              >
                <UploadCloud />
                <span>
                  {working ? 'Uploading…' : 'Drop files here or click to upload'}
                  <small>PNG, JPG, SVG, WebP, MP4 · 10 MB each</small>
                </span>
                <input
                  aria-label="Upload files"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/svg+xml,video/mp4"
                  onChange={(e) => {
                    void incoming(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
            </Fold>
            <Fold title="Design tokens" icon={<Settings2 />}>
              <Color label="Text" value={t.ink} set={(ink) => tokens({ ink })} />
              {(
                [
                  'headingWeight',
                  'bodyWeight',
                  'line',
                  'tracking',
                  'radius',
                  'depth',
                  'border',
                  'space',
                  'shadow',
                  'motion',
                  'hover',
                ] as const
              ).map((k) => (
                <Numeric
                  key={k}
                  label={k}
                  value={t[k]}
                  max={
                    k === 'line'
                      ? 3
                      : k === 'tracking' || k === 'border'
                        ? 10
                        : k.includes('Weight')
                          ? 1000
                          : k === 'space'
                            ? 60
                            : 50
                  }
                  step={k === 'line' ? 0.1 : 1}
                  set={(n) => tokens({ [k]: n })}
                />
              ))}
              <button className="link" onClick={() => tokens({ gradient: '', pattern: '' })}>
                Clear background effects
              </button>
            </Fold>
            <button className="ed-library" onClick={() => library('Components')}>
              <LayoutGrid />
              Design Library
            </button>
          </aside>
          <main className="ed-middle">
            <div className="ed-tools">
              <b>
                <Monitor /> Website Preview
              </b>
              {(
                [
                  ['Desktop', Monitor],
                  ['Tablet', Tablet],
                  ['Mobile', Smartphone],
                ] as const
              ).map(([s, I]) => (
                <button title={s} className={device === s ? 'on' : ''} key={s} onClick={() => resize(s)}>
                  <I />
                  <span>{s}</span>
                </button>
              ))}
              <i />
              <button title="Undo" disabled={!history.past.length} onClick={() => travel(true)}>
                <Undo2 />
              </button>
              <button title="Redo" disabled={!history.future.length} onClick={() => travel(false)}>
                <Redo2 />
              </button>
              <button title={full ? 'Collapse canvas' : 'Expand canvas'} onClick={() => max(!full)}>
                {full ? <X /> : <Maximize2 />}
              </button>
            </div>
            <div className="ed-browser">
              <div className="ed-address">
                <i />
                <i />
                <i />
                <div>
                  <Lock />
                  <span title="Preview only · sample content needs review">
                    preview.briefready.local /
                  </span>
                  <select
                    aria-label="Select page"
                    value={page.id}
                    onChange={(e) => {
                      if (e.target.value === 'new-page') {
                        setName('')
                        show('Pages')
                        return
                      }
                      if (e.target.value === 'new-image') {
                        choosePhoto('new')
                        return
                      }
                      pageIndex(d.pages.findIndex((a) => a.id === e.target.value))
                      scroller.current?.scrollTo(0, 0)
                      select(0)
                    }}
                  >
                    {d.pages.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                    {!preview && (
                      <optgroup label="Create">
                        <option value="new-page">+ New page</option>
                        <option value="new-image">+ Add image</option>
                      </optgroup>
                    )}
                  </select>
                  {!preview && (
                    <button
                      className="top-photo"
                      title="Add image to page"
                      onClick={() => choosePhoto('new')}
                    >
                      <Image />
                      <span>Add image</span>
                    </button>
                  )}
                  <button
                    title="Manage pages"
                    onClick={() => {
                      setName('')
                      show('Pages')
                    }}
                  >
                    <Plus />
                  </button>
                </div>
                <button
                  title={preview ? 'Back to editor' : 'Preview mode'}
                  onClick={() => play(!preview)}
                >
                  {preview ? <Pencil /> : <Eye />}
                </button>
              </div>
              <div className="ed-scroll" ref={scroller}>
                <div className={'device device-' + device}>
                  <Canvas
                    key={page.id + preview}
                    d={d}
                    page={page}
                    preview={preview}
                    live3D
                    select={inspect}
                    movePart={patch}
                    removePicture={(key) => b && patch(replaceImage(b, key, ''))}
                    addPicture={(index, key) => {
                      select(index, key)
                      choosePhoto(key)
                    }}
                    part={part}
                    selected={selected}
                    go={go}
                    reorder={blocks}
                  />
                  {!page.content.length && (
                    <button className="ed-library" onClick={() => library('Components')}>
                      Add first component
                    </button>
                  )}
                </div>
              </div>
              <div className="ed-dock">
                {preview ? (
                  <button className="link" onClick={() => play(false)}>
                    <Pencil />
                    Return to editing
                  </button>
                ) : (
                  <>
                    <button className="on" title="Layers and order" onClick={() => show('Layers')}>
                      <Layers />
                    </button>
                    <button title="Add component" onClick={() => library('Components')}>
                      <Plus />
                    </button>
                    <button title="Add text" onClick={() => add('Text')}>
                      <Type />
                    </button>
                    <button title="Add image" onClick={() => choosePhoto('new')}>
                      <Image />
                    </button>
                    <button title="Generate with BR" onClick={() => openMaker('generate')}>
                      <ImagePlus />
                    </button>
                    <button title="Open 3D studio" onClick={() => openMaker('scene')}>
                      <Box />
                    </button>
                    <button title="Design library" onClick={() => library('Themes')}>
                      <LayoutGrid />
                    </button>
                    <button
                      className="link"
                      onClick={() => {
                        show('Ask BR to edit')
                      }}
                    >
                      <Sparkles />
                      Ask BR
                    </button>
                    <small>Drag to rearrange sections</small>
                  </>
                )}
              </div>
            </div>
          </main>
          <aside className="ed-right" ref={inspector}>
            <div className="ed-switch">
              <button className={!notes ? 'on' : ''} onClick={() => showNotes(false)}>
                <SlidersHorizontal />
                Properties
              </button>
              <button className={notes ? 'on' : ''} onClick={() => showNotes(true)}>
                <FileText />
                Requirement Brief
              </button>
            </div>
            {!notes &&
              b &&
              (part === 'section' ? (
                <Inspector
                  key={b.props.id}
                  block={b}
                  d={d}
                  patch={patch}
                  open={library}
                  act={action}
                  focus={focus}
                />
              ) : (
                <ElementInspector
                  key={b.props.id + part}
                  project={p}
                  demo={demo}
                  b={b}
                  d={d}
                  part={part}
                  patch={patch}
                  focus={focus}
                  open={library}
                  create={openMaker}
                  choosePhoto={choosePhoto}
                  working={working}
                  uploadPhoto={uploadPhoto}
                />
              ))}
            {(part === 'section' || notes) && <Notes d={d} current={same} b={b} />}
            {notes && (
              <>
                <pre>{brief({ ...p, design: d })}</pre>
                <CopyAction value={brief({ ...p, design: d })} />
              </>
            )}
            <button className="approve-inline" onClick={() => show('Review design')}>
              <Check />
              {same ? 'All design decisions are approved.' : 'Review & approve design decisions'}
            </button>
          </aside>
        </div>
      </>
    )
  const asset = d.assets.find((a) => a.id === dialog)
  return (
    <div className="vstudio">
      <style>{fontCSS}</style>
      {bar}
      {confirming && (
        <Questions
          p={p}
          save={save}
          close={() => setConfirming(false)}
          advance={() => navigate('#technical')}
          openBrief={guided ? () => show('Project brief') : undefined}
        />
      )}
      {content}
      {toast && (
        <div className="ed-toast" role="status">
          {toast}
        </div>
      )}
      {catalogue && (
        <Catalogue
          demo={demo}
          initial={catalogue}
          p={p}
          close={() => library('')}
          d={d}
          b={b}
          add={add}
          placePhoto={placeImage}
          uploadPhoto={uploadPhoto}
          working={working}
          apply={commit}
        />
      )}
      {maker && (
        <Suspense fallback={null}>
          <CreateVisual
            initial={maker}
            original={editingAsset}
            close={() => create('')}
            project={p}
            design={d}
            demo={demo}
            replace={canReplace}
            place={async (blob, where, reference, scene) => {
              if (d.assets.length >= 100) throw Error('Remove an unused asset first.')
              if (where === 'new' && page.content.length >= 90) throw Error('This page is full.')
              const name = (scene ? 'Scene-' : 'BR-image-') + (d.assets.length + 1) + '.png'
              const id = await upload(new File([blob], name, { type: 'image/png' }), demo)
              const asset = { id, name, include: true, reference, scene }
              if (where === 'asset') {
                commit({ ...d, assets: [...d.assets, asset] })
                show(id)
              } else
                placeImage(
                  'upload:' + id,
                  where === 'new' ? 'new' : imagePart(part) ? part : 'image',
                  asset,
                )
            }}
          />
        </Suspense>
      )}
      {asset && (
        <Suspense fallback={null}>
          <Reference
            asset={asset}
            demo={demo}
            editScene={
              asset.scene
                ? () => {
                    close()
                    editAsset(asset)
                    create('scene')
                  }
                : undefined
            }
            close={close}
            remove={() => {
              if (
                !confirm(
                  'Remove this file and its placements from the draft? Previous approvals keep the original.',
                )
              )
                return
              const key = 'upload:' + asset.id
              commit({
                ...d,
                assets: d.assets.filter((a) => a !== asset),
                pages: d.pages.map((page) => ({
                  ...page,
                  content: page.content.map((c) => ({
                    ...c,
                    props: {
                      ...c.props,
                      image: c.props.image === key ? '' : c.props.image,
                      emptyImage: c.props.image === key || c.props.emptyImage,
                      media: c.props.media.map((a) => (a === key ? '' : a)),
                    },
                  })),
                })),
              })
              close()
            }}
            save={(next, place, primary) => {
              const key = 'upload:' + asset.id
              const pages = place
                ? d.pages.map((page) => ({
                    ...page,
                    content: page.content.map((c) =>
                      c !== b
                        ? c
                        : {
                            ...c,
                            props: {
                              ...c.props,
                              ...replaceImage(c, imagePart(part) ? part : 'image', key),
                            },
                          },
                    ),
                  }))
                : d.pages
              commit({
                ...d,
                theme: primary ? { ...t, primary } : t,
                pages,
                assets: d.assets.map((a) => (a.id === asset.id ? next : a)),
              })
              close()
            }}
          />
        </Suspense>
      )}
      {dialog && !asset && (
        <Modal title={dialog} close={close} wide={['Project brief', 'Ask BR to edit'].includes(dialog)}>
          {dialog === 'Project brief' && (
            <>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <Button asChild>
                  <Link onClick={close} state={{ confirmDesign: true }} to="#review">
                    Review &amp; approve
                  </Link>
                </Button>
                <CopyAction value={draftText({ ...p, design: d })} label="Copy brief" />
              </div>
              <StudioDraft p={{ ...p, design: d }} save={save} />
            </>
          )}
          {dialog === 'Review design' && (
            <>
              <Notes d={d} current={same} />
              <p>
                Approve the current pages, styles and included assets as design requirements. Sample
                content and open decisions remain provisional.
              </p>
              <Button onClick={approve}>Approve this design</Button>
              {p.approvedDesign && !same && (
                <Button
                  variant="outline"
                  onClick={() => {
                    commit(p.approvedDesign!, 0)
                    close()
                  }}
                >
                  Restore approved design
                </Button>
              )}
            </>
          )}
          {dialog === 'Pages' && (
            <>
              {d.pages.map((a, i) => (
                <div key={a.id} className="row">
                  <button
                    className="link mr-auto"
                    onClick={() => {
                      pageIndex(i)
                      select(0)
                      close()
                    }}
                  >
                    {a.name}
                  </button>
                  <button
                    onClick={() => {
                      const name = prompt('Page name', a.name)?.trim()
                      if (name)
                        commit({ ...d, pages: d.pages.map((v) => (v === a ? { ...a, name } : v)) })
                    }}
                  >
                    Rename
                  </button>
                  <button
                    disabled={d.pages.length === 1}
                    onClick={() => {
                      if (confirm('Remove ' + a.name + '?'))
                        commit({ ...d, pages: d.pages.filter((v) => v !== a) }, 0)
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <input
                placeholder="New page name"
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
              />
              <Button
                disabled={!name.trim()}
                onClick={() => {
                  commit(
                    {
                      ...d,
                      pages: [
                        ...d.pages,
                        {
                          id: crypto.randomUUID(),
                          name: name.trim(),
                          content: [
                            block('Header'),
                            block('Hero', { title: name.trim() }),
                            block('Footer'),
                          ].map((b) => themeBlock(b, t)),
                        },
                      ],
                    },
                    d.pages.length,
                  )
                  close()
                }}
              >
                Add page
              </Button>
            </>
          )}
          {dialog === 'Layers' && (
            <>
              {page.content.map((a, i) => (
                <button
                  className="row"
                  key={a.props.id}
                  onClick={() => {
                    select(i, a.type === 'Header' ? 'navigation' : 'section')
                    showNotes(false)
                    close()
                    tab(2)
                    document
                      .querySelector('[data-block="' + a.props.id + '"]')
                      ?.scrollIntoView({ block: 'center' })
                  }}
                >
                  <GripVertical />
                  {i + 1}. {a.type} · {a.props.title.slice(0, 22)}
                </button>
              ))}
              <Button
                onClick={() => {
                  close()
                  library('Components')
                }}
              >
                Add component
              </Button>
            </>
          )}
          {dialog === 'Ask BR to edit' && (
            <EditAssistant project={p} design={d} {...{ part, b, pi, demo, commit, close }} />
          )}
        </Modal>
      )}
    </div>
  )
}
