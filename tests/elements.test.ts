import { expect, test } from 'vitest'
import { block } from '../src/editor/library'
import { component } from '../src/editor/schema'
import {
  contentOf,
  imagePatch,
  mediaKey,
  reorderItems,
  replaceImage,
  updateContent,
} from '../src/editor/elements'

test('gallery images, hidden slots and typography follow their captions through moves and removal', () => {
  const b = block('Gallery', {
    items: ['Cake', 'Bread|Warm', 'Toast'],
    image: 'product:8',
    media: [],
    lettering: { 'detail-1': { size: 14 }, title: { weight: 800 } },
  })
  const p = b.props
  Object.assign(p, replaceImage(b, 'media-1', 'art:bread'))
  Object.assign(p, imagePatch(p, 'media-1', { zoom: 160, alt: 'Sourdough' }))
  Object.assign(p, replaceImage(b, 'media-2', ''))
  Object.assign(p, reorderItems(p, [2, 0, 1], b.type))
  expect(p.items).toEqual(['Toast', 'Cake', 'Bread|Warm'])
  expect(p.items.map((_, i) => mediaKey(p, b.type, i))).toEqual(['', 'product:8', 'art:bread'])
  expect(p.mediaSettings).toEqual({ 2: { zoom: 160, alt: 'Sourdough' } })
  expect(p.lettering).toEqual({ title: { weight: 800 }, 'detail-2': { size: 14 } })
  Object.assign(p, reorderItems(p, [0, 1], b.type))
  expect(p.mediaSettings).toEqual({})
  expect(p.hiddenMedia).toEqual([0])
  expect(component.parse(b)).toEqual(b)
})
test('editing a countdown label leaves the value intact and cannot leak between blocks', () => {
  const a = block('Countdown', { items: ['03', '12', '45', '04'] })
  const other = block('Countdown')
  Object.assign(a.props, updateContent(a.props, 'unit-0', 'Días'))
  const saved = component.parse(a)
  expect(contentOf(saved.props, 'unit-0')).toBe('Días')
  expect(contentOf(saved.props, 'item-0')).toBe('03')
  expect(contentOf(other.props, 'unit-0')).toBe('Days')
})
test('reordering the navigation keeps the logo and correct destinations', () => {
  const a = block('Header', {
    items: ['Home', 'Store'],
    links: ['Homepage', 'Products'],
    image: 'icon:bread',
  })
  Object.assign(a.props, reorderItems(a.props, [1, 0], a.type))
  expect(a.props.links).toEqual(['Products', 'Homepage'])
  expect(a.props.image).toBe('icon:bread')
})
