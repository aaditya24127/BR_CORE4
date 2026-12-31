import type { Project, Item } from './model'
import { chosen, bakery, serviceBooking, classSite, offsiteBooking } from './intake.ts'
import { intent, interpret } from './language.ts'
import { agreed } from './scope.ts'
import { relevant } from './editor/plan.ts'

export function designCurrent(p: Project) {
  return (
    !!p.design &&
    !p.skipDesign &&
    !!p.approvedDesign &&
    (p.design === p.approvedDesign || JSON.stringify(p.design) === JSON.stringify(p.approvedDesign))
  )
}

// Use a derived view so undo, reopening a design or withdrawing approval restores the question.
export function stageItems(p: Project): Item[] {
  if (!p.design && !p.technical) return p.items
  const d = designCurrent(p) && p.designQA?.confirmed ? p.design : undefined
  const auth = p.technical?.rows.auth
  const values: Record<string, string> = {}
  if (d) {
    const sections = [...new Set(d.pages[0].content.map((b) => b.type))].join(', ')
    values.pages = d.pages.map((a) => a.name).join(', ')
    values.sections = sections
    for (const q of p.items) if (q.title === 'Design style') values[q.id] = d.theme.theme
  }
  if (!p.skipTechnical && auth?.status === 'Approved' && /^Guest access\b/.test(auth.answer))
    values.account = auth.answer
  return p.items.map((i) => {
    const s = values[i.id]
    if (
      !s ||
      i.approval !== 'Open' ||
      i.skipped ||
      i.source === 'Client' ||
      i.status === 'Confirmed' ||
      (i.id === 'pages' && (i.status === 'Unclear' || p.items.some((q) => q.title === 'Page count')))
    )
      return i
    const detail =
      s.slice(0, 1800) + ' (from approved ' + (i.id === 'account' ? 'technical choice' : 'design') + ')'
    return {
      ...i,
      status: 'Confirmed',
      source: 'Client',
      detail,
      answer: detail,
      approval: 'Approved',
      suggestion: '',
    }
  })
}

export type Conflict = { message: string; id: string; stage: 'discovery' | 'technical' | 'design' }
export function conflicts(p: Project) {
  const issues: Conflict[] = []
  const add = (message: string, id: string, stage: Conflict['stage'] = 'discovery') =>
    issues.push({ message, id, stage })
  const val = (id: string) => chosen(p, id)
  const tech = (key: string) =>
    !p.skipTechnical && p.technical?.rows[key]?.status === 'Approved' ? p.technical.rows[key].answer : ''
  const request = interpret(p.request)
  const noPay =
    /\b(?:no|without|avoid|do not (?:need|want|accept)) (?:online )?payments?\b/i.test(request) ||
    /^(Pay at the visit|No charge)$/.test(val('booking-fee'))
  const noLogin =
    /\b(?:no|without) (?:a )?(?:login|sign[- ]?up|accounts?)|guest only/i.test(request) ||
    /No sign-up/i.test(val('vague-simple'))
  if (noPay && /cards?|upi|online|paypal|stripe/i.test(val('payments') + ' ' + val('booking-fee')))
    add(
      'Online payment was excluded, but a payment option needs it.',
      val('payments') ? 'payments' : 'booking-fee',
    )
  if (noPay && tech('payments') && tech('payments') !== 'Cash on delivery')
    add('The payment plan still charges online. Review the payment choice.', 'payments', 'technical')
  if (noLogin && /account required|optional account/i.test(val('account')))
    add('Accounts are excluded but checkout offers an account.', 'account')
  if ((noLogin || val('account') === 'Guest only') && tech('auth') && !/^Guest/i.test(tech('auth')))
    add('Guest access conflicts with the approved sign-in method.', 'auth', 'technical')
  if (val('account') === 'Account required' && /^Guest/i.test(tech('auth')))
    add('Customer accounts are required but the technical plan allows guests.', 'auth', 'technical')
  if (/no variants/i.test(val('sale-variants')) && val('sale-variants').includes(','))
    add('Choose either product options or no variants, not both.', 'sale-variants')
  if (/fixed menu/i.test(val('follow-custom')) && val('follow-custom').includes(','))
    add('The menu is fixed but also includes custom options. Which should apply?', 'follow-custom')
  if (/no delivery|pickup only/i.test(request) && /shipping|delivery/i.test(val('sale-delivery')))
    add('Shipping was selected for a pickup-only order.', 'sale-delivery')
  if (val('booking-path').includes('staff approval') && /confirm the first|instant/i.test(tech('slots')))
    add('Staff approval is required but the slot rule confirms automatically.', 'slots', 'technical')
  if (designCurrent(p) && p.design) {
    const blocks = p.design.pages.flatMap((a) => a.content.map((b) => b.type))
    if (noPay && blocks.includes('Checkout'))
      add('Checkout is visible although online payment is excluded.', 'payments', 'design')
    if (noLogin && blocks.includes('Login'))
      add('The approved design includes login despite the no sign-up decision.', 'auth', 'design')
    if (offsiteBooking(p) && blocks.includes('Appointments'))
      add(
        'The design still takes appointments on site after booking moved elsewhere.',
        'booking-path',
        'design',
      )
    const size = /^(one|single|\d+)(?:[- ]pages?)?$/i.exec(val('pages'))
    if (size && (Number(size[1]) || 1) !== p.design.pages.length)
      add('The approved page count differs from the selected layout.', 'pages', 'design')
  }
  for (const q of p.items.filter((q) => q.status === 'Unclear' && q.detail.includes('may conflict'))) {
    if (!issues.some((a) => a.message.includes(q.title + ' has conflicting')))
      add(q.title + ' has conflicting statements in the request.', q.id)
  }
  return issues
}

