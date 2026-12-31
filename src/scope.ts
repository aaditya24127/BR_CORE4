import type { Item, Project } from './model.ts'

export const scopeKinds = [
  'Deliverables',
  'Features',
  'Constraints',
  'Dates',
  'Responsibilities',
] as const
export const kinds = [...scopeKinds, 'Context'] as const
export type Kind = (typeof kinds)[number]

export function isPage(i: Item) {
  return (
    kindOf(i) === 'Deliverables' &&
    (/^(?:required pages?|.* page)$/i.test(i.title) ||
      /^(?:home|about(?: us)?|services|contact|pricing|portfolio|products|blog|faqs?|.+ page)$/i.test(
        i.detail,
      ))
  )
}

// Existing projects have no kind. Keep their recorded wording and approvals intact.
export function kindOf(i: Item): Kind {
  if (i.kind) return i.kind
  if (
    /^(date|vague-asap|vague-soon|vague-quickly)$/.test(i.id) ||
    /timeline|deadline|launch date/i.test(i.title)
  )
    return 'Dates'
  if (i.id === 'content' || /responsibilit|assigned to/i.test(i.title)) return 'Responsibilities'
  if (
    /^(budget|scope|complete|vague-fast)$/.test(i.id) ||
    /budget|page count|performance|responsive design|constraint/i.test(i.title)
  )
    return 'Constraints'
  if (
    i.id === 'sections' ||
    i.id === 'pages' ||
    i.id === 'page-names' ||
    /^(website|online store|application|sections|home page|about page|contact page|deliverables?)$/i.test(
      i.title,
    )
  )
    return 'Deliverables'
  if (
    (i.id.startsWith('sale-') && i.id !== 'sale-kind') ||
    i.id === 'checkout-experience' ||
    /^(account|payments|fan|tickets|ticket-type|slots|delivery|doctors|contact|features|behaviour|chat-path|chat-details|trial-fields|class-times|booking-path|booking-fee)$/.test(
      i.id,
    ) ||
    /^(feature|login|products|contact form|bookings|ticketing|online payments|gallery|checkout|blog|shopping cart|search|administration|match cards|roster|order tracking|doctor profiles|user progress|certificates)/i.test(
      i.title,
    )
  )
    return 'Features'
  return 'Context'
}

export function responsibilityOf(i: Item) {
  if (i.owner) return i.owner
  const s = i.answer || i.detail
  if (
    /^(?:the )?(?:developer|dev team|you\b|your team|agency)/i.test(s) ||
    /developer respons/i.test(i.title)
  )
    return 'Developer'
  if (/^(?:the )?(?:we\b|i\b|client|our team)/i.test(s) || /client respons/i.test(i.title))
    return 'Client'
  return 'Other'
}

export function agreed(i: Item) {
  return i.status === 'Confirmed' && (i.approval === 'Approved' || i.approval === 'Evidence')
}

export type Task = Project['tasks'][number]
export function taskTitles(i: Item): string[] {
  const kind = kindOf(i)
  if (!agreed(i) || kind === 'Context') return []
  const value = (i.answer || i.detail).trim()
  if (
    !value ||
    /^(?:to be confirmed|tbd|none|no\b(?! more than| later than)|not required|not needed|skip\b|exclude\b|without\b|n\/a)|\b(?:nahi|nhi|nahin)\b/i.test(
      value,
    )
  )
    return []
  if (
    kind === 'Constraints' &&
    /\b(?:without|not (?!more than|later than)|avoid|no (?!more than|later than)|exclude|don't)\b/i.test(
      value,
    )
  )
    return []
  if (kind === 'Dates')
    return [/^event date$/i.test(i.title) ? '' : i.title + ' — ' + value].filter(Boolean)
  if (kind === 'Responsibilities' && i.id === 'content') return ['Content responsibility — ' + value]
  if (kind === 'Constraints' || i.id.startsWith('follow-')) return [i.title + ' — ' + value]
  if (/^(?:sale-.+|checkout-experience|account|payments)$/.test(i.id)) return [i.title + ' — ' + value]
  if ((i.id === 'sections' || i.id === 'features' || i.id === 'behaviour') && i.multi)
    return value
      .split(/,\s*/)
      .map((s) => s.trim())
      .filter(Boolean)
  return [value]
}

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
export function addAgreed(tasks: Task[], items: Item[]) {
  const result = [...tasks]
  const titles = new Set(tasks.map((t) => key(t.title)))
  const linked = new Set(tasks.map((t) => t.link))
  for (const i of items) {
    if (linked.has(i.id) && i.id !== 'sections') continue
    for (const title of taskTitles(i)) {
      if (result.length >= 200) break
      if (titles.has(key(title)) || title.length > 2000) continue
      result.push({ id: crypto.randomUUID(), link: i.id, title, done: false })
      titles.add(key(title))
    }
  }
  return result
}

// Only re-evaluate the changed decision. Deleted tasks stay deleted when other answers change.
export function updateTasks(p: Project, items: Item[], updated: Item) {
  const keep = new Set(items.filter(agreed).map((i) => i.id))
  const before = p.items.find((i) => i.id === updated.id)
  const old = before ? taskTitles(before) : []
  const next = taskTitles(updated)
  const tasks = p.tasks.flatMap((t) => {
    if (t.link && !keep.has(t.link)) return []
    if (t.link !== updated.id || next.includes(t.title)) return [t]
    if (!next.length) return []
    if (old.length === 1 && next.length === 1) {
      return [old[0] === t.title ? { ...t, title: next[0], done: false } : t]
    }
    return old.includes(t.title) ? [] : [t]
  })
  return addAgreed(tasks, [updated])
}

export function agreedTasks(p: Project) {
  const ids = new Set(p.items.filter(agreed).map((i) => i.id))
  return p.tasks.filter((t) => !t.link || ids.has(t.link))
}

export function checklist(p: Project) {
  return agreedTasks(p)
    .map((t) => (t.done ? '[x] ' : '[ ] ') + t.title)
    .join('\n')
}

// Only refresh a machine-generated checklist when the author left that block intact.
export function liveChecklist(p: Project, text: string) {
  const block = /\nChecklist\n(?:To be confirmed|\[[ x]\] [^\n]+(?:\n\[[ x]\] [^\n]+)*)/
  const previous = p.base?.match(block)?.[0]
  if (!previous || text.match(block)?.[0] !== previous) return text
  return text.replace(block, () => '\nChecklist\n' + (checklist(p) || 'To be confirmed'))
}
