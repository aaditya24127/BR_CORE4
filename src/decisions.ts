import { updateTasks } from './scope'
import { item, type Item, type Project } from './model'
import { storeQuestions } from './store-discovery'
import { pageQuestion, missingContent } from './discovery'
import { adapt } from './adaptive'
import { unknownAnswer } from './language'
export function decide(p: Project, q: Item, answer: string, brSuggested = false): Project {
  if (!answer.trim() || unknownAnswer(answer)) return skip(p, q.id)
  if (q.id.startsWith('idea-') && answer === 'No, leave this out')
    return {
      ...p,
      items: p.items.map((i) =>
        i.id === q.id ? { ...i, approval: 'Rejected' as const, answer: '', skipped: false } : i,
      ),
      tasks: p.tasks.filter((t) => t.link !== q.id),
    }
  const countOnly =
    q.id === 'pages' &&
    /^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|single|multi)(?:[- ]pages?)?$/i.test(
      answer.trim(),
    )
  const updated = {
    ...q,
    ...(countOnly
      ? { title: 'Page count', kind: 'Constraints' as const }
      : q.id === 'pages' && q.title === 'Page count'
        ? { title: 'Required pages', kind: 'Deliverables' as const }
        : {}),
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
  // A count by itself doesn't settle the page names. Keep the answer and ask
  // only for what remains. An edit can also complete the original decision.
  if (q.id === 'pages') {
    const followup = items.find((i) => i.id === 'page-names')
    if (!followup?.answer) {
      drop('page-names')
      const prompt = countOnly && pageQuestion(items)
      if (prompt) add('page-names', 'Required pages', prompt, [])
    }
  }
  if (q.id === 'content' || q.id.startsWith('content-more-')) {
    const remaining = missingContent(items)
    const previous = missingContent(p.items)
    if (remaining !== previous) {
      items = items.filter((i) => !i.id.startsWith('content-more-') || i.answer)
      if (remaining) {
        const id = 'content-more-' + remaining.replace(/\W+/g, '-')
        add(id, 'Remaining content responsibility', 'Who will supply the ' + remaining + '?', [])
      }
    }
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
  const recentAnswers = [...(p.recentAnswers || []).filter((id) => id !== q.id), q.id].slice(-5)
  const next = adapt({ ...p, items, recentAnswers, tasks: updateTasks(p, items, updated) })
  // A previous staff notification rule may name a channel that has just changed.
  const notify = next.technical?.rows.notify
  if (notify?.status === 'Approved' && q.id === 'follow-reply' && answer !== q.answer) {
    const technical = next.technical!
    next.technical = {
      ...technical,
      rows: { ...technical.rows, notify: { ...notify, status: 'Revisit' } },
    }
  }
  return next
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
