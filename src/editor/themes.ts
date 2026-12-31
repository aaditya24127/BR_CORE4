import type { Block, Design, Tokens } from './schema'
import { arrangements, layouts } from './library'

// Each direction composes existing editable blocks. Keep content, ids, actions, uploads and form fields.
type Recipe = [
  header: string,
  hero: string,
  grid: string,
  columns: number,
  gutter: number,
  radius: number,
]
export const directions: Record<string, Recipe> = {
  'Modern Clean': ['Logo left', 'Split screen', 'Grid', 4, 28, 12],
  Minimal: ['Centred logo', 'Image left', 'Two columns', 2, 44, 0],
  Bold: ['Sticky', 'Overlapping', 'Split screen', 3, 28, 0],
  Classic: ['Centred logo', 'Editorial', 'Three columns', 3, 36, 4],
  Glassmorphism: ['Floating', 'Split screen', 'Bento grid', 4, 36, 26],
  Neumorphism: ['Logo left', 'Image left', 'Grid', 3, 40, 26],
  Minimalism: ['Logo left', 'Centred', 'Masonry', 3, 54, 0],
  'Material Design': ['Sticky', 'Image left', 'Card layout', 3, 32, 18],
  'Flat Design': ['Logo left', 'Split screen', 'Split screen', 4, 32, 2],
  'Modern Corporate': ['Sticky', 'Split screen', 'Three columns', 3, 40, 4],
  Luxury: ['Centred logo', 'Centred', 'Two columns', 2, 45, 0],
  Brutalism: ['Logo left', 'Image left', 'Grid', 2, 16, 0],
  'Neo-brutalism': ['Floating', 'Split screen', 'Card layout', 3, 28, 8],
  'Dark Mode': ['Sticky', 'Fullscreen', 'Grid', 3, 36, 14],
  'Light Mode': ['Centred logo', 'Split screen', 'Masonry', 4, 38, 18],
  Gradient: ['Floating', 'Image left', 'Bento grid', 3, 35, 26],
  'Bento Grid': ['Logo left', 'Image left', 'Bento grid', 4, 18, 26],
  Retro: ['Centred logo', 'Split screen', 'Card layout', 3, 36, 30],
  Futuristic: ['Floating', 'Fullscreen', 'Grid', 4, 26, 8],
  Editorial: ['Centred logo', 'Image left', 'Masonry', 2, 32, 0],
  'Soft UI': ['Floating', 'Centred', 'Grid', 3, 36, 24],
  Monochrome: ['Logo left', 'Image left', 'Grid', 4, 26, 0],
  Pastel: ['Centred logo', 'Split screen', 'Masonry', 3, 38, 30],
  'Clean SaaS': ['Floating', 'Centred', 'Three columns', 3, 44, 16],
  '3D-inspired': ['Floating', 'Overlapping', 'Card layout', 3, 34, 22],
  Cyberpunk: ['Sticky', 'Image left', 'Split screen', 3, 22, 0],
  'Professional Dashboard': ['Logo left', 'Split screen', 'Bento grid', 4, 16, 10],
  'Creative Portfolio': ['Logo left', 'Image left', 'Masonry', 2, 24, 0],
  'Cinematic arena': ['Transparent', 'Fullscreen', 'Grid', 3, 30, 0],
}
export function themeBlock(b: Block, t: Tokens): Block {
  const recipe = directions[t.theme]
  if (!recipe) return b
  const [header, hero, grid, columns, padding, radius] = recipe
  const props = { ...b.props }
  const { type } = b
  if (type === 'Header') {
    props.features = props.features.filter(
      (f) => !['Floating', 'Transparent', 'Sticky', 'Mega menu'].includes(f),
    )
    if (['Floating', 'Transparent', 'Sticky'].includes(header)) props.features.push(header)
    props.layout = header
    props.variant = layouts.Header!.indexOf(header)
    props.radius = header === 'Floating' ? Math.max(radius, 18) : 0
    props.padding = padding
    props.vertical = header === 'Floating' ? 12 : 16
  } else if (type === 'Hero') {
    // A carousel or paired composition can contain more than one user-selected image.
    const multi = props.media.some(Boolean) && ['Face-off', 'Carousel'].includes(props.layout)
    if (!multi) {
      props.layout = hero
      props.variant = layouts.Hero!.indexOf(hero)
      props.align = hero === 'Centred' ? 'center' : 'left'
    }
    props.radius = radius
    props.padding = padding
    props.vertical = hero === 'Centred' ? 24 : padding + 8
  } else if (type === 'Banner') {
    props.layout = hero === 'Image left' ? 'Image + Text (Promo)' : 'Image left'
    props.variant = layouts.Banner!.indexOf(props.layout)
    props.radius = radius
  } else if (
    [
      'Products',
      'Categories',
      'Gallery',
      'Cards',
      'Projects',
      'Features',
      'Services',
      'Articles',
      'Properties',
      'Rooms',
    ].includes(type)
  ) {
    props.layout = grid
    props.variant = (layouts[type] || arrangements).indexOf(grid)
    if (props.variant < 0) props.variant = arrangements.indexOf(grid)
    props.columns = columns
    props.padding = padding
    props.radius = radius
  } else return b
  return { type, props }
}

export function applyTheme(d: Design, t: Tokens): Design {
  return {
    ...d,
    theme: t,
    pages: d.pages.map((page) => ({ ...page, content: page.content.map((b) => themeBlock(b, t)) })),
  }
}
