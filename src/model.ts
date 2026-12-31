import { stages, outcome } from './decision-log.ts'
import { designAnswers } from './design-intent.ts'
import { layout, tech, studioBrief } from './editor/schema.ts'
import { kinds, kindOf, scopeKinds, checklist, agreed, liveChecklist } from './scope.ts'
export { checklist } from './scope.ts'
import { z } from 'zod'
import { stageItems, conflicts, guidanceFor } from './planning.ts'
export const modes = ['Manual', 'BR Assisted', 'Let BR Decide'] as const
export const exampleRequest =
  'Hi team,\n\nWe want to build a modern online store with online payments ASAP. We need a homepage, product listings, a shopping cart and a contact form. It should be mobile-friendly and fast.\n\nWe will provide product images. Our budget is $10,000.'
export const groups = ['Confirmed', 'Unclear', 'Missing'] as const
export const priorities = ['Critical', 'Important', 'Optional'] as const
const label = z.string().trim().min(1).max(500)
export const itemSchema = z.object({
  id: label,
  title: label,
  kind: z.enum(kinds).optional(),
  owner: z.enum(['Client', 'Developer', 'Other']).optional(),
  status: z.enum(groups),
  detail: z.string().max(2000),
  quote: z.string().max(2000),
  source: z.enum(['Request', 'Client', 'BR', 'Follow-up']),
  approval: z.enum(['Open', 'Approved', 'Rejected', 'Evidence']),
  question: z.string().max(500),
  priority: z.enum(priorities),
  options: z.array(label).max(30),
  multi: z.boolean(),
  suggestion: z.string().max(1000),
  skipped: z.boolean(),
  brSuggested: z.boolean().optional(),
  answer: z.string().max(2000),
})
export type Item = z.infer<typeof itemSchema>
export type Mode = (typeof modes)[number]
export const projectSchema = z
  .object({
    id: z.uuid(),
    name: z.string().trim().min(1).max(100),
    request: z.string().min(1).max(8000),
    category: label,
    mode: z.enum(modes),
    guidance: z.enum(['Simple', 'Detailed']).optional(),
    recentAnswers: z.array(label).max(5).optional(),
    archived: z.boolean(),
    updated: z.number(),
    revision: z.int().nonnegative(),
    items: z.array(itemSchema).max(250),
    notes: z.array(label).max(100),
    tasks: z
      .array(
        z.object({
          id: label,
          title: z.string().trim().min(1).max(2000),
          done: z.boolean(),
          link: z.string(),
        }),
      )
      .max(200),
    review: z
      .object({
        notes: z.record(z.string().max(60), z.string().max(4000)),
        instruction: z.string().max(8000),
        overrides: z.record(z.string().max(60), z.string().max(60000)).optional(),
        includeManual: z.boolean(),
      })
      .optional(),
    skipDesign: z.boolean().optional(),
    skipTechnical: z.boolean().optional(),
    uiPreferences: z
      .object({ visuals: label.optional(), motion: label.optional(), priority: label.optional() })
      .optional(),
    designQA: z
      .object({ answers: z.record(z.string().max(40), z.string().max(500)), confirmed: z.boolean() })
      .optional(),
    design: layout.optional(),
    approvedDesign: layout.optional(),
    technical: tech.optional(),
    pages: z.array(label),
    assets: z.array(label),
    decisions: z.array(label),
    shares: z.array(label),
    snapshots: z.array(label),
    manual: z.string().max(60000).nullable(),
    base: z.string().max(60000).nullable(),
  })
  .superRefine((p, c) => {
    for (const i of p.items) {
      if (i.quote && !p.request.includes(i.quote))
        c.addIssue({ code: 'custom', message: 'Source quote does not match' })
      if (i.source === 'Request' && (i.status === 'Unclear' || i.approval === 'Evidence') && !i.quote)
        c.addIssue({ code: 'custom', message: 'Evidence required' })
      if (
        i.status === 'Confirmed' &&
        !(
          i.approval === 'Approved' ||
          (i.source === 'Request' && i.approval === 'Evidence' && i.detail === i.quote)
        )
      )
        c.addIssue({ code: 'custom', message: 'Please review this decision' })
    }
  })
export type Project = z.infer<typeof projectSchema>
export type User = {
  id: string
  name: string
  email: string
  role: 'Client' | 'Developer'
  demo?: boolean
}
export const demoUser = (id: string): User => ({
  id,
  name: 'Demo Account',
  email: '',
  role: 'Client',
  demo: true,
})
export const uid = () => crypto.randomUUID()
export function item(title: string, partial: Partial<Item> = {}): Item {
  return {
    id: uid(),
    title,
    status: 'Missing',
    detail: 'To be confirmed',
    quote: '',
    source: 'BR',
    approval: 'Open',
    question: '',
    priority: 'Important',
    options: [],
    multi: false,
    suggestion: '',
    skipped: false,
    answer: '',
    ...partial,
  }
}
export const unresolved = (p: Project) => stageItems(p).filter((i) => i.status !== 'Confirmed')
export const questions = (p: Project) =>
  unresolved(p)
    .filter((i) => i.question && i.approval !== 'Rejected')
    .sort(
      (a, b) =>
        priorities.indexOf(a.priority) - priorities.indexOf(b.priority) ||
        Number(b.status === 'Unclear') - Number(a.status === 'Unclear'),
    )