export function checkPlan(p: Project) {
  const open = stageItems(p).filter((i) => !agreed(i) && i.approval !== 'Rejected')
  const essential = open.filter((i) => i.priority === 'Critical')
  const rows = p.skipTechnical ? undefined : p.technical?.rows
  const technical = rows
    ? relevant(p, rows).flatMap(([id]) =>
        rows[id] && !['Approved', 'Rejected'].includes(rows[id].status) ? [rows[id]] : [],
      )
    : []
  const changes = [
    ...(p.design && !p.skipDesign && (!designCurrent(p) || !p.designQA?.confirmed)
      ? ['Review the latest design and confirm its details.']
      : []),
    ...(!p.design && !p.skipDesign ? ['Design has not been selected.'] : []),
    ...(!p.technical && !p.skipTechnical ? ['Technical decisions have not been reviewed.'] : []),
    ...(technical.length ? [technical.length + ' technical decisions still need review.'] : []),
  ]
  return { open, essential, technical, changes, conflicts: conflicts(p) }
}

export function guidanceFor(p: Project) {
  const text = intent(p)
  const allowed = (s: string) =>
    !p.items.some(
      (i) =>
        i.id === 'idea-' + s ||
        ((agreed(i) || i.approval === 'Rejected') && [i.detail, i.answer, i.suggestion].includes(s)),
    )
  let journey = 'Open the main page, find the key information and complete the main action.'
  let exception = 'If something fails, explain what happened and give the visitor a way to try again.'
  let ideas = ['Frequently asked questions', 'Contact information']
  if (serviceBooking(text) || chosen(p, 'follow-reserve')) {
    const path = chosen(p, 'booking-path') || chosen(p, 'follow-reserve')
    const outside = offsiteBooking(p)
    journey = outside
      ? 'Choose a service and follow the selected booking link or call the team.'
      : /instant/i.test(path)
        ? 'Choose a service, pick a free time and receive confirmation.'
        : 'Choose a service, request a time and wait for staff confirmation.'
    exception = outside
      ? 'If the link or phone is unavailable, offer a second way to reach the business.'
      : /staff approval/i.test(path)
        ? 'If staff do not reply to a pending appointment in time, tell the customer what to do next.'
        : 'If two people request the same time, offer another slot and avoid confirming both.'
    ideas = outside
      ? ['Opening hours', 'Directions']
      : ['Service price list', 'Directions', 'Cancellation instructions']
  } else if (bakery(text)) {
    journey = 'Browse the range, describe an order and agree on collection or delivery.'
    exception = 'If the requested date is full, offer another date before promising an order.'
    ideas = ['Allergen information', 'Cake size guide', 'Seasonal gallery']
  } else if (classSite(text)) {
    journey = 'Find the right class, check the time and request a trial.'
    exception = 'If the class fills up, explain what the family can do next.'
    ideas = ['Instructor profiles', 'What to bring', 'Age group filters']
  } else if (p.category === 'E-Commerce') {
    journey = 'Choose an item, verify availability and complete the chosen order process.'
    exception = 'If the last item sells, keep the other items and explain what changed.'
    ideas = [
      'Order tracking',
      'Care instructions',
      ...(/shirts?|clothing|shoes/i.test(text) ? ['Size guide'] : []),
    ]
  } else if (p.category === 'Events') {
    journey = 'Find the event, check the schedule and choose how to attend.'
    exception = 'If a session changes, make the latest schedule easy to find.'
    ideas = ['Venue directions', 'Event reminders']
  }
  return {
    journey,
    exception,
    ideas: ideas.filter((s) => allowed(s) && !text.toLowerCase().includes(s.toLowerCase())),
  }
}
