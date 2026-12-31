import { updateTasks } from './scope'
import { item, type Item, type Project } from './model'
import { storeQuestions } from './store-discovery'
export function decide(p: Project, q: Item, answer: string, brSuggested = false): Project {
  const updated = {
    ...q,
    ...(q.answer !== answer && q.owner && q.detail !== answer ? { owner: undefined } : {}),
    status: 'Confirmed' as const,
    source: 'Client' as const,
    approval: 'Approved' as const,
    answer,
    brSuggested: brSuggested || undefined,
    detail: answer,
    skipped: false,
  }
  let items = p.items.map((i) => (i.id === q.id ? updated : i))
  const add = (id: string, title: string, question: string, options: string[]) => {
    if (!items.some((i) => i.id === id))
      items.push(item(title, { id, question, options, priority: 'Critical' }))
  }
  const drop = (id: string) => {
    items = items.filter((i) => i.id !== id)
  }
  const ticket = q.id === 'tickets' || q.title === 'Ticketing'
  if (ticket) {
    if (/sell|paid|^yes/i.test(answer))
      add('ticket-type', 'Ticket options', 'Which ticket categories should be offered?', [
        'General admission',
        'VIP',
        'Reserved seating',
        'Multiple tiers',
      ])
    else drop('ticket-type')
  }
  if (q.id === 'goal' || q.id === 'sections') {
    if (items.some((i) => /^(sections|goal)$/.test(i.id) && /predictions/i.test(i.answer)))
      add('fan', 'Fan predictions', 'How should voting work?', [
        'One vote per account',
        'Anonymous votes',
        'Allow vote changes',
        'Delegate to developer',
      ])
    else drop('fan')
  }
  if (q.id === 'goal' && p.category === 'Healthcare') {
    if (/appointments/i.test(answer))
      add('slots', 'Scheduling', 'How will appointments be confirmed?', [
        'Instantly',
        'By staff',
        'By phone',
        'External platform',
      ])
    else drop('slots')
  }
  if (q.id === 'goal' && p.category === 'E-Commerce') {
    if (/physical/i.test(answer))
      add('delivery', 'Delivery', 'Where should physical products ship?', [
        'Local only',
        'Nationwide',
        'International',
        'Pickup only',
      ])
    else drop('delivery')
  }
  if (p.category === 'E-Commerce') items = storeQuestions(items, p.request)
  return { ...p, items, tasks: updateTasks(p, items, updated) }
}
export function skip(p: Project, id?: string): Project {
  return {
    ...p,
    items: p.items.map((i) => {
      if (i.status === 'Confirmed' || (id && i.id !== id)) return i
      return { ...i, skipped: true }
    }),
  }
}