export const readiness = (p: Project) =>
  p.items.length ? Math.round(100 * (1 - unresolved(p).length / p.items.length)) : 0
export const clientQuestionLimit = 7
export const clientQuestions = (p: Project) => {
  const all = questions(p)
  const active = all.filter((q) => !q.skipped)
  // Skipped decisions remain available to send to the client after Skip All.
  return (active.length ? active : all).slice(0, clientQuestionLimit)
}
export const questionList = (p: Project, list = questions(p)) =>
  list.map((q, n) => n + 1 + '. [' + q.priority + '] ' + q.question).join('\n')
function scopeEntry(i: Item) {
  const detail = i.answer || i.detail
  const redundant =
    i.title.toLowerCase() === detail.toLowerCase() ||
    ['Deliverable', 'Feature', 'Constraint'].includes(i.title)
  const description = redundant ? detail : i.title + ' — ' + detail
  return '• ' + description + (i.approval === 'Approved' ? ' [' + outcome(i) + ']' : '')
}
function scopeLines(p: Project) {
  const lines: string[] = []
  const confirmed = p.items.filter(agreed)
  for (const kind of [...scopeKinds, 'Context'] as const) {
    const selected = confirmed.filter((i) => kindOf(i) === kind)
    if (kind === 'Context' && !selected.length) continue
    lines.push('', kind, ...(selected.length ? selected.map(scopeEntry) : ['To be confirmed']))
  }
  lines.push('', 'Checklist', checklist(p) || 'To be confirmed')
  return lines
}

export function confirmedBrief(p: Project) {
  p = { ...p, items: stageItems(p) }
  const gaps = unresolved(p).filter((i) => i.approval !== 'Rejected')
  return [
    p.category === 'Other' && p.name === p.request.trim().slice(0, 48)
      ? 'PROJECT BRIEF'
      : p.name.toUpperCase(),
    'Confirmed scope',
    ...scopeLines(p),
    ...(gaps.length
      ? ['', 'Still to confirm', ...gaps.map((i) => '• ' + i.title + ' — To be confirmed')]
      : []),
  ].join('\n')
}

export function brief(p: Project) {
  p = { ...p, items: stageItems(p) }
  const lines = [
    p.name.toUpperCase(),
    'Original request',
    p.request,
    '',
    'Planning progress',
    ...stages(p),
    '',
    ...p.notes.map((n) => 'Follow-up: ' + n),
  ]
  lines.push('Confirmed scope', ...scopeLines(p))
  for (const status of ['Unclear', 'Missing'] as const) {
    const list = p.items.filter((i) => i.status === status)
    lines.push(
      '',
      status,
      ...(list.length
        ? list.map(
            (i) =>
              '• ' +
              i.title +
              ' — ' +
              i.detail +
              (i.quote && i.detail !== i.quote ? ' (“' + i.quote + '”)' : '') +
              (i.approval === 'Approved' || i.approval === 'Rejected' || i.skipped
                ? ' [' + outcome(i) + ']'
                : '') +
              (i.detail !== 'To be confirmed' ? ' · To be confirmed' : ''),
          )
        : ['—']),
    )
  }
  lines.push(
    '',
    'Open questions',
    questionList(p) || '—',
    '',
    'Decisions',
    ...p.items
      .filter((i) => i.answer || i.approval === 'Rejected')
      .map(
        (i) =>
          (i.question || i.title) +
          ' — ' +
          (i.approval === 'Rejected' ? i.suggestion : i.answer) +
          ' [' +
          outcome(i) +
          ']',
      ),
    ...(!p.items.some((i) => i.answer || i.approval === 'Rejected')
      ? ['No decisions recorded yet.']
      : []),
    '',
    'BR suggestions · pending approval',
    ...unresolved(p)
      .filter((i) => p.mode !== 'Manual' && i.suggestion && i.approval !== 'Rejected')
      .map((i) => i.title + ' — ' + i.suggestion),
  )
  lines.push(
    ...studioBrief(
      p.skipDesign ? undefined : p.design,
      p.skipDesign ? undefined : p.approvedDesign,
      p.technical,
      p.skipTechnical,
    ),
  )
  if (!p.skipDesign && p.design) lines.push('', 'Design confirmation', ...designAnswers(p).slice(1))
  const risks = conflicts(p)
  if (risks.length) lines.push('', 'Decisions to reconcile', ...risks.map((r) => '• ' + r.message))
  if (p.mode !== 'Manual' && p.items.some((i) => i.approval === 'Approved')) {
    const tips = guidanceFor(p)
    lines.push('', 'BR suggested walkthrough · for review', tips.journey, tips.exception)
  }
  return lines.join('\n')
}
export function draftText(p: Project) {
  return p.manual === null ? brief(p) : liveChecklist(p, p.manual)
}
export function draftOutdated(p: Project, generated = brief(p)) {
  return (
    p.manual !== null &&
    (!p.base ||
      liveChecklist(p, p.base) !== generated ||
      (p.base !== generated && liveChecklist(p, p.manual) === p.manual))
  )
}
