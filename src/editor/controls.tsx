import { useState, type ReactNode } from 'react'
import { reorderItems, heroTypes } from './elements'
import { DragDropProvider } from '@dnd-kit/react'
import { useSortable, isSortable } from '@dnd-kit/react/sortable'
import {
  GripVertical,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Plus,
  Trash2,
  Copy,
  SlidersHorizontal,
  Image,
  CheckCircle2,
  FileText,
  Check,
  Type,
  Box,
  Palette,
  MousePointer2,
} from 'lucide-react'
import {
  buttons,
  fieldsFor,
  forms,
  arrangements,
  layouts,
  fonts,
  variant,
  displayName,
  variantName,
} from './library'
import {
  counts,
  inputs,
  formTypes,
  designNotes,
  sectionNotes,
  type Field,
  type Props,
  type Design,
  type Block,
} from './schema'
export function Fold({
  title,
  icon,
  children,
  initial = false,
}: {
  title: string
  icon?: ReactNode
  children: ReactNode
  initial?: boolean
}) {
  const [open, set] = useState(initial)
  return (
    <section className="ed-fold">
      <button className="ed-heading" onClick={() => set(!open)} aria-expanded={open}>
        {icon || <SlidersHorizontal />}
        {title}
        <ChevronDown />
      </button>
      {open && <div className="fold-body">{children}</div>}
    </section>
  )
}
export function Choose({
  label,
  value,
  opts,
  set,
}: {
  label: string
  value: string
  opts: readonly string[]
  set: (s: string) => void
}) {
  return (
    <label className="ed-line">
      {label}
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {!opts.includes(value) && <option value={value}>{value || 'Default'}</option>}
        {opts.map((s, i) => (
          <option key={i} value={s}>
            {s || 'Default'}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Color({
  label,
  value,
  set,
}: {
  label: string
  value: string
  set: (s: string) => void
}) {
  return (
    <label className="ed-line">
      {label}
      <span className="colour">
        <input type="color" aria-label={label} value={value} onChange={(e) => set(e.target.value)} />
        <input
          aria-label={label + ' hex'}
          key={value}
          maxLength={7}
          defaultValue={value.toUpperCase()}
          onBlur={(e) => {
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) set(e.target.value)
            else e.target.value = value
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      </span>
    </label>
  )
}
export function Numeric({
  label,
  value,
  max = 100,
  min = 0,
  set,
  step = 1,
}: {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  set: (n: number) => void
}) {
  return (
    <label className="ed-line">
      {label}
      <input
        type="number"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => set(Math.max(min, Math.min(max, Number(e.target.value))))}
      />
    </label>
  )
}
export function switchVariant(b: Block, index: number) {
  const patch = variant(b.type, index)
  if (b.type === 'Header' && patch.features) {
    const tools = ['Search', 'Login', 'Cart']
    patch.features = [
      ...b.props.features.filter((k) => tools.includes(k)),
      ...patch.features.filter((k) => !tools.includes(k)),
    ]
  }
  if (
    patch.fields &&
    b.props.fields.length &&
    JSON.stringify(b.props.fields) !== JSON.stringify(patch.fields) &&
    !confirm('Replace these fields with the preset fields? Undo will restore the current version.')
  )
    return {}
  return patch
}
function ItemHandle({ title, index }: { title: string; index: number }) {
  const { ref, handleRef } = useSortable({ id: 'item-' + index, index })
  return (
    <div ref={ref} className="inspector-item">
      <button ref={handleRef} title={'Move ' + title}>
        <GripVertical />
        {title || 'Untitled'}
      </button>
    </div>
  )
}
export function Inspector({
  block: b,
  d,
  patch,
  open,
  act,
  focus,
}: {
  focus: (part: string) => void
  block: Block
  d: Design
  patch: (p: Partial<Props>) => void
  open: (s: string) => void
  act: (s: string) => void
}) {
  const { type: k, props: o } = b
  const num = (key: keyof Props, label: string, max = 100, min = 0, step = 1) => (
    <Numeric
      label={label}
      max={max}
      min={min}
      step={step}
      value={Number(o[key] ?? 0)}
      set={(n) => patch({ [key]: n })}
    />
  )
  const pick = (key: keyof Props, label: string, list: readonly string[]) => (
    <Choose label={label} value={String(o[key])} opts={list} set={(s) => patch({ [key]: s })} />
  )
  const txt = (key: keyof Props, label: string, multi = false) => (
    <label>
      {label}
      {multi ? (
        <textarea
          maxLength={1500}
          value={String(o[key])}
          onChange={(e) => patch({ [key]: e.target.value })}
        />
      ) : (
        <input
          maxLength={200}
          value={String(o[key])}
          onChange={(e) => patch({ [key]: e.target.value })}
        />
      )}
    </label>
  )
  const color = (key: keyof Props, label: string, defaultValue: string) => (
    <Color
      label={label}
      value={String(o[key] || defaultValue)}
      set={(s) => patch({ [key]: s, ...(key === 'background' && { gradient: '', pattern: '' }) })}
    />
  )
  const modify = (index: number, partial: Partial<Field>) =>
    patch({ fields: o.fields.map((f, i) => (index === i ? { ...f, ...partial } : f)) })
  const move = <T,>(list: T[], from: number, to: number) => {
    const next = list.slice()
    next.splice(to, 0, ...next.splice(from, 1))
    return next
  }
  return (
    <>
      <div className="selected-name">
        <b>Selected Element</b>
        <div className="row">
          <Image />
          {displayName(k)}
          <small>ID: {o.id.slice(0, 6)}</small>
        </div>
      </div>
      {k === 'Header' && (
        <button className="link part-shortcut" onClick={() => focus('navigation')}>
          Navigation types →
        </button>
      )}
      {heroTypes.includes(k) && (
        <div className="part-tabs part-shortcut">
          {['title', 'tagline', 'body', 'image', 'label'].map((s) => (
            <button key={s} onClick={() => focus(s)}>
              {s === 'label' ? 'Button' : s}
            </button>
          ))}
        </div>
      )}
      {k === 'Gallery' && (
        <button className="link part-shortcut" onClick={() => open('Photo append')}>
          <Plus />
          Add another image
        </button>
      )}
      <Fold initial title="Appearance" icon={<SlidersHorizontal />}>
        <Choose
          label="Style"
          opts={layouts[k] || arrangements}
          value={o.layout}
          set={(layout) => {
            const i = (layouts[k] || arrangements).indexOf(layout)
            patch(i < counts[k] ? switchVariant(b, i) : { layout })
          }}
        />
        {color('background', 'Background', k === 'Banner' ? '#f3effd' : d.theme.background)}
        {(o.background || o.gradient || o.pattern) && (
          <button
            className="link"
            onClick={() => patch({ background: undefined, gradient: '', pattern: '' })}
          >
            Reset background
          </button>
        )}
        {num('radius', 'Corner radius')}
        <div className="pad-inputs">
          <span>Padding</span>
          {num('padding', 'Horizontal', 160)}
          {num('vertical', 'Vertical', 160)}
        </div>
        <button className="link" onClick={() => open('Variants')}>
          {counts[k]} variants · {variantName(k, o.variant)} →
        </button>
      </Fold>
      {forms.includes(k) && (
        <Fold title="Form builder" initial icon={<FileText />}>
          <Choose
            label="Form type"
            value={o.form}
            opts={formTypes}
            set={(s) => {
              if (confirm('Use preset fields for ' + s + '? You can undo this change.'))
                patch({
                  ...(k === 'Form' ? variant('Form', formTypes.indexOf(s as Props['form'])) : {}),
                  form: s as Props['form'],
                  fields: fieldsFor(s as Props['form']),
                  title: s,
                })
            }}
          />
          {o.fields.map((f, i) => (
            <div key={i} className="edit-field">
              <div className="row">
                <b>Field {i + 1}</b>
                <button
                  disabled={i === 0}
                  onClick={() => patch({ fields: move(o.fields, i, i - 1) })}
                  title="Move field up"
                >
                  <ArrowUp />
                </button>
                <button
                  disabled={i === o.fields.length - 1}
                  onClick={() => patch({ fields: move(o.fields, i, i + 1) })}
                  title="Move field down"
                >
                  <ArrowDown />
                </button>
                <button
                  title="Remove field"
                  onClick={() => patch({ fields: o.fields.filter((_, j) => j !== i) })}
                >
                  <Trash2 />
                </button>
              </div>
              <label>
                Label
                <input
                  value={f.label}
                  maxLength={160}
                  onChange={(e) => modify(i, { label: e.target.value })}
                />
              </label>
              <Choose
                label="Input type"
                value={f.type}
                opts={inputs}
                set={(s) => modify(i, { type: s as Field['type'] })}
              />
              <label>
                Placeholder
                <input
                  maxLength={200}
                  value={f.placeholder}
                  onChange={(e) => modify(i, { placeholder: e.target.value })}
                />
              </label>
              {['select', 'radio'].includes(f.type) && (
                <label>
                  Choices, comma separated
                  <input value={f.options} onChange={(e) => modify(i, { options: e.target.value })} />
                </label>
              )}
              <label className="row">
                <input
                  type="checkbox"
                  checked={f.required}
                  onChange={() => modify(i, { required: !f.required })}
                />
                Required
              </label>
              <Choose
                label="Validation"
                value={f.rule}
                opts={[
                  'None',
                  'Min 3 characters',
                  'Min 8 characters',
                  'Positive number',
                  'Business email',
                ]}
                set={(s) => modify(i, { rule: s as Field['rule'] })}
              />
              <Numeric
                label="Step"
                min={1}
                max={8}
                value={f.step}
                set={(step) => modify(i, { step: Math.round(step) })}
              />
            </div>
          ))}
          <button
            className="link"
            onClick={() => patch({ fields: [...o.fields, ...fieldsFor('Custom')] })}
          >
            <Plus />
            Add field
          </button>
          {pick('input', 'Input shape', ['Rounded', 'Square', 'Pill', 'Underlined', 'Filled'])}
          {txt('label', 'Submit label')}
          {pick('submit', 'Submission', ['Show success', 'Show error', 'Next page'])}
          {txt('success', 'Success message')}
          {txt('error', 'Error message')}
        </Fold>
      )}
      <Fold title="Content & navigation" icon={<FileText />}>
        {txt('title', 'Heading', true)}
        {txt('body', 'Description', true)}
        <label>
          Items · one per line, use | for detail
          <textarea
            rows={5}
            value={o.items.join('\n')}
            onChange={(e) =>
              patch({
                items: e.target.value
                  .split('\n')
                  .slice(0, 40)
                  .map((v) => v.slice(0, 200)),
              })
            }
          />
        </label>
        {o.items.length > 1 && (
          <details>
            <summary>Drag to reorder items</summary>
            <DragDropProvider
              onDragEnd={(e) => {
                const source = e.operation.source
                if (!e.canceled && isSortable(source) && source.initialIndex !== source.index) {
                  patch(
                    reorderItems(
                      o,
                      move(
                        o.items.map((_, i) => i),
                        source.initialIndex,
                        source.index,
                      ),
                      k,
                    ),
                  )
                }
              }}
            >
              {o.items.map((item, i) => (
                <ItemHandle key={item + i} title={item.split('|')[0]} index={i} />
              ))}
            </DragDropProvider>
          </details>
        )}
        {k === 'Header' && (
          <>
            {[
              'Search',
              'Login',
              'Cart',
              'Hamburger',
              'Sticky',
              'Transparent',
              'Floating',
              'Mega menu',
            ].map((a) => (
              <label key={a} className="row">
                <input
                  type="checkbox"
                  checked={o.features.includes(a)}
                  onChange={() =>
                    patch({
                      features: o.features.includes(a)
                        ? o.features.filter((x) => x !== a)
                        : [...o.features, a],
                    })
                  }
                />
                {a}
              </label>
            ))}
            {o.items.map((s, i) => (
              <Choose
                key={i}
                label={s || 'Link'}
                opts={['', ...d.pages.map((p) => p.name)]}
                value={o.links[i] || ''}
                set={(a) => patch({ links: o.items.map((_, j) => (j === i ? a : o.links[j] || '')) })}
              />
            ))}
          </>
        )}
      </Fold>
      <Fold title="Button & interaction" icon={<MousePointer2 />}>
        {txt('label', 'Button label')}
        {txt('secondary', 'Second button')}
        {pick('btn', 'Button style', ['', ...buttons])}
        {color('fill', 'Button fill', d.theme.primary)}
        {color('buttonColor', 'Button text', '#ffffff')}
        {num('btnRadius', 'Button radius')}
        {num('btnSize', 'Button size', 60)}
        <button className="link" onClick={() => open('Icons')}>
          Choose icon · {o.icon || 'Arrow'}
        </button>
        {pick('iconSide', 'Icon position', ['Left', 'Right', 'None'])}
        <Choose
          label="Click effect"
          value={o.buttonPress || 'None'}
          opts={['None', 'Compress', 'Lift', 'Fade', 'Glow']}
          set={(s) => patch({ buttonPress: s as Props['buttonPress'] })}
        />
        {num('buttonBorder', 'Button border', 12)}
        {num('buttonShadow', 'Button shadow', 50)}
        {num('buttonPadding', 'Button padding', 64)}
        {pick('action', 'Destination', [
          'Next section',
          'Show message',
          ...d.pages.map((p) => p.name),
          ...new Set(d.pages.find((page) => page.content.includes(b))?.content.map((c) => c.type)),
        ])}
      </Fold>
      <Fold title="Image & media" initial={['Image', 'Video', 'Icon'].includes(k)} icon={<Image />}>
        <button className="link" onClick={() => open('Photo image')}>
          Replace media →
        </button>
        {txt('alt', 'Alternative text')}
        {num('imgWidth', 'Image width %')}
        {num('imgHeight', 'Image height', 1000)}
        {pick('ratio', 'Aspect ratio', ['Auto', '16/9', '4/3', '1/1', '3/4', '9/16'])}
        {pick('fit', 'Fit', ['contain', 'cover', 'fill'])}
        {num('zoom', 'Crop zoom', 300, 100)}
        {num('cropX', 'Horizontal crop')}
        {num('cropY', 'Vertical crop')}
        {num('imgRadius', 'Image radius')}
        {o.image && (
          <button className="link" onClick={() => patch({ image: '' })}>
            Remove image
          </button>
        )}
        {k === 'Hero' && (
          <>
            {['Second image', 'Third image', 'Fourth image'].map((s, i) => (
              <button key={s} className="link" onClick={() => open('Media ' + i)}>
                {s} · carousel or face-off
              </button>
            ))}
          </>
        )}
        {o.items.map((s, i) => (
          <button className="link" key={i} onClick={() => open('Media ' + i)}>
            Image {i + 1} · {s.split('|')[0]}
          </button>
        ))}
      </Fold>
      <Fold title="Typography" icon={<Type />}>
        {pick('font', 'Font', ['', ...fonts])}
        {num('size', 'Font size', 180)}
        {num('weight', 'Weight', 1000, 0, 100)}
        {color('color', 'Text colour', d.theme.ink)}
        {num('line', 'Line height', 3, 0, 0.1)}
        {num('tracking', 'Letter spacing', 15, -5, 0.1)}
        {pick('align', 'Alignment', ['left', 'center', 'right'])}
      </Fold>
      <Fold title="Layout & effects" icon={<Box />}>
        {num('columns', 'Columns', 10, 1)}
        {num('width', 'Width %', 100, 5)}
        {num('height', 'Min height', 1100)}
        {num('margin', 'Margin')}
        {num('opacity', 'Opacity')}
        {num('border', 'Border preset', 30)}
        {color('stroke', 'Border colour', d.theme.ink)}
        {num('shadow', 'Shadow', 50)}
        {num('motion', 'Animation', 50)}
        {num('hover', 'Hover', 50)}
        {num('speed', 'Duration (ms)', 5000, 0, 50)}
        {pick('mobile', 'Mobile behaviour', ['Stack', 'Single column', 'Keep layout', 'Hide'])}
        <button className="link" onClick={() => open('Effects')}>
          Browse presets →
        </button>
      </Fold>
      <div className="row mini-actions">
        {[
          ['Up', ArrowUp],
          ['Down', ArrowDown],
          ['Duplicate', Copy],
          ['Remove', Trash2],
        ].map(([label, Icon]) => (
          <button key={String(label)} title={String(label)} onClick={() => act(String(label))}>
            <Icon />
            {String(label)}
          </button>
        ))}
      </div>
    </>
  )
}
export function Notes({ d, current, b }: { d: Design; current: boolean; b?: Block }) {
  return (
    <div className="ed-notes">
      <div className="notice">
        <Palette />
        <div>
          <b>{current ? 'Approved design' : 'Automatically added to draft'}</b>
          <small>
            {current
              ? 'These choices are in the approved design.'
              : 'Review sample content before approval.'}
          </small>
        </div>
      </div>
      <b className="row">
        <FileText /> Requirement Notes
      </b>
      {b && (
        <div className="note">
          <Check />
          <div>
            <details>
              <summary>
                {displayName(b.type)} · {b.props.layout}
              </summary>
              <p>{sectionNotes(d, b.props)}</p>
            </details>
            <p>{[b.props.title, b.props.label].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
      )}
      {designNotes(d).map(([title, text], i) => (
        <div className="note" key={i}>
          {current ? <CheckCircle2 /> : <Check />}
          <div>
            <b>{title}</b>
            <p>{text}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
