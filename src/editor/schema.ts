import { z } from 'zod'
export const counts = {
  Header: 40,
  Hero: 50,
  Button: 60,
  Footer: 30,
  Form: 40,
  Input: 25,
  Cards: 50,
  Products: 30,
  Pricing: 20,
  Testimonials: 20,
  Gallery: 25,
  Carousel: 20,
  Login: 20,
  Contact: 20,
  About: 20,
  Features: 30,
  FAQ: 15,
  CTA: 25,
  Sidebar: 15,
  Dashboard: 20,
  Table: 15,
  Chart: 20,
  Modal: 20,
  Search: 15,
  Dropdown: 15,
  Loading: 20,
  Notification: 15,
  Progress: 15,
  Timeline: 15,
  Countdown: 15,
  Empty: 20,
  Banner: 20,
  Categories: 15,
  Benefits: 10,
  Image: 10,
  Text: 10,
  Video: 10,
  Icon: 10,
  Accordion: 10,
  Tabs: 10,
  Newsletter: 10,
  Divider: 5,
  Matches: 10,
  Roster: 10,
  Predictions: 10,
  Schedule: 10,
  Doctors: 10,
  Appointments: 10,
  Menu: 10,
  Properties: 10,
  Courses: 10,
  Cart: 10,
  Jobs: 10,
  Rooms: 10,
  Team: 10,
  Projects: 10,
  Map: 10,
  Leaderboard: 10,
  Tracks: 10,
  Articles: 10,
  Services: 10,
  Social: 10,
  Statistics: 10,
  Speakers: 10,
  Destinations: 10,
  Registration: 10,
  Checkout: 10,
}
export type Kind = keyof typeof counts
export const kinds = Object.keys(counts) as Kind[]
export const formTypes = [
  'Contact',
  'Login',
  'Registration',
  'Booking',
  'Payment',
  'Survey',
  'Feedback',
  'Multi-step',
  'Custom',
  'Newsletter',
] as const
export const inputs = [
  'text',
  'email',
  'password',
  'tel',
  'number',
  'date',
  'time',
  'url',
  'search',
  'textarea',
  'select',
  'radio',
  'checkbox',
  'range',
  'color',
  'month',
  'week',
  'datetime-local',
  'file',
] as const
const text = z.string().max(1500),
  short = z.string().max(200),
  color = z.string().regex(/^#[a-fA-F0-9]{6}$/),
  int = (max = 100) => z.number().min(0).max(max)
export const field = z
  .object({
    label: short,
    type: z.enum(inputs),
    placeholder: short,
    required: z.boolean(),
    options: text,
    rule: z.enum(['None', 'Min 3 characters', 'Min 8 characters', 'Positive number', 'Business email']),
    step: z.number().int().min(1).max(8),
  })
  .strict()
export const assetKey = z
  .string()
  .max(220)
  .regex(/^(?:|arena|product:[0-8]|photo:[a-zA-Z0-9. _-]+|(?:icon|art|shape|upload):[a-zA-Z0-9._-]+)$/)
const styles = z
  .object({
    theme: short,
    primary: color,
    secondary: color,
    accent: color,
    background: color,
    ink: color,
    heading: short,
    body: short,
    button: short,
    buttonScale: z.number().min(0.7).max(1.6).optional(),
    radius: int(),
    depth: int(),
    border: int(10),
    space: int(60),
    headingWeight: int(1000),
    bodyWeight: int(1000),
    pattern: short,
    gradient: short,
    shadow: int(),
    motion: int(),
    hover: int(),
    line: int(3),
    tracking: z.number().min(-4).max(10),
  })
  .strict()
export type Tokens = z.infer<typeof styles>
const imageSettings = z
  .object({
    alt: short.optional(),
    zoom: int(300).optional(),
    imgWidth: int().optional(),
    imgHeight: int(1000).optional(),
    cropX: int().optional(),
    cropY: int().optional(),
    fit: z.enum(['contain', 'cover', 'fill']).optional(),
    imgRadius: int().optional(),
    ratio: short.optional(),
  })
  .strict()
const lettering = z
  .object({
    font: short.optional(),
    size: int(180).optional(),
    weight: int(1000).optional(),
    color: color.optional(),
    align: z.enum(['left', 'center', 'right']).optional(),
    line: int(3).optional(),
    tracking: z.number().min(-5).max(15).optional(),
  })
  .strict()
export type ImageSettings = z.infer<typeof imageSettings>
export type Lettering = z.infer<typeof lettering>
const props = z
  .object({
    id: z.uuid(),
    title: text,
    body: text,
    tagline: short.optional(),
    microcopy: z
      .record(z.string().regex(/^(viewall|nextslide|newsletter|unit-[0-3])$/), short)
      .optional(),
    secondaryAction: short.optional(),
    positions: z
      .record(
        z.string().regex(/^[a-z]+(?:-(?:\d+|search|cart|login|hamburger))?$/),
        z.object({ x: z.number().min(-100).max(100), y: z.number().min(-100000).max(100000) }),
      )
      .optional(),
    lettering: z.record(z.string().regex(/^[a-z]+(?:-\d+)?$/), lettering).optional(),
    mediaSettings: z.record(z.string().regex(/^\d{1,2}$/), imageSettings).optional(),
    hiddenMedia: z.array(z.int().min(0).max(39)).max(40).optional(),
    label: short,
    secondary: short,
    variant: z.number().int().min(0).max(99),
    items: z.array(short).max(40),
    image: assetKey,
    emptyImage: z.boolean().optional(),
    layout: short,
    background: color.optional(),
    color: color.optional(),
    fill: color.optional(),
    buttonColor: color.optional(),
    stroke: color.optional(),
    radius: int(),
    padding: int(160),
    vertical: int(160),
    margin: int(),
    align: z.enum(['left', 'center', 'right']),
    width: int(),
    height: int(1100),
    font: short,
    size: int(180),
    weight: int(1000),
    line: int(3),
    tracking: z.number().min(-5).max(15),
    opacity: int(),
    shadow: int(),
    border: int(),
    hover: int(),
    motion: int(),
    speed: int(5000),
    columns: int(10),
    action: short,
    buttonPress: z.enum(['None', 'Compress', 'Lift', 'Fade', 'Glow']).optional(),
    buttonBorder: int(12).optional(),
    buttonShadow: int(50).optional(),
    buttonPadding: int(64).optional(),
    btn: short,
    btnSize: int(),
    btnRadius: int(),
    icon: short,
    iconSide: short,
    alt: short,
    cropX: int(),
    cropY: int(),
    fit: z.enum(['cover', 'contain', 'fill']),
    ratio: short,
    imgRadius: int(),
    imgWidth: int(),
    imgHeight: int(1000),
    zoom: int(300),
    links: z.array(short).max(40),
    features: z.array(short).max(35),
    mobile: short,
    form: z.enum(formTypes),
    fields: z.array(field).max(50),
    success: short,
    error: short,
    input: short,
    submit: short,
    pattern: short,
    gradient: short,
    media: z.array(assetKey).max(40),
  })
  .strict()
export const component = z
  .object({ type: z.enum(kinds as [Kind, ...Kind[]]), props })
  .strict()
  .refine((s) => s.props.variant < counts[s.type], { message: 'Unknown component variant' })
export const page = z.object({ id: z.uuid(), name: short, content: z.array(component).max(90) })
export const shapes = [
  'Knot',
  'Orb',
  'Ring',
  'Cube',
  'Gem',
  'Capsule',
  'Cylinder',
  'Cone',
  'Wave',
] as const
const object3d = z
  .object({
    shape: z.enum(shapes),
    color,
    x: z.number().min(-180).max(180),
    y: z.number().min(-180).max(180),
    z: z.number().min(-180).max(180),
    scale: int(200).min(10),
    metal: int(),
    rough: int(),
    rotation: z.tuple([int(360), int(360), int(360)]),
  })
  .strict()
export const scene3d = z
  .object({
    objects: z.array(object3d).min(1).max(8),
    light: int(200),
    backdrop: color,
    transparent: z.boolean(),
    interactive: z.boolean().optional(),
  })
  .strict()
export type Scene3D = z.infer<typeof scene3d>
export const layout = z
  .object({
    template: short,
    theme: styles,
    pages: z.array(page).min(1).max(30),
    assets: z
      .array(
        z.object({
          id: z.uuid(),
          name: short,
          include: z.boolean(),
          reference: text,
          scene: scene3d.optional(),
          preferences: z.array(short).max(18).optional(),
          region: z.tuple([int(), int(), int(), int()]).optional(),
        }),
      )
      .max(100),
  })
  .superRefine((v, ctx) => {
    const ids = v.pages.flatMap((p) => [p.id, ...p.content.map((c) => c.props.id)])
    if (ids.length !== new Set(ids).size) ctx.addIssue({ code: 'custom', message: 'Duplicate ID' })
    for (const s of v.pages.flatMap((p) => p.content))
      for (const key of [s.props.image, ...s.props.media])
        if (key.startsWith('upload:') && !v.assets.some((a) => key === 'upload:' + a.id))
          ctx.addIssue({ code: 'custom', message: 'Missing upload' })
  })
export const statuses = [
  'Suggested',
  'Approved',
  'Rejected',
  'Deferred',
  'Developer review',
  'Revisit',
] as const
export const levels = ['Must have', 'Should have', 'Nice to have', 'Not now'] as const
export const decision = z.object({
  title: short,
  answer: text,
  criteria: text,
  status: z.enum(statuses),
  origin: z.enum(['BR', 'Client']),
  generatedBy: short.optional(),
  priority: z.enum(levels),
})
export const tech = z.object({ mode: short, rows: z.record(z.string().max(70), decision) })
export type Decision = z.infer<typeof decision>
export type Technical = z.infer<typeof tech>
export type Design = z.infer<typeof layout>
export type Block = z.infer<typeof component>
export type Props = z.infer<typeof props>
export type Field = z.infer<typeof field>
export function designNotes(d: Design) {
  const t = d.theme
  return [
    ['Theme', t.theme + ' · ' + d.template],
    ['Button style', t.button + (t.buttonScale ? ' at ' + Math.round(t.buttonScale * 100) + '%' : '')],
    ['Colour palette', [t.primary, t.secondary, t.accent, t.background, t.ink].join(' · ')],
    ['Fonts', t.heading + ' headings, ' + t.body + ' body'],
    [
      'Assets',
      d.assets
        .filter((a) => a.include)
        .map(
          (a) =>
            a.name +
            (a.scene
              ? ' · 3D scene · ' +
                (a.scene.interactive === false ? 'still' : 'drag to rotate') +
                ' · GLB included'
              : '') +
            (a.reference ? ' — ' + a.reference : '') +
            (a.preferences?.length ? ' · ' + a.preferences.join(', ') : '') +
            (a.region
              ? ' · selected area (x, y, width, height as %) ' + a.region.map(Math.round).join(', ')
              : ''),
        )
        .join(', ') || 'No uploaded files included',
    ],
    ...d.pages.map((p) => [p.name, p.content.map((c) => c.type).join(' → ') || 'Blank page']),
  ]
}
export const productNames = [
  'Headphones',
  'Shopping bags',
  'Black headset',
  'Armchair',
  'T-shirt',
  'Dumbbell',
  'Cosmetics',
  'Plant',
  'Handbag',
]
export function sectionNotes(v: Design, o: Props) {
  const media = (key: string) => {
    if (key.startsWith('product:')) return productNames[Number(key.split(':')[1])]
    if (!key.startsWith('upload:')) return key
    const a = v.assets.find((a) => 'upload:' + a.id === key)
    return a?.include ? a.name : 'Private file excluded from delivery'
  }
  const details = [
    o.layout,
    o.tagline,
    ...Object.entries(o.microcopy || {}).map(([part, label]) => part + ' “' + label + '”'),
    o.title,
    o.body,
    o.label &&
      [o.label, '→', o.action, o.btn || v.theme.button, o.buttonPress].filter(Boolean).join(' '),
    o.secondary && [o.secondary, o.secondaryAction].filter(Boolean).join(' → '),
    ...Object.entries(o.positions || {}).map(
      ([key, { x, y }]) => key + ' offset ' + x + '% horizontal, ' + y + '% vertical (of page width)',
    ),
    ...Object.entries(o.lettering || {}).map(
      ([name, style]) =>
        name +
        ' typography ' +
        Object.entries(style)
          .map(([key, val]) => key + ' ' + val)
          .join(', '),
    ),
    ...Object.entries(o.mediaSettings || {}).map(
      ([i, style]) =>
        'Image ' +
        (Number(i) + 1) +
        ' settings ' +
        Object.entries(style)
          .map(
            ([key, val]) =>
              key + ' ' + val + (key === 'zoom' || key === 'cropX' || key === 'cropY' ? '%' : ''),
          )
          .join(', '),
    ),
    o.emptyImage && !o.image && 'Image removed',
    o.hiddenMedia?.length && 'Hidden images ' + o.hiddenMedia.map((i) => i + 1).join(', '),
    o.width + '% width',
    o.height && o.height + 'px min height',
    o.radius + 'px corners',
    o.padding + ' × ' + o.vertical + 'px padding',
    o.margin && o.margin + 'px margin',
    o.background,
    o.color && 'text ' + o.color,
    o.gradient && 'gradient ' + o.gradient,
    o.pattern,
    o.font,
    o.size && o.size + 'px',
    o.weight && 'weight ' + o.weight,
    o.line && 'line height ' + o.line,
    o.tracking && 'tracking ' + o.tracking,
    o.align,
    'mobile ' + o.mobile,
    o.opacity !== 100 && 'opacity ' + o.opacity + '%',
    o.motion && 'animation ' + o.motion,
    o.hover && 'hover ' + o.hover,
    o.shadow && 'shadow ' + o.shadow,
    o.border && 'border ' + o.border + ' ' + (o.stroke || v.theme.ink),
    o.features.join(', '),
    o.icon && 'icon ' + o.icon + ' ' + o.iconSide,
    o.fill && 'fill ' + o.fill,
    o.buttonColor && 'button text ' + o.buttonColor,
    o.btnSize && 'button ' + o.btnSize + 'px',
    o.btnRadius && 'button radius ' + o.btnRadius + 'px',
    o.buttonShadow && 'button shadow ' + o.buttonShadow,
    o.buttonBorder && 'button border ' + o.buttonBorder,
    o.buttonPadding && 'button padding ' + o.buttonPadding,
    media(o.image),
    o.media.map(media).filter(Boolean).join(', '),
    o.alt && 'alt “' + o.alt + '”',
    (o.image || o.media.length) &&
      [
        o.fit,
        o.ratio,
        o.imgWidth + '%',
        o.imgHeight ? o.imgHeight + 'px' : '',
        'crop ' + o.cropX + '% ' + o.cropY + '%',
        'zoom ' + o.zoom + '%',
        o.imgRadius + 'px corners',
      ]
        .filter(Boolean)
        .join(' '),
    o.items.length && o.columns + ' columns',
    o.items.map((a, i) => a + (o.links[i] ? ' → ' + o.links[i] : '')).join(', '),
    o.fields.length &&
      o.form +
        ' · ' +
        o.input +
        ' inputs · ' +
        o.fields
          .map(
            (f) =>
              'step ' +
              f.step +
              ' ' +
              f.label +
              ' (' +
              [
                f.type,
                f.placeholder,
                f.required ? 'required' : 'optional',
                f.rule === 'None' ? '' : f.rule,
                ['select', 'radio'].includes(f.type) ? f.options : '',
              ]
                .filter(Boolean)
                .join(', ') +
              ')',
          )
          .join(', '),
    o.fields.length && [o.submit, o.success, o.error].join(' · '),
  ]
  return details.filter(Boolean).join(' · ')
}
export function decisionStatus(r: Decision, skipped = false) {
  return r.status === 'Suggested' && !r.answer ? (skipped ? 'Skipped' : 'Open') : r.status
}
export function studioBrief(d?: Design, approved?: Design, technical?: Technical, skipped = false) {
  const lines: string[] = []
  const same = JSON.stringify(d) === JSON.stringify(approved)
  for (const [v, status] of [
    [approved, 'Client approved'],
    [same ? undefined : d, 'Draft · pending approval'],
  ] as const) {
    if (!v) continue
    lines.push(
      '',
      'Design — ' + status,
      'Sample copy, prices, schedules and placeholder media need content review.',
      ...designNotes(v).map(([a, b]) => a + ' — ' + b),
    )
    const t = v.theme
    lines.push(
      'Style settings — ' +
        [
          t.headingWeight + ' / ' + t.bodyWeight + ' weight',
          t.line + ' line height',
          t.tracking + 'px tracking',
          t.radius + 'px radius',
          t.space + 'px spacing',
          'depth ' + t.depth,
          'border ' + t.border,
          'shadow ' + t.shadow,
          'hover ' + t.hover,
          'motion ' + t.motion,
          t.gradient && 'gradient ' + t.gradient,
          t.pattern,
        ]
          .filter(Boolean)
          .join(' · '),
    )
    for (const page of v.pages)
      for (const { type, props: o } of page.content) {
        lines.push(page.name + ' / ' + type + ' #' + (o.variant + 1) + ' · ' + sectionNotes(v, o))
      }
  }
  if (technical) {
    lines.push('', 'Technical decisions')
    for (const r of Object.values(technical.rows))
      lines.push(
        r.title +
          ' [' +
          decisionStatus(r, skipped) +
          (r.answer ? ' · ' + r.origin : '') +
          ' · ' +
          r.priority +
          '] ' +
          (r.status === 'Approved'
            ? r.answer + (r.origin === 'BR' ? ' · BR suggested' : '')
            : r.status === 'Rejected'
              ? 'Excluded' +
                (r.answer ? ' · ' + r.answer + (r.origin === 'BR' ? ' · BR suggested' : '') : '')
              : 'To be confirmed' +
                (r.answer
                  ? (r.origin === 'BR' ? ' · BR suggested · ' : ' · Proposed · ') + r.answer
                  : '')) +
          (r.criteria && r.status !== 'Rejected' ? '\n   Acceptance check: ' + r.criteria : ''),
      )
  }
  return lines
}
