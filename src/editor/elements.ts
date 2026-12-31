import type { Block, Props, Kind, ImageSettings, Lettering } from './schema'
import { font } from './library'
import type { CSSProperties } from 'react'

export function textStyle(config?: Lettering): CSSProperties | undefined {
  if (!config) return
  return {
    fontFamily: config.font ? font(config.font) : undefined,
    fontSize: config.size || undefined,
    fontWeight: config.weight || undefined,
    color: config.color,
    textAlign: config.align,
    lineHeight: config.line || undefined,
    letterSpacing: config.tracking !== undefined ? config.tracking + 'px' : undefined,
  }
}
export const slot = (name: string) => Number(name.split('-')[1])
export const imagePart = (part: string) => part === 'image' || part.startsWith('media-')
export const mediaProps = (p: Props, index: number): Props => ({ ...p, ...p.mediaSettings?.[index] })
export const heroTypes: Kind[] = ['Hero', 'CTA', 'About', 'Banner']
export function mediaKey(p: Props, type: Kind, index: number) {
  if (p.hiddenMedia?.includes(index)) return ''
  if (index === 0 && !heroTypes.includes(type) && p.image) return p.image
  return (
    p.media[index] ||
    (type === 'Roster'
      ? 'icon:user-circle'
      : type === 'Gallery' || type === 'Carousel'
        ? 'product:' + (index % 9)
        : '')
  )
}
export function replaceImage(b: Block, part: string, key: string): Partial<Props> {
  const p = b.props,
    i = slot(part)
  if (!Number.isInteger(i)) return { image: key, emptyImage: !key }
  const media = Array.from({ length: Math.max(p.media.length, i + 1) }, (_, j) =>
    j === i ? key : p.media[j] || '',
  )
  const hiddenMedia = (p.hiddenMedia || []).filter((index) => index !== i)
  if (!key) hiddenMedia.push(i)
  return { media, hiddenMedia, ...(i === 0 && !heroTypes.includes(b.type) ? { image: '' } : {}) }
}
export function imagePatch(p: Props, part: string, style: ImageSettings): Partial<Props> {
  const i = slot(part)
  return Number.isInteger(i)
    ? { mediaSettings: { ...p.mediaSettings, [i]: { ...p.mediaSettings?.[i], ...style } } }
    : style
}
export function reorderItems(p: Props, indices: number[], type: Kind): Partial<Props> {
  const take = (a: string[]) => (a.length ? indices.map((i) => a[i] || '') : [])
  const positions = { ...p.positions }
  for (const key of Object.keys(positions))
    if (/^(item|detail|link|media)-/.test(key)) delete positions[key]
  const lettering = { ...p.lettering }
  for (const key of Object.keys(lettering)) if (/^(item|detail|link)-/.test(key)) delete lettering[key]
  const mediaSettings: Props['mediaSettings'] = {}
  const hiddenMedia: number[] = []
  indices.forEach((old, i) => {
    for (const prefix of ['item-', 'detail-', 'link-', 'media-']) {
      const pos = p.positions?.[prefix + old]
      if (pos) positions[prefix + i] = pos
    }
    if (p.mediaSettings?.[old]) mediaSettings[i] = p.mediaSettings[old]
    if (p.hiddenMedia?.includes(old)) hiddenMedia.push(i)
    for (const prefix of ['item-', 'detail-', 'link-']) {
      const oldStyle = p.lettering?.[prefix + old]
      if (oldStyle) lettering[prefix + i] = oldStyle
    }
  })
  const useMain = [
    'Gallery',
    'Categories',
    'Products',
    'Roster',
    'Cards',
    'Carousel',
    'Predictions',
  ].includes(type)
  const media = useMain ? indices.map((i) => mediaKey(p, type, i)) : take(p.media)
  return {
    items: take(p.items),
    media,
    links: take(p.links),
    lettering,
    positions,
    mediaSettings,
    hiddenMedia,
    ...(useMain ? { image: '' } : {}),
  }
}
const defaultLabels: Record<string, string> = {
  viewall: 'View All',
  nextslide: 'Next slide',
  newsletter: 'Email address',
  'unit-0': 'Days',
  'unit-1': 'Hours',
  'unit-2': 'Minutes',
  'unit-3': 'Seconds',
}
export const isLabel = (part: string) => Object.hasOwn(defaultLabels, part)
export function contentOf(p: Props, part: string) {
  if (isLabel(part)) return p.microcopy?.[part] ?? defaultLabels[part]
  const [kind] = part.split('-'),
    i = slot(part)
  switch (kind) {
    case 'item':
    case 'link':
      return p.items[i]?.split('|')[0] || ''
    case 'detail':
      return p.items[i]?.split('|')[1] || ''
    case 'field':
      return p.fields[i]?.label || ''
    case 'label':
    case 'secondary':
    case 'tagline':
    case 'title':
    case 'body':
      return p[kind] || ''
    default:
      return ''
  }
}
export function updateContent(p: Props, part: string, value: string): Partial<Props> {
  if (isLabel(part)) return { microcopy: { ...p.microcopy, [part]: value } }
  const [kind] = part.split('-'),
    i = slot(part)
  if (kind === 'field') return { fields: p.fields.map((f, j) => (i === j ? { ...f, label: value } : f)) }
  if (Number.isInteger(i)) {
    const items = p.items.slice()
    while (items.length <= i) items.push('')
    const parts = items[i].split('|')
    parts[kind === 'detail' ? 1 : 0] = value.replaceAll('|', ' ')
    items[i] = parts.join('|').slice(0, 200)
    return { items }
  }
  return { [kind]: value }
}

