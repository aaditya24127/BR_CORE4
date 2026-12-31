import { expect, it } from 'vitest'
import { discover } from '../src/discovery'
import { decide, skip } from '../src/decisions'
import {
  confirmedBrief,
  clientQuestions,
  projectSchema,
  questions,
  item,
  type Project,
} from '../src/model'
import { plan } from '../src/editor/plan'
import { rank, compose } from '../src/editor/templates'
import { guidance } from '../src/language'
import { checkPlan, conflicts, guidanceFor, stageItems } from '../src/planning'
import { analystInput, usableQuestion } from '../src/analyst'
import { assistInput, checkAdvice } from '../src/assist'
import { compile } from '../src/handover/document'
import { section } from '../src/handover/contract'
const salon = 'I need a simple website for my salon where people can book a haircut.'
const store = 'Build a modern mobile-friendly online store for my T-shirts with a smooth checkout ASAP.'
const answer = (p: Project, id: string, value: string) => {
  const q = p.items.find((i) => i.id === id)
  if (!q) throw Error('No question ' + id)
  return decide(p, q, value)
}
const ids = (p: Project) => questions(p).map((q) => q.id)
const staff = () => answer(discover(salon), 'booking-path', 'Request a time for staff approval')
it('preserves mixed-language and misspelled evidence and excludes online payment', () => {
  const request = 'Mujhe salon ki webiste chahiye, haircut booking, online payment nahi, jaldi.'
  const p = discover(request)
  expect(p.request).toBe(request)
  expect(ids(p)).toContain('booking-path')
  expect(ids(p)).toContain('vague-jaldi')
  expect(ids(p)).not.toContain('booking-fee')
  expect(p.items.every((i) => !i.quote || request.includes(i.quote))).toBe(true)
  expect(plan(p, p.mode).rows.payments).toBeUndefined()
  expect(guidance(p)).toBe('Simple')
  expect(guidance(discover(store))).toBe('Detailed')
  expect(guidance({ ...p, guidance: 'Detailed' })).toBe('Detailed')
})
it('uses explicit booking instructions and avoids asking for known duration or excluded reminders', () => {
  const direct = discover('A salon website where customers call to book. No online payments.')
  expect(ids(direct)).not.toContain('booking-path')
  expect(ids(direct)).toContain('follow-call')
  expect(ids(direct)).not.toContain('follow-hours')
  const instant = discover(
    'Salon booking website with instant booking for 30-minute haircuts. No reminders.',
  )
  expect(ids(instant)).toContain('follow-availability')
  expect(ids(instant)).not.toContain('follow-duration')
  expect(ids(instant)).not.toContain('follow-reminders')
  expect(ids(discover('I want a salon booking website. Maybe instant booking?'))).toContain(
    'booking-path',
  )
})
it('removes stale branch decisions and tasks, keeps unrelated decisions and rechecks technical choices', () => {
  let p = staff()
  expect(ids(p)).toContain('follow-reply')
  p = answer(p, 'follow-staff', 'Customer chooses a staff member')
  p = answer(p, 'follow-roster', 'The manager')
  p = answer(p, 'follow-reply', 'Email')
  p = answer(p, 'follow-cancel', 'Reschedule online')
  p = answer(p, 'follow-cutoff', 'At least four hours before the visit')
  p = answer(p, 'follow-duration', '30 minutes')
  p = answer(p, 'content', 'I will send photographs')
  expect(p.tasks.some((t) => t.link === 'follow-cutoff')).toBe(true)
  p.technical = plan(p, 'Let BR Decide')
  p.technical.rows.notify.status = 'Approved'
  p = answer(p, 'follow-reply', 'Phone call')
  expect(p.technical?.rows.notify.status).toBe('Revisit')
  const layout = compose(rank(p)[0], p)
  const fields = layout.pages[0].content.find((b) => b.type === 'Appointments')!.props.fields
  expect(fields.map((f) => f.type)).toContain('tel')
  expect(fields.some((f) => f.label === 'Preferred staff member')).toBe(true)
  expect(projectSchema.safeParse({ ...p, design: layout }).success).toBe(true)
  p = answer(p, 'follow-staff', 'Only me')
  expect(p.items.some((i) => i.id === 'follow-roster')).toBe(false)
  p = answer(p, 'booking-path', 'Call to book')
  expect(ids(p)).toContain('follow-call')
  expect(p.tasks.some((t) => t.link.startsWith('follow-'))).toBe(false)
  expect(confirmedBrief(p)).not.toContain('30 minutes')
  expect(confirmedBrief(p)).toContain('I will send photographs')
  expect(p.technical?.rows.slots).toBeUndefined()
})
it('uses answers given after the original request to branch into bookings and enquiries', () => {
  const p = answer(discover('Build a website'), 'goal', 'Make a booking')
  expect(ids(p)).toContain('follow-reserve')
  expect(ids(answer(p, 'follow-reserve', 'Use another booking service'))).toContain('follow-provider')
  const leads = answer(discover('Build a website'), 'goal', 'Generate leads')
  expect(ids(leads)).toContain('follow-fields')
  expect(ids(answer(leads, 'follow-fields', 'Name, Email address'))).toContain('follow-destination')
})
it('links bakery fulfilment and decoration decisions to the answers', () => {
  let p = discover('I make cakes at home. Build a website so people can order on WhatsApp.')
  p = answer(p, 'follow-custom', 'Decoration or message')
  expect(ids(p)).toContain('follow-decoration')
  p = answer(p, 'follow-fulfil', 'Both pickup and delivery')
  p = answer(p, 'follow-shipping', 'By location')
  expect(ids(p)).toContain('follow-areas')
  p = answer(p, 'follow-fulfil', 'Pickup only')
  expect(ids(p)).not.toContain('follow-areas')
  expect(p.items.some((i) => i.id === 'follow-shipping')).toBe(false)
})
it('asks about a waiting list only when the studio selects it', () => {
  const p = discover('We run a dance studio. A trial request form should email reception.')
  const full = answer(p, 'follow-capacity', 'Join a waiting list')
  expect(ids(full)).toContain('follow-wait')
  expect(ids(answer(full, 'follow-capacity', 'Suggest another class'))).not.toContain('follow-wait')
})
it('branches by chosen clothing options, avoids stale questions and caps the shortlist', () => {
  let p = answer(discover(store), 'sale-variants', 'Size, Colour')
  p = answer(p, 'sale-delivery', 'National shipping')
  p = answer(p, 'follow-returns', 'Request a return online')
  expect(ids(p)).toEqual(
    expect.arrayContaining(['follow-sizes', 'follow-colours', 'follow-shipping', 'follow-return-date']),
  )
  expect(clientQuestions(p)).toHaveLength(7)
  p = answer(p, 'sale-variants', 'Size')
  expect(ids(p)).not.toContain('follow-colours')
  expect(ids(p)).toContain('follow-sizes')
})
it('uses current confirmed designs only, without mutating original answers or skipped choices', () => {
  const p = staff()
  p.design = compose(rank(p)[0], p)
  p.approvedDesign = structuredClone(p.design)
  expect(ids(p)).toContain('style')
  p.designQA = { confirmed: true, answers: {} }
  expect(ids(p)).not.toContain('style')
  expect(section(compile(p, 'Test', 1), 'Confirmed requirements')).toContain('from approved design')
  expect(p.items.find((i) => i.id === 'style')!.status).toBe('Missing')
  expect(ids(skip(p, 'style'))).toContain('style')
  p.design.pages[0].name = 'A revision'
  expect(ids(p)).toContain('style')
  expect(checkPlan(p).changes.join(' ')).toContain('latest design')
})
it('keeps tentative and rejected choices out of scope and does not resuggest rejected ideas', () => {
  let p = answer(staff(), 'follow-hours', 'pata nahi')
  expect(checkPlan(p).essential.find((q) => q.id === 'follow-hours')?.skipped).toBe(true)
  const idea = guidanceFor(p).ideas[0]
  const q = item(idea, { id: 'idea-' + idea, suggestion: idea, question: 'Include this?' })
  p = decide({ ...p, items: [...p.items, q] }, q, 'No, leave this out')
  expect(guidanceFor(p).ideas).not.toContain(idea)
  expect(confirmedBrief(p)).not.toContain(idea)
  expect(confirmedBrief(p)).not.toContain('pata nahi')
})
it('catches contradictory guest access and leaves it open for resolution', () => {
  const p = answer(staff(), 'vague-simple', 'No sign-up')
  p.technical = plan(p, 'Let BR Decide')
  Object.assign(p.technical.rows.auth, { status: 'Approved', answer: 'Email and password' })
  expect(conflicts(p).map((i) => i.id)).toContain('auth')
  expect(conflicts({ ...p, skipTechnical: true })).toEqual([])
  p.technical.rows.auth.answer = 'Guest access'
  expect(conflicts(p)).toEqual([])
  const shop = discover(store)
  shop.technical = plan(shop, 'Let BR Decide')
  Object.assign(shop.technical.rows.auth, { status: 'Approved', answer: 'Guest access' })
  expect(stageItems(shop).find((i) => i.id === 'account')?.status).toBe('Confirmed')
})
it('passes bounded, parseable model context in answer order and filters repeats and excluded features', () => {
  let p = answer(staff(), 'booking-fee', 'Pay at the visit')
  p = answer(p, 'follow-hours', 'Saturday, 10 am to 6 pm')
  p = answer(p, 'vague-simple', 'No sign-up')
  const input = assistInput.parse(analystInput(p, true))
  expect(JSON.parse(input.answers).latest.at(-1)[1]).toBe('No sign-up')
  expect(input.focus).toContain('pending appointment')
  const accepts = (question: string) =>
    usableQuestion(p, { topic: 'Extra', question, suggestion: 'Ask the team' })
  expect(accepts('How should a customer book a time?')).toBe(false)
  expect(accepts('What service should I use for the booking process?')).toBe(false)
  expect(accepts('How will online payment work?')).toBe(false)
  expect(accepts('Which password policy should we use?')).toBe(false)
  expect(accepts('What if staff have not replied by the requested time?')).toBe(true)
  const a = checkAdvice(
    {
      topic: 'Appointment confirmation',
      quote: '',
      question:
        'What should I do if the staff does not reply to a pending appointment within the working hours?',
      suggestion: 'Ask the team',
    },
    input,
  )
  expect(a.topic).toBe('Delayed booking response')
  expect(usableQuestion(p, a)).toBe(true)
  const extra = item(a.topic, { question: a.question, id: 'model-extra', kind: 'Features' })
  const withRule = decide({ ...p, items: [...p.items, extra] }, extra, 'Call reception at closing time')
  const changed = answer(withRule, 'booking-path', 'Book an available time instantly')
  expect(usableQuestion(changed, a)).toBe(false)
  expect(confirmedBrief(changed)).not.toContain('Call reception at closing time')
  expect(changed.tasks.some((t) => t.link === extra.id)).toBe(false)
  expect(
    usableQuestion(
      { ...p, items: [...p.items, item(a.topic, { question: a.question })] },
      { ...a, question: 'What if the customer gets no reply from staff?' },
    ),
  ).toBe(false)
})
