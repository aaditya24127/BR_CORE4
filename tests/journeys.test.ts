import { expect, it } from 'vitest'
import { discover } from '../src/discovery'
import { decide } from '../src/decisions'
import { clientQuestions, projectSchema, type Project } from '../src/model'
import { compose, rank } from '../src/editor/templates'
import { plan } from '../src/editor/plan'
import { compile } from '../src/handover/document'
import { section } from '../src/handover/contract'

const choose = (p: Project, id: string, answer: string) =>
  decide(
    p,
    p.items.find((i) => i.id === id)!,
    answer,
  )

it('takes a stated clothing product through checkout, scope, design and technical planning', () => {
  let p = discover('Build a mobile shop for our T-shirts with a smooth checkout ASAP.')
  expect(p.items.find((i) => i.id === 'salePurpose')?.quote).toBe('T-shirts')
  expect(projectSchema.parse(p).items.find((i) => i.id === 'salePurpose')?.detail).toBe('T-shirts')
  expect(section(compile(p, 'Tester', 1), 'Project purpose')).toBe('Sell T-shirts online')
  expect(p.items.find((i) => i.id === 'checkout-experience')?.quote).toBe('smooth checkout')
  expect(clientQuestions(p).map((i) => i.id)).toContain('payments')
  expect(p.items.some((i) => i.id === 'goal')).toBe(false)
  p = choose(
    choose(
      choose(choose(p, 'sale-variants', 'Size, Colour'), 'account', 'Guest only'),
      'payments',
      'Cards, UPI',
    ),
    'sale-delivery',
    'National shipping',
  )
  p.design = compose(rank(p)[0], p)
  expect(p.design.template).toBe('E-Commerce / Fashion')
  expect(p.design.pages[0].content[1].props.body).toContain('size, colour')
  expect(p.design.pages[1].content[1].props.media).toEqual(['product:4'])
  expect(p.design.pages[3].content[1].props.fields.find((f) => f.type === 'select')?.options).toBe(
    'Cards, UPI',
  )
  expect(
    p.design.pages[3].content[1].props.fields.find((f) => f.label === 'Shipping address')?.required,
  ).toBe(true)
  expect(p.tasks.map((t) => t.title)).toContain('Product options — Size, Colour')
  p.technical = plan(p, 'Let BR Decide')
  expect(p.technical.rows.recovery).toBeUndefined()
  expect(p.technical.rows.stock.criteria).toContain('variants')
  expect(projectSchema.safeParse(p).success).toBe(true)
  expect(
    discover('Build an online store for new parents').items.find((i) => i.id === 'goal'),
  ).toBeDefined()
})

it('distinguishes requests for a haircut from retail and handles alternative booking methods', () => {
  let p = discover('I need a simple site for a barber where customers can book a haircut.')
  expect(p.items.find((i) => i.title === 'Feature behaviour')?.quote).toBe(
    'customers can book a haircut',
  )
  expect(clientQuestions(p).map((i) => i.id)).toEqual(
    expect.arrayContaining(['booking-path', 'booking-fee', 'vague-simple']),
  )
  p = choose(
    choose(p, 'booking-path', 'Request a time for staff approval'),
    'booking-fee',
    'Pay at the visit',
  )
  p.design = compose(rank(p)[0], p)
  const blocks = p.design.pages[0].content
  expect(blocks.map((b) => b.type)).not.toContain('Products')
  expect(blocks.find((b) => b.type === 'Appointments')?.props.success).toContain('wait for confirmation')
  const rows = plan(p, 'Let BR Decide').rows
  expect(rows.slots.criteria).toContain('pending')
  expect(rows.stock).toBeUndefined()
  expect(rows.payments).toBeUndefined()
  expect(projectSchema.safeParse(p).success).toBe(true)
  p = choose(p, 'booking-path', 'Call to book')
  p.design = compose(rank(p)[0], p)
  expect(p.design.pages[0].content.some((b) => b.type === 'Appointments')).toBe(false)
  expect(plan(p, 'Manual').rows.slots).toBeUndefined()
  expect(
    discover('A salon website without online bookings').items.some((i) => i.id === 'booking-path'),
  ).toBe(false)
})

it('keeps a customer enquiry separate from a shop and does not treat uncertainty as a ban', () => {
  let p = discover(
    'I make cupcakes. I want a modern website. I have no idea how a website works. People should be able to ask me about orders on WhatsApp. I will supply my logo.',
  )
  const qs = clientQuestions(p)
  expect(qs[0].id).toBe('chat-path')
  expect(new Set(qs.map((i) => i.question)).size).toBe(qs.length)
  expect(p.items.filter((i) => i.title === 'Website').map((i) => i.status)).toEqual(['Confirmed'])
  expect(p.items.find((i) => i.id === 'content')?.question).toBe('Who will supply the text and images?')
  p = choose(
    choose(choose(p, 'chat-path', 'WhatsApp only'), 'pages', 'One page'),
    'vague-modern',
    'Clean and minimal',
  )
  p.design = compose(rank(p)[0], p)
  expect(p.design.template).toBe('Restaurants / Bakery')
  expect(p.design.theme.theme).toBe('Minimal')
  expect(p.design.pages).toHaveLength(1)
  expect(p.design.pages[0].content[1].props.action).toBe('WhatsApp')
  p.technical = plan(p, 'Let BR Decide')
  expect(p.technical.rows.integrate.title).toContain('WhatsApp')
  expect(p.technical.rows.payments).toBeUndefined()
  expect(p.technical.rows.slots).toBeUndefined()
  expect(projectSchema.safeParse(p).success).toBe(true)
})

it('keeps an uncertain class timetable and dates open, then builds the selected form without taking payment', () => {
  let p = discover(
    'Our website is old. A responsive site with a few pages for a dance studio, maybe class timings. A trial request form should email reception. No online payments. Launch before the new term.',
  )
  expect(p.items.filter((i) => i.title === 'Website')).toHaveLength(1)
  expect(p.items.filter((i) => i.status === 'Unclear').map((i) => i.quote)).toEqual(
    expect.arrayContaining(['a few pages', 'class timings', 'before the new term']),
  )
  expect(clientQuestions(p).map((i) => i.id)).toContain('trial-fields')
  p = choose(
    choose(p, 'trial-fields', 'Email address, Preferred class'),
    'pages',
    'Home, Timetable, Trial request',
  )
  p.design = compose(rank(p)[0], p)
  expect(p.design.pages.map((a) => a.name)).toEqual(['Homepage', 'Timetable', 'Trial request'])
  expect(p.design.pages[2].content[1].props.fields.map((a) => a.label)).toEqual([
    'Email address',
    'Preferred class',
  ])
  expect(p.design.pages[2].content[1].props.label).toBe('Send request')
  p.technical = plan(p, 'Let BR Decide')
  expect(p.technical.rows.payments).toBeUndefined()
  expect(p.technical.rows.integrate.title).toBe('Trial email delivery')
  expect(projectSchema.safeParse(p).success).toBe(true)
})
