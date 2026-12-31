import { it, expect } from 'vitest'
import { discover, detect } from '../src/discovery'
import { decide } from '../src/decisions'
import { projectSchema, brief, questions, type Project } from '../src/model'
import { rank, compose, templates } from '../src/editor/templates'
import { themes } from '../src/editor/library'
import { applyTheme } from '../src/editor/themes'
import { editPlan } from '../src/editor/edits'
import { layout } from '../src/editor/schema'
import { plan } from '../src/editor/plan'
import { reorderItems } from '../src/editor/elements'
import { designQuestions } from '../src/design-intent'
import { compile, defaultReview } from '../src/handover/document'
import { section } from '../src/handover/contract'

const make = () => discover('Create a website for me for selling apple', 'BR Assisted', 'Website')
const choose = (p: Project, id: string, answer: string) =>
  decide(
    p,
    p.items.find((i) => i.id === id)!,
    answer,
  )

it('asks for the intended product before assuming a sector, and replaces old branch answers', () => {
  let p = make()
  expect(p.category).toBe('E-Commerce')
  expect(questions(p)[0].id).toBe('sale-kind')
  expect(questions(p)[0].options).toHaveLength(4)
  expect(questions(p).map((q) => q.id)).not.toContain('sale-units')
  p = choose(p, 'sale-kind', 'Fresh apples')
  p = choose(p, 'sale-units', 'By weight')
  p = choose(p, 'sale-delivery', 'Farm pickup')
  expect(rank(p)[0].name).toBe('Grocery')
  expect(brief(p)).toContain('By weight')
  p = choose(p, 'sale-kind', 'Apple devices')
  expect(rank(p)[0].name).toBe('Electronics')
  expect(questions(p)[0].id).toBe('sale-models')
  expect(brief(p)).not.toMatch(/By weight|Farm pickup/)
  expect(questions(p).some((q) => q.id === 'sale-condition')).toBeTruthy()
  expect(projectSchema.safeParse(p).success).toBeTruthy()
})
it('follows the intended ordering channel through questions, designs and technical planning', () => {
  let p = choose(make(), 'sale-kind', 'Fresh apples')
  p = choose(p, 'sale-order', 'WhatsApp only')
  expect(p.items.some((q) => q.id === 'sale-message')).toBeTruthy()
  expect(p.items.some((q) => q.id === 'payments')).toBeFalsy()
  p.design = compose(rank(p)[0], p)
  expect(p.design.pages[0].content[1].props.label).toContain('WhatsApp')
  expect(p.design.pages.flatMap((a) => a.content.map((b) => b.type))).not.toContain('Checkout')
  expect(plan(p, 'Manual').rows.payments).toBeUndefined()
  p = choose(p, 'sale-order', 'Website checkout')
  p.design = compose(rank(p)[0], p)
  expect(p.design.pages.map((a) => a.name)).toContain('Checkout')
  expect(plan(p, 'Manual').rows.payments).toBeDefined()
  expect(p.items.some((q) => q.id === 'sale-message')).toBeFalsy()
})
it('avoids redundant or inappropriate sales questions', () => {
  expect(detect('Create a site to sell tickets')).toBe('Events')
  expect(detect('I do not sell apples on this website')).toBe('Website')
  const p = discover('Build a site to sell fresh apples by weight, pickup only, UPI only, no login')
  expect(questions(p).map((q) => q.id)).not.toEqual(expect.arrayContaining(['sale-kind']))
  expect(
    questions(p)
      .map((q) => q.id)
      .filter((x) => ['sale-units', 'sale-delivery', 'payments', 'account'].includes(x)),
  ).toEqual([])
  expect(
    questions(discover('Build a website to sell digital downloads')).map((q) => q.id),
  ).not.toContain('sale-delivery')
})
it('applies all theme layouts across pages and preserves editable data and text commands', () => {
  const d = compose(templates[0])
  const hero = d.pages[0].content[1]
  hero.props.positions = { title: { x: 6, y: -5 } }
  for (const t of themes) {
    const out = layout.parse(applyTheme(d, t))
    expect(out.pages[0].content[1].props).toMatchObject({
      title: hero.props.title,
      image: hero.props.image,
      positions: hero.props.positions,
    })
    expect(out.pages[0].content[0].props.layout).toBe(out.pages[1].content[0].props.layout)
  }
  const out = editPlan('Use Minimal theme', hero, d).design
  expect(out.pages[0].content[1].props.layout).toBe('Image left')
  expect(out.pages[1].content[0].props.layout).toBe('Centred logo')
  expect(hero.props.layout).toBe('Split screen')
  expect(
    reorderItems({ ...hero.props, positions: { 'media-0': { x: 2, y: 1 } } }, [1, 0], 'Products')
      .positions,
  ).toEqual({ 'media-1': { x: 2, y: 1 } })
})
it('keeps pending design intent separate from confirmed decisions, and carries edits into exports', () => {
  const p = make()
  p.design = compose(templates[0])
  p.designQA = { confirmed: false, answers: { models: 'Static images' } }
  expect(brief(p)).toContain('Static images (pending review)')
  const qs = designQuestions(p.design)
  expect(qs.some((q) => q.key === 'feedback')).toBeTruthy()
  p.designQA = { confirmed: true, answers: Object.fromEntries(qs.map((q) => [q.key, q.options[0]])) }
  p.review = { ...defaultReview, overrides: { 'Project purpose': 'Custom scope for launch.' } }
  p.design.pages[0].content[1].props.positions = { title: { x: 10, y: -2 } }
  const snapshot = compile(projectSchema.parse(p), 'Tester', 1)
  expect(section(snapshot, 'Project purpose')).toBe('Custom scope for launch.')
  expect(section(snapshot, 'Development prompt')).toContain('Custom scope for launch.')
  expect(section(snapshot, 'Development prompt')).toContain('Match the design exactly')
  expect(section(snapshot, 'Component settings')).toContain('title offset 10%')
})
