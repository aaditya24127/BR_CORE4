import { themeBlock } from './themes'
import { block, buttons, themes } from './library'
import { kinds, layout, type Block, type Design, type Props, type Kind } from './schema'
import { contentOf, updateContent, imagePatch, imagePart, mediaProps, slot, heroTypes } from './elements'

const swatches: Record<string, string> = {
  'dark blue': '#142454',
  'light blue': '#bae0ff',
  navy: '#141d42',
  purple: '#6530ec',
  violet: '#763bd8',
  lavender: '#ece7ff',
  red: '#cc153c',
  black: '#111111',
  gold: '#ce9934',
  green: '#179657',
  white: '#ffffff',
  blue: '#2367da',
  orange: '#eb751b',
  yellow: '#ffd342',
  pink: '#eb4294',
  teal: '#007d79',
  cream: '#fff5df',
  gray: '#727587',
  grey: '#727587',
}
const aliases: Record<string, Kind> = {
  'navigation bar': 'Header',
  navigation: 'Header',
  navbar: 'Header',
  'hero banner': 'Hero',
  'product grid': 'Products',
  'contact form': 'Contact',
  'sign in': 'Login',
  testimonials: 'Testimonials',
  'photo gallery': 'Gallery',
  'frequently asked questions': 'FAQ',
}
function findKind(text: string) {
  for (const [key, k] of Object.entries(aliases))
    if (new RegExp('\\b' + key + '\\b', 'i').test(text)) return k
  return kinds.find((k) => new RegExp('\\b' + k.replace(/s$/, '') + 's?\\b', 'i').test(text))
}
const neutral = /\b(?:don['’]?t|do not|never|avoid|except|without|not|no|leave|keep|preserve)\b/i
export const protectedRequest = (s: string) =>
  neutral.test(s) || /[<>{}]|https?:|javascript:|\b(?:remove|delete|discard|hide|erase)\b/i.test(s)
export function copyPart(s: string, selected: string) {
  if (/\b(?:tagline|eyebrow|kicker)\b/i.test(s)) return 'tagline'
  if (/\b(?:subheading|subtitle|paragraph|description|body)\b/i.test(s)) return 'body'
  if (/\b(?:button|cta|label)\b/i.test(s)) return 'label'
  if (/\b(?:heading|headline|title)\b/i.test(s)) return 'title'
  return /^(?:label|secondary|tagline|title|body|item-\d+|link-\d+|detail-\d+|field-\d+)$/.test(selected)
    ? selected
    : 'title'
}
export function editTarget(s: string, selected: Block, blocks: Block[]) {
  const k = findKind(s.replace(/\b(?:button|image|text|photo|picture|cta)s?\b/gi, ''))
  if (!k || selected.type === k) return selected
  return blocks.find((b) => b.type === k)
}
function clauses(s: string) {
  const quotes: string[] = []
  const masked = s.replace(/"[^"]*"|“[^”]*”|'[^']*'/g, (m) => {
    quotes.push(m)
    return '\uE000' + (quotes.length - 1) + '\uE001'
  })
  return masked
    .split(
      /\s*(?:[;\n]+|,\s*(?:and\s+)?(?=(?:please |then )?(?:make|add|change|set|remove|increase|decrease|move|use|turn|give|put|switch|insert|delete|apply|center|centre|zoom)\b)|\b(?:and then|then|and)\s+(?=(?:please )?(?:make|add|change|set|remove|increase|decrease|move|use|turn|give|put|switch|insert|delete|apply|center|centre|zoom|the|a|buttons?|hero|header|footer|rounded|larger|smaller|floating)\b))\s*/i,
    )
    .map((a) =>
      a
        .replace(/\uE000(\d+)\uE001/g, (_, i) => quotes[Number(i)])
        .trim()
        .replace(/^please\s+/i, '')
        .replace(/[.!]$/, '')
        .trim(),
    )
    .filter(Boolean)
}
function exactKind(s: string): Kind | undefined {
  const noun = s
    .toLowerCase()
    .replace(/^(?:(?:our|this|the|my|a|an|new|another|one)\s+)+/, '')
    .replace(/\s+(?:section|block|component)$/, '')
  return (
    (Object.hasOwn(aliases, noun) ? aliases[noun] : undefined) ||
    kinds.find((k) => [k.toLowerCase(), k.toLowerCase().replace(/s$/, '')].includes(noun))
  )
}
function readable(hex: string) {
  const rgb = hex
    .slice(1)
    .match(/../g)!
    .map((s) => parseInt(s, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 0.18 ? '#11132d' : '#ffffff'
}
export function editPlan(
  request: string,
  selected: Block,
  d: Design,
  part = 'section',
  forbidden: Kind[] = [],
) {
  const page = d.pages.find((p) => p.content.some((b) => b.props.id === selected.props.id))
  const changes: string[] = [],
    missed: string[] = []
  const blocks = page?.content.map((b) => ({ ...b, props: { ...b.props } })) || []
  const theme = { ...d.theme }
  function apply(s: string) {
    const current = blocks.find((b) => b.props.id === selected.props.id) || blocks[0]
    if (!current || /[<>{}]|javascript:|https?:/i.test(s)) return false
    const literal =
      s.match(
        /^(?:(?:change|set|rename|update|replace|make|write)\s+)?(?:the\s+)?((?:(?:hero|header|banner|footer|gallery|selected|this|main)\s+)?(?:button (?:text|label)|cta|heading|headline|title|tagline|body|subtitle|description|text|label|caption|link|paragraph))\s*(?:to read|to say|to|as|with|:|=|reads?|say)\s+(.+)$/i,
      ) || s.match(/^(title|tagline|body|label)\s+(.+)$/i)
    if (
      literal &&
      !/^(?:#[0-9a-f]{6}|\d+\s*px|bold|center|left|right)$/i.test(literal[2]) &&
      !Object.hasOwn(swatches, literal[2].toLowerCase())
    ) {
      const target = editTarget(literal[1], current, blocks)
      if (!target) return false
      const field = copyPart(literal[1], target === current ? part : 'title')
      const text = literal[2].trim().replace(/^["“']|["”']$/g, '')
      if (!text || (!['title', 'body'].includes(field) && text.length > 200)) return false
      Object.assign(target.props, updateContent(target.props, field, text))
      return target.type + ' · ' + field + ' → ' + text
    }
    if (neutral.test(s)) return false
    const structure = s.match(
      /^(?:can you |could you |i want (?:you to )?)?(add|insert|place|put|move|remove|delete)\s+(.+?)(?:\s+(above|below|before|after)\s+(.+))?$/i,
    )
    if (
      structure &&
      !/^(?:move|put) (?:the )?(?:hero )?(?:image|picture|photo) (?:to (?:the )?)?(?:left|right)$/i.test(
        s,
      )
    ) {
      const [, verb, what, side, destination] = structure
      const k =
        exactKind(what) ||
        (/^(?:this|selected)(?: section| block)?$/i.test(what) ? current.type : undefined)
      const relative = destination ? exactKind(destination) : undefined
      const anchor = relative ? blocks.find((b) => b.type === relative) : undefined
      if (!k || (side && !anchor)) return false
      const existing = k === current.type ? current : blocks.find((b) => b.type === k)
      if (/^(remove|delete)$/i.test(verb)) {
        if (!existing || side || blocks.length === 1) return false
        blocks.splice(blocks.indexOf(existing), 1)
        return 'Remove ' + k
      }
      if (forbidden.includes(k)) return false
      const move = /^move$/i.test(verb)
      if (move && (!anchor || !existing || existing === anchor)) return false
      if (move) blocks.splice(blocks.indexOf(existing!), 1)
      const footer = blocks.findIndex((b) => b.type === 'Footer')
      const index = anchor
        ? blocks.indexOf(anchor) + Number(/after|below/i.test(side))
        : k === 'Header'
          ? 0
          : footer < 0
            ? blocks.length
            : footer
      blocks.splice(index, 0, move ? existing! : block(k))
      return (move ? 'Move ' : 'Add ') + k + (anchor ? ' ' + side + ' ' + anchor.type : '')
    }
    if (/\b(?:remove|delete|add|discard|hide|erase)\b/i.test(s)) return false
    const target = editTarget(s, current, blocks)
    if (!target) return false
    const p = target.props
    const field = copyPart(s, target === current ? part : 'title')
    const letter = (style: NonNullable<Props['lettering']>[string]) => {
      p.lettering = { ...p.lettering, [field]: { ...p.lettering?.[field], ...style } }
    }
    const nav = /\b(floating|sticky|transparent|hamburger|mega menu|normal)\b/i
      .exec(s)?.[0]
      .toLowerCase()
    if (nav && target.type === 'Header' && !/buttons?/i.test(s)) {
      const layouts = ['Floating', 'Sticky', 'Transparent', 'Hamburger', 'Mega menu']
      const name = layouts.find((a) => a.toLowerCase() === nav) || 'Logo left'
      p.layout = name
      p.features = [
        ...new Set([
          ...p.features.filter((f) => !layouts.includes(f)),
          ...(nav === 'normal' ? [] : [name]),
        ]),
      ]
      return 'Navigation · ' + name
    }
    const typography = /\b(title|heading|paragraph|text|body|headline|tagline|font|caption)\b/i.test(s)
    const emphasis = typography && /\b(bold|heavier|lighter|regular weight)\b/i.exec(s)
    if (emphasis) {
      const weight = /bold|heavier/i.test(emphasis[0]) ? 800 : 400
      letter({ weight })
      return target.type + ' ' + field + ' · weight ' + weight
    }
    const chosen =
      [...themes]
        .sort((a, b) => b.theme.length - a.theme.length)
        .find((t) => s.toLowerCase().includes(t.theme.toLowerCase())) ||
      (/\b(premium|luxurious|upscale)\b/i.test(s)
        ? themes[10]
        : /\bdark(?:er)? (?:theme|mode)\b/i.test(s)
          ? themes[13]
          : undefined)
    if (chosen) {
      Object.assign(theme, chosen)
      blocks.forEach((b, i) => {
        blocks[i] = themeBlock(b, chosen)
      })
      return 'Theme · ' + chosen.theme
    }
    const image = /\b(image|photo|picture|artwork)\b/i.test(s) || (target === current && imagePart(part))
    const direction = s.match(/\b(left|right|cent(?:er|re))\b/i)?.[0].toLowerCase()
    if (direction && image && heroTypes.includes(target.type) && !/\b(text|title|heading)\b/i.test(s)) {
      p.layout = direction === 'left' ? 'Image left' : direction === 'right' ? 'Split screen' : 'Centred'
      return target.type + ' image · ' + p.layout
    }
    if (direction && /align|centre|center|text|heading/i.test(s)) {
      const align = direction === 'left' || direction === 'right' ? direction : 'center'
      if (typography) letter({ align })
      else p.align = align
      return target.type + (typography ? ' ' + field : '') + ' · align ' + align
    }
    const color =
      s.match(/#[\da-f]{6}\b/i)?.[0] ||
      Object.entries(swatches).find(([k]) => new RegExp('\\b' + k + '\\b', 'i').test(s))?.[1]
    const button = /\b(?:buttons?|cta)\b/i.test(s)
    const scoped =
      !!findKind(s.replace(/\b(?:buttons?|text|image|cta)\b/gi, '')) ||
      /\b(this|selected|section)\b/i.test(s)
    const notes: string[] = []
    if (color) {
      if (button && /text|label/i.test(s)) {
        p.buttonColor = color
        notes.push(target.type + ' button text')
      } else if (button && scoped) {
        p.fill = color
        p.buttonColor = readable(color)
        notes.push(target.type + ' button')
      } else if (/background|backdrop/i.test(s)) {
        if (scoped) {
          p.background = color
          p.gradient = ''
          p.color = readable(color)
          notes.push(target.type + ' background')
        } else {
          theme.background = color
          theme.ink = readable(color)
          notes.push('Site background')
        }
      } else if (/\b(?:text|title|heading|tagline|body|paragraph|headline)\b/i.test(s)) {
        letter({ color })
        notes.push(target.type + ' ' + field)
      } else {
        theme.primary = color
        notes.push('Primary colour')
      }
      notes.push(color)
    }
    const btn = /\b(round|rounder|rounded|pill|softer)\b/i.test(s)
      ? 'Pill'
      : buttons.find((k) => new RegExp('\\b' + k.split(' ')[0] + '\\b', 'i').test(s))
    if (btn === 'Pill' && !button && /corner|card|radius/i.test(s)) {
      p.radius = 24
      notes.push(target.type + ' · rounded corners')
    } else if (btn && (button || btn === 'Pill')) {
      if (scoped) {
        p.btn = btn
        p.btnRadius = btn === 'Pill' ? 50 : 0
      } else {
        theme.button = btn
        if (btn === 'Pill') theme.radius = 24
      }
      notes.push((scoped ? target.type : 'Site') + ' buttons · ' + btn)
    }
    const bigger = /larger|bigger|increase|enlarge|zoom in|more (?:space|padding)/i.test(s)
    const smaller = /smaller|shrink|decrease|reduce|zoom out|less (?:space|padding)/i.test(s)
    const number = s.match(/\b(\d{1,3})\s*(px|%|columns?)/i)
    if (bigger || smaller || number) {
      const value = (old: number, step: number, min: number, max: number) =>
        Math.max(min, Math.min(max, number ? Number(number[1]) : old + (bigger ? step : -step)))
      if (/spacing|padding|space/i.test(s)) {
        p.vertical = value(p.vertical, 10, 0, 160)
        p.padding = value(p.padding, 10, 0, 160)
        notes.push(target.type + ' spacing · ' + p.padding + ' px')
      } else if (/column/i.test(s) && number) {
        p.columns = value(p.columns, 1, 1, 10)
        notes.push(target.type + ' · ' + p.columns + ' columns')
      } else if (/zoom/i.test(s) || (image && !/font|heading|title|text/i.test(s))) {
        const key = target === current && imagePart(part) ? part : 'image'
        const zoom = value(mediaProps(p, slot(key)).zoom, 15, 25, 300)
        Object.assign(p, imagePatch(p, key, { zoom }))
        notes.push(target.type + ' ' + key + ' · ' + zoom + '%')
      } else if (button) {
        p.btnSize = value(p.btnSize || 15, 3, 8, 72)
        notes.push(target.type + ' button · ' + p.btnSize + ' px')
      } else if (
        /heading|title|text|font|paragraph|body|tagline|headline/i.test(s) ||
        contentOf(p, part)
      ) {
        const size = value(
          p.lettering?.[field]?.size || (field === 'title' ? p.size || 32 : 16),
          5,
          8,
          140,
        )
        letter({ size })
        notes.push(target.type + ' ' + field + ' · ' + size + ' px')
      }
    }
    return notes.length ? notes.join(' ') : false
  }
  const parts = clauses(request)
  if (parts.length > 10)
    return { design: d, changes: [], missed: ['Try ten or fewer changes at a time.'] }
  for (const clause of parts) {
    const change = apply(clause)
    if (change) changes.push(change)
    else missed.push(clause)
  }
  const proposed = {
    ...d,
    theme,
    pages: d.pages.map((p) =>
      p === page
        ? { ...p, content: blocks }
        : changes.some((c) => c.startsWith('Theme · '))
          ? { ...p, content: p.content.map((b) => themeBlock(b, theme)) }
          : p,
    ),
  }
  const valid = layout.safeParse(proposed)
  return {
    design: valid.success ? proposed : d,
    changes: valid.success ? changes : [],
    missed: valid.success ? missed : ['This edit exceeds the page or property limits.'],
  }
}
export const parseEdit = (s: string, b: Block, d: Design) => editPlan(s, b, d).design
