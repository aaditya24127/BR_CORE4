import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  Image,
  UploadCloud,
  Sparkles,
  Plus,
  Minus,
  Type,
  MousePointer2,
  PanelTop,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react'
import { Choose, Color, Fold, Numeric, switchVariant } from './controls'
import { layouts, fonts, buttons } from './library'
import {
  counts,
  inputs,
  type Block,
  type Design,
  type Props,
  type Lettering,
  type ImageSettings,
} from './schema'
import {
  isLabel,
  contentOf,
  updateContent,
  imagePart,
  slot,
  suggestions,
  mediaKey,
  mediaProps,
  imagePatch,
  replaceImage,
  heroTypes,
  reorderItems,
} from './elements'
import { Visual } from './media'
import { projectContext } from '../br'
import { exampleRequest, type Project } from '../model'
import { useBR } from '../use-br'
type Args = {
  project: Project
  demo: boolean
  b: Block
  d: Design
  part: string
  focus: (key: string) => void
  patch: (change: Partial<Props>) => void
  open: (key: string) => void
  create: (mode: string) => void
  choosePhoto: (key: string) => void
  uploadPhoto: (file: File, part: string) => Promise<void>
  working: boolean
}
const areaNames: Record<string, string> = {
  viewall: 'View all label',
  unit: 'Time unit',
  newsletter: 'Placeholder',
  nextslide: 'Next slide label',
  title: 'Title',
  body: 'Body',
  tagline: 'Tagline',
  label: 'Button label',
  secondary: 'Second button',
  link: 'Navigation link',
  item: 'Caption',
  detail: 'Detail',
  field: 'Form field',
  image: 'Image',
  media: 'Image',
  navigation: 'Navigation bar',
  logo: 'Logo',
  tool: 'Navigation tool',
}
const navTools = ['Search', 'Login', 'Cart', 'Hamburger']
function Navigation({ b, d, focus, open, patch, part }: Args) {
  const p = b.props,
    i = slot(part)
  const tool = part.startsWith('tool-') ? part.slice(5) : ''
  const name = Number.isInteger(i) ? p.items[i] : ''
  return (
    <>
      <Fold title="Navigation types" initial icon={<PanelTop />}>
        <div className="nav-options">
          {layouts.Header!.map((layout, n) => {
            const selected = p.layout === layout
            return (
              <button
                key={layout}
                className={selected ? 'is-on' : ''}
                aria-pressed={selected}
                onClick={() =>
                  patch(
                    switchVariant(
                      b,
                      Math.floor(p.variant / layouts.Header!.length) * layouts.Header!.length + n,
                    ),
                  )
                }
              >
                <span className={'nav-mini nav-mini-' + n}>
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                {n === 0 ? 'Normal' : layout}
                {selected && <Check />}
              </button>
            )
          })}
        </div>
        <button className="link" onClick={() => open('Variants')}>
          All {counts.Header} navigation styles →
        </button>
      </Fold>
      {part.startsWith('link-') && (
        <Fold title="Selected link" initial>
          <label>
            Link label
            <input
              value={name || ''}
              maxLength={200}
              onChange={(e) => patch(updateContent(p, part, e.target.value))}
            />
          </label>
          <Choose
            label="Destination"
            value={p.links[i] || ''}
            opts={['', ...d.pages.map((a) => a.name)]}
            set={(v) => patch({ links: p.items.map((_, j) => (j === i ? v : p.links[j] || '')) })}
          />
          <button
            className="link"
            onClick={() => {
              patch(
                reorderItems(
                  p,
                  p.items.map((_, j) => j).filter((j) => j !== i),
                  b.type,
                ),
              )
              focus('navigation')
            }}
          >
            Remove link
          </button>
        </Fold>
      )}
      <Fold title="Links & tools" initial>
        <div className="part-tabs">
          {p.items.map((item, i) => (
            <button key={i} aria-pressed={part === 'link-' + i} onClick={() => focus('link-' + i)}>
              {item || 'Untitled'}
            </button>
          ))}
          <button
            disabled={p.items.length >= 40}
            onClick={() => {
              patch({ items: [...p.items, 'New link'] })
              focus('link-' + p.items.length)
            }}
          >
            <Plus />
            Link
          </button>
        </div>
        {navTools.map((name) => (
          <label className={'row ' + (name.toLowerCase() === tool ? 'part-current' : '')} key={name}>
            <input
              type="checkbox"
              checked={p.features.includes(name)}
              onChange={() =>
                patch({
                  features: p.features.includes(name)
                    ? p.features.filter((x) => x !== name)
                    : [...p.features, name],
                })
              }
            />
            {name}
          </label>
        ))}
        <button className="link" onClick={() => focus('title')}>
          Edit brand name
        </button>
        <button className="link" onClick={() => focus('logo')}>
          Change logo
        </button>
      </Fold>
    </>
  )
}
function PhotoControls({
  b,
  d,
  create,
  part,
  choosePhoto,
  uploadPhoto,
  working,
  patch,
  focus,
  open,
}: Args) {
  const { type, props: p } = b,
    i = slot(part),
    indexed = Number.isInteger(i)
  const props = indexed ? mediaProps(p, i) : p
  const key = indexed ? mediaKey(p, type, i) : p.image
  const set = (change: ImageSettings) => patch(imagePatch(p, part, change))
  const zoom = (value: number) => set({ zoom: Math.min(300, Math.max(25, value)) })
  const gallery = type === 'Gallery' || type === 'Categories' || type === 'Roster' || type === 'Products'
  return (
    <>
      <Fold title={part === 'logo' ? 'Brand image' : 'Image source'} initial icon={<Image />}>
        <div className="br-actions br-entry">
          <button onClick={() => create('generate')}>AI image</button>
          <button onClick={() => create('scene')}>
            {d.assets.some((a) => a.scene && 'upload:' + a.id === key) ? 'Edit 3D scene' : '3D studio'}
          </button>
        </div>
        <div className="part-image">
          {key ? <Visual image={key} settings={props} /> : <Image />}
          <div>
            <button className="link" onClick={() => choosePhoto(part)}>
              Replace image →
            </button>
            <label className="part-upload">
              <UploadCloud />
              {working ? 'Uploading…' : 'Upload image'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                aria-label="Upload selected image"
                disabled={working}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void uploadPhoto(file, part)
                }}
              />
            </label>
            {key && (
              <button className="part-remove" onClick={() => patch(replaceImage(b, part, ''))}>
                Remove image
              </button>
            )}
          </div>
        </div>
        {type === 'Header' && (
          <button className="link" onClick={() => open('Icons')}>
            Choose logo icon
          </button>
        )}
        {gallery && (
          <button className="link" disabled={p.items.length >= 40} onClick={() => choosePhoto('append')}>
            <Plus />
            Add another image
          </button>
        )}
        {indexed && p.items[i] !== undefined && (
          <label>
            Caption
            <input
              value={contentOf(p, 'item-' + i)}
              maxLength={200}
              onChange={(e) => patch(updateContent(p, 'item-' + i, e.target.value))}
            />
          </label>
        )}
      </Fold>
      <Fold title="Size & crop" initial>
        <div className="row between">
          <b>Zoom</b>
          <output>{props.zoom}%</output>
        </div>
        <div className="row part-zoom">
          <button title="Zoom out" onClick={() => zoom(props.zoom - 10)} disabled={props.zoom <= 25}>
            <Minus />
          </button>
          <input
            type="range"
            aria-label="Image zoom"
            min={25}
            max={300}
            value={props.zoom}
            onChange={(e) => zoom(+e.target.value)}
          />
          <button title="Zoom in" onClick={() => zoom(props.zoom + 10)} disabled={props.zoom >= 300}>
            <Plus />
          </button>
        </div>
        <Choose
          label="Fit"
          opts={['contain', 'cover', 'fill']}
          value={props.fit}
          set={(v) => set({ fit: v as Props['fit'] })}
        />
        <Numeric label="Width %" min={5} value={props.imgWidth} set={(imgWidth) => set({ imgWidth })} />
        <Numeric
          label="Height (px)"
          max={1000}
          value={props.imgHeight}
          set={(imgHeight) => set({ imgHeight })}
        />
        <Numeric label="Horizontal crop" value={props.cropX} set={(cropX) => set({ cropX })} />
        <Numeric label="Vertical crop" value={props.cropY} set={(cropY) => set({ cropY })} />
        <Numeric label="Corners" value={props.imgRadius} set={(imgRadius) => set({ imgRadius })} />
        <label>
          Alternative text
          <input value={props.alt} maxLength={200} onChange={(e) => set({ alt: e.target.value })} />
        </label>
        <button
          className="link"
          onClick={() =>
            set({
              zoom: 100,
              imgHeight: 0,
              imgWidth: 100,
              cropX: 50,
              cropY: 50,
              imgRadius: 0,
              fit: 'contain',
            })
          }
        >
          <RotateCcw />
          Reset size & crop
        </button>
        {indexed && gallery && (
          <>
            <button className="link" onClick={() => focus('item-' + i)}>
              Edit caption & details →
            </button>
            <button
              className="part-remove"
              onClick={() => {
                patch(
                  reorderItems(
                    p,
                    p.items.map((_, j) => j).filter((j) => j !== i),
                    type,
                  ),
                )
                focus('section')
              }}
            >
              Remove card
            </button>
          </>
        )}
      </Fold>
    </>
  )
}
function CopyControls({ b, d, part, patch, focus, open, project, demo }: Args) {
  const p = b.props,
    [kind] = part.split('-'),
    i = slot(part)
  const [direction, setDirection] = useState('')
  const name = areaNames[kind] || 'Text',
    brand = d.pages[0].content.find((c) => c.type === 'Header')?.props.title || ''
  const style = p.lettering?.[part] || {}
  const set = (change: Lettering) =>
    patch({ lettering: { ...p.lettering, [part]: { ...style, ...change } } })
  const value = contentOf(p, part)
  const write = (v: string) => patch(updateContent(p, part, v))
  const button = kind === 'label' || kind === 'secondary'
  const page = d.pages.find((a) => a.content.includes(b))
  const context = projectContext(project)
  const nearby = [
    p.tagline,
    p.title,
    p.body,
    p.label,
    p.secondary,
    Number.isInteger(i) ? p.items[i] : '',
  ]
    .filter((t) => t && t !== value)
    .join(' · ')
    .slice(0, 500)
  const details = {
    context,
    demo,
    exampleSite: demo && project.request === exampleRequest,
    brand: brand.slice(0, 100),
    page: page?.name || 'Home',
    section: b.type,
    field: b.type === 'Header' && part === 'title' ? 'Brand name' : name,
    style: [d.template, d.theme.theme, p.layout].join(' · ').slice(0, 140),
    current: value.slice(0, 350),
    nearby,
  }
  const br = useBR(JSON.stringify(details))
  function generate() {
    void br.run({
      task: 'copy',
      ...details,
      direction: direction.trim(),
      avoid: br.result?.options.map((s) => s.slice(0, 160)) || [],
    })
  }
  const field = kind === 'field' ? p.fields[i] : undefined
  const modify = (change: Partial<NonNullable<typeof field>>) =>
    patch({ fields: p.fields.map((f, j) => (j === i ? { ...f, ...change } : f)) })
  const isHero = heroTypes.includes(b.type)
  const isItem = kind === 'item' || kind === 'detail'
  const max = isItem
    ? 200 - contentOf(p, (kind === 'item' ? 'detail-' : 'item-') + i).length - 1
    : part === 'title' || part === 'body'
      ? 1500
      : 200
  return (
    <>
      <Fold title="Content" initial icon={<Type />}>
        {isHero && (
          <div className="part-tabs">
            {['title', 'tagline', 'body', 'label', 'secondary'].map((k) => (
              <button key={k} aria-pressed={k === part} onClick={() => focus(k)}>
                {areaNames[k]}
              </button>
            ))}
          </div>
        )}
        {isItem && (
          <div className="part-tabs">
            {['item', 'detail'].map((k) => (
              <button key={k} aria-pressed={k === kind} onClick={() => focus(k + '-' + i)}>
                {areaNames[k]}
              </button>
            ))}
          </div>
        )}
        <label>
          {name}
          <textarea
            aria-label={name + ' content'}
            value={value}
            maxLength={Math.max(0, max)}
            rows={kind === 'body' ? 4 : 2}
            onChange={(e) => write(e.target.value)}
            placeholder={'Enter ' + name.toLowerCase()}
          />
        </label>
        {!field && !isLabel(part) && (
          <>
            <input
              aria-label="Writing direction"
              value={direction}
              maxLength={250}
              disabled={br.loading}
              onChange={(e) => setDirection(e.target.value)}
              placeholder="Optional direction, e.g. warm and playful"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  generate()
                }
              }}
            />
            <button
              className="part-suggest"
              onClick={br.loading ? br.clear : generate}
              aria-busy={br.loading}
            >
              <Sparkles />
              {br.loading
                ? 'Cancel generation'
                : br.error
                  ? 'Retry with BR'
                  : br.result
                    ? 'Generate more with BR'
                    : 'Suggest ' + name.toLowerCase() + ' with BR'}
            </button>
            {br.loading && (
              <small role="status" className="br-wait">
                BR is writing for {brand || project.name}…
              </small>
            )}
            {(br.result || br.error) && (
              <div className="copy-ideas">
                <small role="status">
                  {br.result
                    ? 'BR · ' + br.result.provider + ' · Choose a draft to edit.'
                    : br.error + ' Built-in examples below.'}
                </small>
                {(br.result?.options ?? suggestions(d.template, p.title, part, brand)).map((s) => (
                  <button
                    key={s}
                    onClick={() => write(s.slice(0, Math.max(0, max)))}
                    className={value === s ? 'is-on' : ''}
                  >
                    {s}
                    {value === s && <Check />}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {field && (
          <>
            <label>
              Placeholder
              <input
                value={field.placeholder}
                onChange={(e) => modify({ placeholder: e.target.value })}
                maxLength={200}
              />
            </label>
            <Choose
              label="Input type"
              value={field.type}
              opts={inputs}
              set={(type) => modify({ type: type as typeof field.type })}
            />
            <label className="row">
              <input
                type="checkbox"
                checked={field.required}
                onChange={() => modify({ required: !field.required })}
              />
              Required
            </label>
          </>
        )}
        {isItem &&
          ['Gallery', 'Categories', 'Products', 'Roster', 'Benefits', 'Cards'].includes(b.type) && (
            <button className="link" onClick={() => focus('media-' + i)}>
              Edit image →
            </button>
          )}
        {kind === 'link' && (
          <Choose
            label="Destination"
            value={p.links[i] || ''}
            opts={['', ...d.pages.map((a) => a.name)]}
            set={(v) => patch({ links: p.items.map((_, j) => (j === i ? v : p.links[j] || '')) })}
          />
        )}
      </Fold>
      {button && (
        <Fold initial title="Button & interaction" icon={<MousePointer2 />}>
          <Choose
            label="Destination"
            value={part === 'label' ? p.action : p.secondaryAction || 'Banner'}
            opts={[
              'Next section',
              'Show message',
              ...d.pages.map((a) => a.name),
              ...new Set(page?.content.map((c) => c.type)),
            ]}
            set={(s) => patch(part === 'label' ? { action: s } : { secondaryAction: s })}
          />
          {part === 'label' && (
            <>
              <Choose
                label="Button style"
                value={p.btn || d.theme.button}
                opts={buttons}
                set={(btn) => patch({ btn })}
              />
              <Color
                label="Button fill"
                value={p.fill || d.theme.primary}
                set={(fill) => patch({ fill })}
              />
              <Numeric
                label="Button radius"
                value={p.btnRadius || d.theme.radius}
                set={(btnRadius) => patch({ btnRadius })}
              />
              <button className="link" onClick={() => open('Icons')}>
                Choose button icon
              </button>
            </>
          )}
        </Fold>
      )}
      {!field && (
        <Fold title="Typography" initial icon={<SlidersHorizontal />}>
          <Choose
            label="Font"
            value={style.font || ''}
            opts={['', ...fonts]}
            set={(font) => set({ font })}
          />
          <Numeric label="Font size" value={style.size || 0} max={180} set={(size) => set({ size })} />
          <Numeric
            label="Weight"
            value={style.weight || 0}
            max={1000}
            step={100}
            set={(weight) => set({ weight })}
          />
          <Color
            label="Text colour"
            value={style.color || p.color || d.theme.ink}
            set={(color) => set({ color })}
          />
          <Choose
            label="Alignment"
            opts={['left', 'center', 'right']}
            value={style.align || p.align}
            set={(align) => set({ align: align as Lettering['align'] })}
          />
          <Numeric
            label="Line height"
            max={3}
            step={0.1}
            value={style.line || 0}
            set={(line) => set({ line })}
          />
          <Numeric
            label="Tracking"
            min={-5}
            max={15}
            step={0.1}
            value={style.tracking || 0}
            set={(tracking) => set({ tracking })}
          />
          <button
            className="link"
            onClick={() => {
              const lettering = { ...p.lettering }
              delete lettering[part]
              patch({ lettering })
            }}
          >
            <RotateCcw />
            Use section typography
          </button>
        </Fold>
      )}
    </>
  )
}
import { movable, positions } from './position'
export function ElementInspector(args: Args) {
  const { b, part, focus } = args
  const offset = b.props.positions?.[part]
  const [kind] = part.split('-')
  const nav = b.type === 'Header' && (kind === 'navigation' || kind === 'link' || kind === 'tool')
  const media = imagePart(part) || part === 'logo'
  const label = areaNames[kind] || 'Text'
  const Icon = nav ? PanelTop : media ? Image : Type
  return (
    <div className="part-panel">
      <div className="selected-name">
        <button onClick={() => focus('section')} className="link">
          <ArrowLeft />
          {b.type} section
        </button>
        <div className="row">
          <Icon />
          <b>
            {label}
            {Number.isInteger(slot(part)) ? ' ' + (slot(part) + 1) : ''}
          </b>
          {b.type === 'Header' && !nav && (
            <button onClick={() => focus('navigation')} className="link">
              Navigation types
            </button>
          )}
        </div>
      </div>
      {movable(part) && (
        <div className="position-info">
          <span>
            {offset
              ? 'X ' + offset.x + '%  ·  Y ' + offset.y + '%'
              : 'Drag the purple selection to move it'}
          </span>
          {offset && (
            <button className="link" onClick={() => args.patch(positions(b.props, part))}>
              Reset position
            </button>
          )}
        </div>
      )}
      {nav ? <Navigation {...args} /> : media ? <PhotoControls {...args} /> : <CopyControls {...args} />}
    </div>
  )
}
