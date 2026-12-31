import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { brief, projectSchema } from '../src/model'
import { discover } from '../src/discovery'
import { decide } from '../src/decisions'
import { component, layout, counts, kinds, studioBrief } from '../src/editor/schema'
import { block, fonts, themes, count } from '../src/editor/library'
import { plan, relevant } from '../src/editor/plan'
import { templates, compose, rank, parseEdit, industries } from '../src/editor/templates'
import art from '../src/editor/art.json'
import icons from '../src/editor/icons.json'
describe('Visual library', () => {
  it('validates every editable template and compares structures without IDs and copy', () => {
    expect(industries).toHaveLength(40)
    expect(new Set(templates.map((t) => t.key)).size).toBe(400)
    for (const category of industries) {
      const list = templates.filter((t) => t.category === category)
      const structures = new Set()
      for (const t of list) {
        const d = layout.parse(compose(t))
        expect(art).toContain(t.art)
        structures.add(JSON.stringify(d.pages.map((p) => p.content.map((c) => c.type))))
      }
      expect(structures.size, category).toBe(10)
    }
  })
  it('checks every variant, font, illustration, theme and built-in icon reference', () => {
    const images: Record<string, string> = {}
    for (const c of new Set(art.map((a) => a[0])))
      Object.assign(images, JSON.parse(readFileSync('public/art/' + c + '.json', 'utf8')))
    expect(art.filter((a) => !images[a]?.startsWith('data:image/svg+xml,'))).toEqual([])
    for (const f of fonts.slice(2))
      for (const ext of ['txt', 'woff2'])
        expect(existsSync('public/fonts/' + f.toLowerCase().replaceAll(' ', '-') + '.' + ext)).toBe(true)
    for (const t of themes) expect(fonts).toContain(t.heading)
    expect(icons).toContain('shopping-bag')
    expect(count).toBe(1130)
    for (const k of kinds) {
      const props = new Set<string>()
      for (let i = 0; i < counts[k]; i++) {
        const b = component.parse(block(k, {}, i))
        props.add(JSON.stringify({ ...b.props, id: null, variant: null }))
      }
      expect(props.size, k).toBe(counts[k])
    }
  })
  it('rejects unknown code, variants, missing uploads and duplicate IDs', () => {
    const d = compose(templates[0])
    const hero = d.pages[0].content[1]
    expect(component.safeParse({ ...hero, props: { ...hero.props, onClick: 'bad' } }).success).toBe(
      false,
    )
    expect(component.safeParse(block('Hero', { variant: 50 })).success).toBe(false)
    d.pages[0].content.push(hero)
    expect(layout.safeParse(d).success).toBe(false)
    d.pages[0].content.pop()
    hero.props.image = 'upload:' + crypto.randomUUID()
    expect(layout.safeParse(d).success).toBe(false)
  })
  it('keeps an approved version while previewing edits, never approves text commands', () => {
    const d = compose(templates[0])
    const next = parseEdit('make buttons rounded', d.pages[0].content[1], d)
    expect(d.theme.button).not.toEqual(next.theme.button)
    const out = studioBrief(next, d).join('\n')
    expect(out).toContain('Client approved')
    expect(out).toContain('Draft · pending approval')
    expect(out).toContain('Pill')
  })
})
describe('Plan and scope', () => {
  it('ranks wrestling first and carries excluded ticketing and deferred voting through the brief', () => {
    let p = discover('A WWE website for MFN Night')
    p = decide(
      p,
      p.items.find((i) => i.id === 'tickets')!,
      'No ticketing',
    )
    p = decide(
      p,
      p.items.find((i) => i.id === 'sections')!,
      'Fan predictions',
    )
    p.design = compose(rank(p)[0], p)
    expect(p.design.template).toBe('Sports / Wrestling')
    const blocks = p.design.pages[0].content.map((c) => c.type)
    expect(blocks).toEqual([
      'Header',
      'Hero',
      'Countdown',
      'Matches',
      'Roster',
      'Schedule',
      'Predictions',
      'Footer',
    ])
    p.technical = plan(p, 'Let BR Decide')
    p.technical.rows.fan.status = 'Deferred'
    p.technical = plan(p, 'Manual', p.technical.rows)
    const text = brief(projectSchema.parse(p))
    expect(text).toContain('Voting limits [Deferred')
    expect(text).toContain('No ticketing')
    expect(text).not.toContain('Payment succeeded')
  })
  it('models guest and cash-on-delivery decisions while retaining approved choices', () => {
    const p = discover('Online store with a shopping cart')
    const draft = plan(p, 'Manual')
    expect(draft.rows.auth.answer).toBe('')
    const suggested = plan(p, 'Let BR Decide', draft.rows)
    expect(suggested.rows.charged).toBeDefined()
    expect(suggested.rows.stock).toBeDefined()
    suggested.rows.payments = {
      ...suggested.rows.payments,
      answer: 'Cash on delivery',
      status: 'Approved',
    }
    suggested.rows.auth.status = 'Approved'
    const active = relevant(p, suggested.rows).map(([k]) => k)
    expect(active).not.toContain('charged')
    expect(active).not.toContain('recovery')
    expect(plan(p, 'Manual', suggested.rows).rows.payments.answer).toBe('Cash on delivery')
  })
})

import { staticVector } from '../src/editor/svg'
it('allows static vector shapes and rejects executable or external content', () => {
  expect(staticVector('<svg viewBox="0 0 16 16"><path d="M0 0 L3 3"/></svg>')).toBe(true)
  expect(staticVector('<svg><script>void 0</script></svg>')).toBe(false)
  expect(staticVector('<svg><image href="https://example.test"/></svg>')).toBe(false)
  expect(staticVector('<svg onload="void 0"></svg>')).toBe(false)
})
it('preserves field rules and reference guidance, keeping excluded file names out of delivery notes', () => {
  const d = compose(templates[0])
  const asset = {
    id: crypto.randomUUID(),
    name: 'private.png',
    include: false,
    reference: 'Private details',
  }
  d.assets = [asset]
  const form = block('Form')
  form.props.fields[0].rule = 'Min 3 characters'
  d.pages[0].content.push(form, block('Image', { image: 'upload:' + asset.id }))
  const text = studioBrief(layout.parse(d)).join('\n')
  expect(text).not.toContain(asset.name)
  expect(text).not.toContain(asset.reference)
  expect(text).toContain('Min 3 characters')
})