export function suggestions(d: string, section: string, part: string, brand: string) {
  const subject = brand || d.split('/').at(-1)?.trim() || 'our collection'
  const source = d + ' ' + brand + ' ' + section
  const suggestions = /baker|pastry|bread|cake/i.test(source)
    ? [
        ['Fresh from the oven', 'Baked with care, every day', 'A little slice of joy'],
        ['Slow mornings. Warm pastries.', 'From our ovens to your table', 'Good things take time'],
        [
          'Explore our breads, pastries and celebration cakes. Choose a favourite for your next visit.',
          'Find your morning loaf or a cake worth gathering around. Browse the menu and plan your order.',
          'Take a look inside the bakery, from the first batch of bread to the finishing touch on a cake.',
        ],
        ['Explore the menu', 'Order a cake', 'See what’s baking'],
      ]
    : /restaurant|pizza|dining|cafe/i.test(source)
      ? [
          ['Come hungry', 'Gather around our table', 'Explore the menu'],
          ['Good food, good company', 'A taste of the neighbourhood', 'Make tonight a little special'],
          [
            'Explore our menu, find a dish you love and book a table for your next meal.',
            'Get to know our kitchen and the dishes that bring people together.',
            'Take a look at the menu and plan your visit with friends or family.',
          ],
          ['View menu', 'Reserve a table', 'Browse dishes'],
        ]
      : /wrestl|mfn|sports|arena/i.test(source)
        ? [
            ['The main event awaits', 'Inside ' + subject, 'Every match. One night.'],
            ['The road to the ring', 'Meet the contenders', 'Feel the crowd'],
            [
              'Check the match card and meet the competitors before the opening bell.',
              'Explore the schedule, follow the action and find the match you’ve been waiting for.',
              'Find event details, matchups and updates in one place.',
            ],
            ['View matches', 'Meet the roster', 'See schedule'],
          ]
        : /travel|hotel|resort/i.test(source)
          ? [
              ['Your next escape', 'Find your favourite place', 'Explore ' + subject],
              ['Take the scenic route', 'Room to explore', 'Plan a trip your way'],
              [
                'Explore your options, compare the details and plan a stay that suits you.',
                'Discover places to stay and experiences to add to your itinerary.',
                'Take a closer look at the destination before choosing your dates.',
              ],
              ['Explore stays', 'Choose dates', 'Plan a visit'],
            ]
          : /commerce|store|shop/i.test(source)
            ? [
                ['Find your everyday favourites', 'New finds for you', 'Discover ' + subject],
                ['Made for everyday life', 'The latest collection', 'Find your style'],
                [
                  'Explore new arrivals and compare your favourite pieces in one place.',
                  'Browse the collection by category, check the details and choose what suits you.',
                  'Find everyday essentials and discover something new for your next order.',
                ],
                ['Shop now', 'Browse collection', 'See new arrivals'],
              ]
            : [
                ['Discover ' + subject, 'Get started with ' + subject, 'A closer look at ' + subject],
                ['Start here', 'Designed around you', 'A new way to explore'],
                [
                  'Get to know ' + subject + ' and explore the options available to you.',
                  'See what’s available, compare the details and decide on your next step.',
                  'Find answers to common questions or reach out to learn more.',
                ],
                ['Get started', 'Explore more', 'Contact us'],
              ]
  const i =
    part === 'tagline'
      ? 1
      : part === 'body' || part.startsWith('detail')
        ? 2
        : ['label', 'secondary'].includes(part)
          ? 3
          : 0
  return suggestions[i]
}
