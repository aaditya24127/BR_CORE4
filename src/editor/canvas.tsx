import {
  createContext,
  useContext,
  useState,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { Puck, Render, useGetPuck, type Config, type Data } from '@puckeditor/core'
import '@puckeditor/core/puck.css'
import {
  Truck,
  ShieldCheck,
  RotateCcw,
  Headphones,
  ShoppingCart,
  UserRound,
  Menu,
  Search,
  ArrowRight,
  X,
  Plus,
  ChevronDown,
} from 'lucide-react'
import { type Design, type Block, type Props, type Kind, kinds, component } from './schema'
import { font, forms, gradient, pattern, arrangements, layouts } from './library'
import { Visual } from './media'
import { textStyle, imagePart, mediaKey, mediaProps, contentOf } from './elements'
import { dragPart, positionParts } from './position'
import './canvas.css'
import './directions.css'
export function shadow(n: number) {
  return !n
    ? 'none'
    : (n % 7) -
        3 +
        'px ' +
        (2 + (n % 16)) +
        'px ' +
        (n % 5 ? 4 + (n % 31) : 0) +
        'px rgba(22,15,64,' +
        (0.07 + n * 0.002) +
        ')'
}
export function border(n: number, color: string) {
  return n
    ? Math.ceil(n / 6) +
        'px ' +
        ['solid', 'dashed', 'dotted', 'double', 'inset', 'outset'][(n - 1) % 6] +
        ' ' +
        color
    : undefined
}
export function effects(m: number, h: number, duration = 400) {
  return {
    '--fx-time': duration + 'ms',
    '--fx-y': ((h % 10) + 1) * 0.5 + 'px',
    '--fx-turn': ((h % 8) + 1) * 0.55 + 'deg',
    '--fx-zoom': 1 + ((h % 11) + 2) / 100,
    '--fx-color': 'hsl(' + h * 37 + ' 70% 52%)',
    '--travel': 4 + (m % 13) * 2 + 'px',
    animation: m
      ? 'br-' + (m % 5) + ' ' + (duration + Math.floor(m / 5) * 120) + 'ms ease both'
      : undefined,
  } as CSSProperties
}
type CanvasProps = {
  d: Design
  page: Design['pages'][number]
  preview: boolean
  live3D?: boolean
  select: (i: number, part?: string) => void
  addPicture?: (index: number, key: string) => void
  removePicture?: (key: string) => void
  movePart?: (patch: Partial<Props>) => void
  part?: string
  reorder: (b: Block[]) => void
  go: (s: string, from?: string) => void
  selected: number
}
const Scene = createContext<CanvasProps>(null!)
function FormView({ p }: { p: Props }) {
  const [step, set] = useState(0),
    [msg, message] = useState('')
  const steps = [...new Set(p.fields.map((f) => f.step))].sort()
  const scene = useContext(Scene)
  return (
    <form
      className={'proto-form input-' + p.input}
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        if (step < steps.length - 1) {
          set(step + 1)
          message('')
          return
        }
        if (p.submit === 'Show error') message(p.error)
        else if (p.submit === 'Next page') scene.go(p.action, p.id)
        else message(p.success)
      }}
      onInvalid={() => message(p.error)}
    >
      {p.form === 'Payment' && <small>Prototype only. Use sample data.</small>}
      {p.fields.map((f, i) => {
        const attrs = { required: f.required, name: String(i), placeholder: f.placeholder }
        return (
          <fieldset
            data-edit={'field-' + i}
            key={i}
            hidden={f.step !== steps[step]}
            disabled={f.step !== steps[step]}
          >
            <label>
              {f.label}
              {f.required ? ' *' : ''}
              {f.type === 'select' ? (
                <select {...attrs}>
                  {f.options.split(',').map((s, j) => (
                    <option key={j}>{s.trim()}</option>
                  ))}
                </select>
              ) : f.type === 'radio' ? null : f.type === 'textarea' ? (
                <textarea {...attrs} />
              ) : (
                <input
                  {...attrs}
                  type={f.type}
                  min={f.rule === 'Positive number' ? 1 : undefined}
                  minLength={f.rule.includes('3') ? 3 : f.rule.includes('8') ? 8 : undefined}
                  pattern={f.rule === 'Business email' ? '[^@]+@(?!gmail|yahoo|hotmail).+' : undefined}
                />
              )}
            </label>
            {f.type === 'radio' &&
              f.options.split(',').map((s, j) => (
                <label key={j}>
                  <input type="radio" name={String(i)} required={f.required} />
                  {s}
                </label>
              ))}
          </fieldset>
        )
      })}
      <div>
        {step > 0 && (
          <button type="button" onClick={() => set(step - 1)}>
            Back
          </button>
        )}{' '}
        <button
          data-edit="label"
          style={textStyle(p.lettering?.label)}
          className="site-button"
          data-style={p.btn || scene.d.theme.button}
        >
          {step < steps.length - 1 ? 'Next' : p.label || 'Submit'}
        </button>
      </div>
      <span role="status">{msg}</span>
    </form>
  )
}
function Section({ type, p }: { type: Kind; p: Props }) {
  const { d, preview, go, part, selected, page, live3D } = useContext(Scene)
  const ref = useRef<HTMLDivElement>(null)
  const activePart = !preview && page.content[selected]?.props.id === p.id ? part : undefined
  useLayoutEffect(() => {
    if (ref.current && (p.positions || !preview || ref.current.querySelector('[data-moved]')))
      return positionParts(ref.current, p, activePart)
  })
  const target = (key: string) => ({
    'data-edit': key,
    'data-chosen': (!preview && page.content[selected]?.props.id === p.id && part === key) || undefined,
    style: textStyle(p.lettering?.[key]),
  })
  const [active, set] = useState(0),
    [open, toggle] = useState(false)
  const t = d.theme
  const tone = Math.floor(p.variant / (layouts[type] || arrangements).length)
  const btn = p.btn || t.button,
    isHero = type === 'Hero',
    banner = type === 'Banner',
    header = type === 'Header'
  const fx = p.motion || t.motion,
    hv = p.hover || t.hover
  const v = type === 'Button'
  const bg = p.gradient
    ? gradient(Number(p.gradient))
    : p.background || (tone === 1 ? 'var(--tint)' : tone === 4 ? t.primary : undefined)
  const css = {
    '--align': p.align,
    '--n': p.variant % 10,
    '--button-radius': (p.btnRadius || t.radius) + 'px',
    '--button-bg': p.fill || t.primary,
    '--button-color': p.buttonColor || '#fff',
    '--bsize': p.btnSize ? p.btnSize + 'px' : (t.buttonScale || 1) + 'em',
    '--fs': p.size ? p.size + 'px' : undefined,
    '--columns': p.columns,
    '--rad': p.radius + 'px',
    '--element-font': p.font ? font(p.font) : undefined,
    '--element-line': p.line || undefined,
    '--element-weight': p.weight || undefined,
    background: bg,
    color: p.color || (tone === 4 ? 'white' : undefined),
    width: p.width + '%',
    minHeight: p.height || undefined,
    borderRadius: p.radius,
    marginBlock: p.margin,
    marginInline: p.align === 'center' ? 'auto' : p.align === 'right' ? 'auto 0' : undefined,
    textAlign: p.align,
    paddingBlock: 'min(' + p.vertical + 'px,' + p.vertical / 6 + 'cqw)',
    paddingInline: 'min(' + p.padding + 'px,' + p.padding / 6 + 'cqw)',
    opacity: p.opacity / 100,
    boxShadow: shadow(p.shadow || t.shadow),
    border: border(p.border || t.border, p.stroke || t.ink),
    letterSpacing: p.tracking ? p.tracking + 'px' : undefined,
    ...(p.pattern && pattern(Number(p.pattern.split(':')[1]), p.pattern.startsWith('Texture'))),
    ...effects(fx, hv, p.speed),
  } as CSSProperties
  const emptySlot = (key = 'image') =>
    preview ? null : (
      <span
        className="site-empty-slot"
        role="button"
        aria-label="Add image here"
        title="Add image"
        data-add-picture
        data-edit={key}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            e.stopPropagation()
            e.currentTarget.click()
          }
        }}
      >
        <Plus aria-hidden="true" />
      </span>
    )
  const picture = (key: string, index?: number) => (
    <Visual
      image={key}
      scene={preview && live3D ? d.assets.find((a) => 'upload:' + a.id === key)?.scene : undefined}
      editKey={index === undefined ? 'image' : 'media-' + index}
      settings={index === undefined ? p : mediaProps(p, index)}
      video={d.assets.some((a) => 'upload:' + a.id === key && /\.mp4$/i.test(a.name))}
      preview={preview}
    />
  )
  const title = p.title && (
    <h3 {...target('title')}>
      {p.title.split(/(40% Off)/).map((s, i) => (i === 1 ? <strong key={i}>{s}</strong> : s))}
    </h3>
  )
  const subtitle = p.body && <p {...target('body')}>{p.body}</p>
  const tagline = p.tagline && (
    <div className="site-tagline" {...target('tagline')}>
      {p.tagline}
    </div>
  )
  const buttonIcon = p.icon ? <i className={'ti ti-' + p.icon} /> : <ArrowRight />
  const btnCSS = {
    padding: p.buttonPadding || undefined,
    border: p.buttonBorder ? p.buttonBorder + 'px solid ' + (p.stroke || t.ink) : undefined,
    boxShadow: p.buttonShadow ? shadow(p.buttonShadow) : undefined,
  }
  const actions = (
    <div className="site-actions">
      {p.label && (
        <button
          className="site-button"
          aria-label={p.label}
          {...target('label')}
          style={{ ...btnCSS, ...textStyle(p.lettering?.label) }}
          data-press={p.buttonPress}
          data-style={btn}
          data-hover={hv ? hv % 5 : -1}
          title={p.label}
          onClick={() => (type === 'Modal' ? toggle(true) : go(p.action, p.id))}
        >
          {p.iconSide === 'Left' && buttonIcon}
          {btn !== 'Icon' && p.label}
          {((p.iconSide === 'Right' && (!banner || p.icon)) ||
            (btn === 'Icon' && p.iconSide !== 'Left')) &&
            buttonIcon}
        </button>
      )}
      {p.secondary && (
        <button
          {...target('secondary')}
          data-style="Outlined"
          className="site-button"
          onClick={() => go(p.secondaryAction || 'Banner')}
        >
          {p.secondary}
        </button>
      )}
    </div>
  )
  const items = p.items.map((s) => s.split('|'))
  const attached =
    (p.image || (!preview && p.emptyImage)) &&
    [
      'Button',
      'Modal',
      'Benefits',
      'Footer',
      'Countdown',
      'FAQ',
      'Accordion',
      'Tabs',
      'Table',
      'Leaderboard',
      'Cart',
      'Schedule',
      'Timeline',
      'Tracks',
      'Sidebar',
      'Menu',
      'Chart',
      'Progress',
      'Loading',
      'Divider',
      ...forms,
    ].includes(type)
  const stack = (list: typeof items = items) => (
    <div className="site-grid">
      {list.map(([a, b], i) => (
        <button
          key={i}
          onClick={() => {
            set(i)
            if (type !== 'Predictions') go(a)
          }}
          data-edit={'item-' + i}
          className={'site-card ' + (type === 'Predictions' && active === i ? 'voted' : '')}
        >
          {(mediaKey(p, type, i) || (!preview && p.hiddenMedia?.includes(i))) && (
            <div
              {...target('media-' + i)}
              style={{ height: p.mediaSettings?.[i]?.imgHeight || undefined }}
            >
              {mediaKey(p, type, i) ? picture(mediaKey(p, type, i), i) : emptySlot('media-' + i)}
            </div>
          )}
          <b {...target('item-' + i)}>{a}</b>
          {b && <small {...target('detail-' + i)}>{b}</small>}
        </button>
      ))}
    </div>
  )
  let content: ReactNode
  if (header)
    content = (
      <>
        <div className="site-brand">
          {p.image ? (
            picture(p.image)
          ) : p.emptyImage ? (
            emptySlot()
          ) : (
            <i data-edit="logo" className={'ti ti-' + p.icon} />
          )}{' '}
          <span {...target('title')}>{p.title}</span>
        </div>
        <div className="site-links" data-edit={header ? 'navigation' : undefined}>
          {p.items.map((s, i) => (
            <button {...target('link-' + i)} key={i} onClick={() => go(p.links[i] || s)}>
              {s}
              {s === 'Categories' && <ChevronDown />}
            </button>
          ))}
        </div>
        <div className="site-tools" data-edit="navigation">
          {p.features.includes('Search') && (
            <button data-edit="tool-search" aria-label="Search" onClick={() => go('Search')}>
              <Search />
            </button>
          )}
          {p.features.includes('Login') && (
            <button data-edit="tool-login" aria-label="Sign in" onClick={() => go('Login')}>
              <UserRound />
            </button>
          )}
          {p.features.includes('Cart') && (
            <button
              className="site-cart"
              data-edit="tool-cart"
              aria-label="Cart"
              onClick={() => go('Cart')}
            >
              <ShoppingCart />
            </button>
          )}
          <button
            data-edit="tool-hamburger"
            aria-label="Site menu"
            className="site-hamburger"
            onClick={() => toggle(!open)}
          >
            <Menu />
          </button>
        </div>
        {open && (
          <div className="site-drawer">
            {p.items.map((s, i) => (
              <button
                key={i}
                onClick={() => {
                  toggle(false)
                  go(p.links[i] || s)
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </>
    )
  else if (isHero || banner || type === 'About' || type === 'CTA')
    content = (
      <>
        <div className="site-copy">
          {tagline}
          {title}
          {subtitle}
          {actions}
        </div>
        {(p.image || (!preview && p.emptyImage)) && (
          <div className="site-art" {...target('image')}>
            {!p.image
              ? emptySlot()
              : picture(
                  p.layout === 'Carousel'
                    ? [p.image, ...p.media.filter(Boolean)][active] || p.image
                    : p.image,
                  p.layout === 'Carousel' && active
                    ? p.media.indexOf(p.media.filter(Boolean)[active - 1])
                    : undefined,
                )}
          </div>
        )}
        {p.layout === 'Face-off' && (!preview || !p.hiddenMedia?.includes(0)) && (
          <div className="site-art" {...target('media-0')}>
            {p.hiddenMedia?.includes(0) || !(p.media[0] || p.image)
              ? emptySlot('media-0')
              : picture(p.media[0] || p.image, 0)}
          </div>
        )}
        {p.layout === 'Carousel' && (
          <button
            {...target('nextslide')}
            onClick={() => set((active + 1) % (1 + p.media.filter(Boolean).length))}
          >
            {contentOf(p, 'nextslide')} →
          </button>
        )}
      </>
    )
  else if (type === 'Benefits')
    content = items.map(([a, b], i) => {
      const Icon = [Truck, ShieldCheck, RotateCcw, Headphones][i % 4]
      return (
        <div key={i}>
          {p.hiddenMedia?.includes(i) ? (
            emptySlot('media-' + i)
          ) : p.media[i] ? (
            picture(p.media[i], i)
          ) : (
            <Icon
              data-edit={'media-' + i}
              style={{ transform: 'scale(' + (p.mediaSettings?.[i]?.zoom ?? 100) / 100 + ')' }}
            />
          )}
          <span>
            <b {...target('item-' + i)}>{a}</b>
            <small {...target('detail-' + i)}>{b}</small>
          </span>
        </div>
      )
    })
  else if (type === 'Categories')
    content = (
      <>
        <div>
          {title}
          <button {...target('viewall')} onClick={() => go('Products')}>
            {contentOf(p, 'viewall')} <ArrowRight />
          </button>
        </div>
        {stack()}
      </>
    )
  else if (type === 'Footer')
    content = (
      <>
        {title}
        <div className="site-links" data-edit={header ? 'navigation' : undefined}>
          {p.items.map((s, i) => (
            <button {...target('link-' + i)} key={i} onClick={() => go(p.links[i] || s)}>
              {s}
            </button>
          ))}
        </div>
        {p.layout === 'Newsletter' && (
          <input
            {...target('newsletter')}
            placeholder={contentOf(p, 'newsletter')}
            readOnly={!preview}
          />
        )}
        {subtitle}
      </>
    )
  else if (forms.includes(type))
    content = (
      <>
        {title}
        {subtitle}
        <FormView key={JSON.stringify(p.fields)} p={p} />
      </>
    )
  else if (v || type === 'Modal')
    content = (
      <>
        {actions}
        {open && (
          <div className="site-modal">
            <button onClick={() => toggle(false)}>
              <X />
            </button>
            {title}
            {subtitle}
          </div>
        )}
      </>
    )
  else if (type === 'Image' || type === 'Icon' || type === 'Video')
    content = p.image ? picture(p.image) : emptySlot()
  else if (type === 'Countdown')
    content = (
      <>
        {title}
        <div className="site-timer">
          {['Days', 'Hours', 'Minutes', 'Seconds'].map((s, i) => (
            <div key={s}>
              <b {...target('item-' + i)}>{items[i]?.[0] || '--'}</b>
              <small {...target('unit-' + i)}>{contentOf(p, 'unit-' + i)}</small>
            </div>
          ))}
        </div>
        {subtitle}
      </>
    )
  else if (type === 'FAQ' || type === 'Accordion')
    content = (
      <>
        {title}
        {items.map(([a, b], i) => (
          <details key={i}>
            <summary {...target('item-' + i)}>
              {a}
              <ChevronDown />
            </summary>
            <span {...target(b ? 'detail-' + i : 'body')}>{b || p.body}</span>
          </details>
        ))}
      </>
    )
  else if (type === 'Tabs' || type === 'Carousel')
    content = (
      <>
        {title}
        <div className="site-links" data-edit={header ? 'navigation' : undefined}>
          {items.map(([a], i) => (
            <button {...target('item-' + i)} key={i} onClick={() => set(i)}>
              {a}
            </button>
          ))}
        </div>
        {type === 'Carousel' &&
          (mediaKey(p, type, active)
            ? picture(mediaKey(p, type, active), active)
            : emptySlot('media-' + active))}
        <h4 {...target((items[active]?.[1] ? 'detail-' : 'item-') + active)}>
          {items[active]?.[1] || items[active]?.[0]}
        </h4>
      </>
    )
  else if (
    ['Table', 'Leaderboard', 'Cart', 'Schedule', 'Timeline', 'Tracks', 'Sidebar', 'Menu'].includes(type)
  )
    content = (
      <>
        {title}
        {items.map(([a, b], i) => (
          <div className="site-tr" key={i}>
            <b {...target('item-' + i)}>{a}</b>
            <span {...target('detail-' + i)}>{b}</span>
          </div>
        ))}
      </>
    )
  else if (type === 'Chart')
    content = (
      <>
        {title}
        <div className="bars">
          {items.map(([a, b], i) => (
            <div
              key={i}
              data-edit={'detail-' + i}
              style={{ height: Math.min(Number(b) || 45, 100) + '%' }}
            >
              <span {...target('item-' + i)}>{a}</span>
            </div>
          ))}
        </div>
      </>
    )
  else if (type === 'Progress' || type === 'Loading')
    content = (
      <>
        {title}
        <progress
          data-edit="body"
          max={100}
          value={type === 'Progress' ? Number(p.body) || 65 : undefined}
        />
      </>
    )
  else if (type === 'Divider') content = <hr />
  else
    content = (
      <>
        {title}
        {subtitle}
        {stack()}
        {actions}
      </>
    )
  return (
    <div
      ref={ref}
      className={'site-section site-' + type + ' tone-' + tone}
      data-variant={p.variant % 10}
      data-layout={p.layout}
      data-responsive={p.mobile}
      data-features={p.features.join(' ')}
      data-block={p.id}
      data-align={p.align}
      data-edit={header ? 'navigation' : 'section'}
      data-kind={type}
      style={css}
    >
      {attached && <div className="attached-media">{p.image ? picture(p.image) : emptySlot()}</div>}
      {!isHero && !banner && !['CTA', 'About'].includes(type) && tagline}
      {content}
    </div>
  )
}
export const registry: Config = {
  components: Object.fromEntries(
    kinds.map((type) => [
      type,
      { label: type, render: (props: unknown) => <Section type={type} p={props as Props} /> },
    ]),
  ),
}
function Bridge({ blocks, selected }: { blocks: Block[]; selected: number }) {
  const get = useGetPuck()
  useLayoutEffect(() => {
    const editor = get()
    const current = editor.appState.data.content
    if (current.length === blocks.length && current.every((c, i) => c.props.id === blocks[i].props.id)) {
      blocks.forEach((block, i) => {
        if (JSON.stringify(block) !== JSON.stringify(current[i]))
          editor.dispatch({
            type: 'replace',
            destinationZone: 'root:default-zone',
            destinationIndex: i,
            data: block,
          })
      })
    } else editor.dispatch({ type: 'setData', data: { content: blocks } })
    if (get().appState.ui.itemSelector?.index !== selected)
      editor.dispatch({ type: 'setUi', ui: { itemSelector: selected < 0 ? null : { index: selected } } })
  }, [get, blocks, selected])
  return <Puck.Preview />
}
// Keep the handle outside Puck so clipped cards and nested buttons can host removable images.
function ImageHandle({ remove }: { remove: () => void }) {
  const handle = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const button = handle.current!
    const site = button.parentElement!
    const update = () => {
      const chosen = site.querySelector<HTMLElement>('[data-chosen="true"]')
      button.hidden =
        !chosen ||
        chosen.hasAttribute('data-add-picture') ||
        !!chosen.querySelector('[data-add-picture]')
      if (!chosen || button.hidden) return
      const rect = chosen.getBoundingClientRect(),
        frame = site.getBoundingClientRect()
      button.style.left = Math.min(frame.width - 15, rect.right - frame.left) + 'px'
      button.style.top = Math.max(15, rect.top - frame.top) + 'px'
    }
    const observe = new ResizeObserver(update)
    const changes = new MutationObserver(() => {
      update()
      const selected = site.querySelector('[data-chosen="true"]')
      if (selected) observe.observe(selected)
    })
    changes.observe(site, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-chosen', 'data-dragging', 'data-moved'],
    })
    observe.observe(site)
    const target = site.querySelector('[data-chosen="true"]')
    if (target) observe.observe(target)
    update()
    return () => {
      observe.disconnect()
      changes.disconnect()
    }
  })
  return (
    <button
      ref={handle}
      className="site-remove"
      type="button"
      aria-label="Remove selected image"
      title="Remove image"
      onClick={remove}
    >
      <X size={17} />
    </button>
  )
}
export function Canvas(scene: CanvasProps & { thumbnail?: boolean }) {
  const { page, d, preview } = scene
  const t = d.theme
  const initial = useRef<Data>({ content: page.content, root: { props: {} } })
  const css = {
    '--primary': t.primary,
    '--secondary': t.secondary,
    '--accent-site': t.accent,
    '--paper': t.background,
    '--ink': t.ink,
    '--display-font': font(t.heading),
    '--heading-weight': t.headingWeight,
    '--soft-radius': t.radius + 'px',
    '--space': t.space + 'px',
    '--depth': t.depth + 'px',
    fontFamily: font(t.body),
    fontWeight: t.bodyWeight,
    lineHeight: t.line,
    letterSpacing: t.tracking + 'px',
    background: t.gradient ? gradient(+t.gradient) : t.background,
    color: t.ink,
    ...(t.pattern && pattern(Number(t.pattern.split(':')[1]), t.pattern.startsWith('Texture'))),
  } as CSSProperties
  return (
    <Scene.Provider value={scene}>
      <div
        className="site"
        style={css}
        data-theme={t.theme}
        data-editing={!preview || undefined}
        data-detail={(!preview && scene.part !== 'section') || undefined}
        onPointerDownCapture={
          preview || !scene.movePart
            ? undefined
            : (e) => {
                if ((e.target as Element).closest('[data-add-picture]')) {
                  e.stopPropagation()
                  return
                }
                dragPart(e, page.content[scene.selected]?.props, scene.movePart!)
              }
        }
        onClickCapture={
          preview
            ? undefined
            : (e) => {
                const el = (e.target as Element).closest<HTMLElement>('[data-edit]')
                const block = el?.closest<HTMLElement>('[data-block]')
                if (!block || !el) return
                const i = page.content.findIndex((c) => c.props.id === block.dataset.block)
                if (i < 0) return
                e.preventDefault()
                e.stopPropagation()
                if (el.hasAttribute('data-add-picture') && el.dataset.edit)
                  scene.addPicture?.(i, el.dataset.edit)
                else scene.select(i, el.dataset.edit)
              }
        }
      >
        {scene.thumbnail ? (
          page.content.map((b) => <Section key={b.props.id} type={b.type} p={b.props} />)
        ) : preview ? (
          <Render config={registry} data={{ content: page.content, root: { props: {} } }} />
        ) : (
          <Puck
            config={registry}
            data={initial.current}
            iframe={{ enabled: false }}
            ui={{ itemSelector: scene.selected >= 0 ? { index: scene.selected } : null }}
            onAction={(a, state, prev) => {
              const index = state.ui.itemSelector?.index
              if (
                index !== undefined &&
                index !== scene.selected &&
                index !== prev.ui.itemSelector?.index
              )
                scene.select(index)
              if (['move', 'reorder', 'remove', 'duplicate', 'insert'].includes(a.type)) {
                const parsed = component.array().safeParse(
                  state.data.content.map((b) => ({
                    type: b.type,
                    props: {
                      ...b.props,
                      id:
                        state.data.content.filter((x) => x.props.id === b.props.id).length > 1 ||
                        !page.content.some((x) => x.props.id === b.props.id)
                          ? crypto.randomUUID()
                          : b.props.id,
                    },
                  })),
                )
                if (parsed.success) scene.reorder(parsed.data)
              }
            }}
          >
            <Bridge blocks={page.content} selected={scene.selected} />
          </Puck>
        )}
        {!preview &&
          scene.part &&
          (imagePart(scene.part) || scene.part === 'logo') &&
          scene.removePicture && <ImageHandle remove={() => scene.removePicture!(scene.part!)} />}
      </div>
    </Scene.Provider>
  )
}
