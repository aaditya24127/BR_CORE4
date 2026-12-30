import { item, uid, type Item, type Project } from './model'
import { storeQuestions } from './store-discovery'
export function decide(p: Project, q: Item, answer: string, brSuggested = false): Project {
  const updated = {
    ...q,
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
  const tasks = p.tasks
    .filter((t) => !t.link || items.some((i) => i.id === t.link))
    .map((t) => (t.link === q.id ? { ...t, title: answer } : t))
  if ((q.id === 'sections' || ticket) && !tasks.some((t) => t.link === q.id) && !/^no\b/i.test(answer))
    tasks.push({ id: uid(), title: answer, link: q.id, done: false })
  return {
    ...p,
    items,
    tasks: tasks.filter((t) => !(ticket && t.link === q.id && /^no\b/i.test(answer))),
  }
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
