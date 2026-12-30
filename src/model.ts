import { stages, outcome } from './decision-log.ts'
import { designAnswers } from './design-intent.ts'
import { layout, tech, studioBrief } from './editor/schema.ts'
import { z } from 'zod'
export const modes = ['Manual', 'BR Assisted', 'Let BR Decide'] as const
export const exampleRequest =
  'Hi team,\n\nWe want to build a modern online store with online payments ASAP. We need a homepage, product listings, a shopping cart and a contact form. It should be mobile-friendly and fast.\n\nWe will provide product images. Our budget is $10,000.'
export const groups = ['Confirmed', 'Unclear', 'Missing'] as const
export const priorities = ['Critical', 'Important', 'Optional'] as const
const label = z.string().trim().min(1).max(500)
export const itemSchema = z.object({
  id: label,
  title: label,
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
export type User = { id: string; name: string; email: string; role: 'Client' | 'Developer' }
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
export const unresolved = (p: Project) => p.items.filter((i) => i.status !== 'Confirmed')
export const questions = (p: Project) =>
  unresolved(p)
    .filter((i) => i.question)
    .sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority))
export const readiness = (p: Project) =>
  p.items.length ? Math.round(100 * (1 - unresolved(p).length / p.items.length)) : 0
export const checklist = (p: Project) =>
  p.tasks.map((t) => (t.done ? '[x] ' : '[ ] ') + t.title).join('\n')
export const questionList = (p: Project) =>
  questions(p)
    .map((q, n) => n + 1 + '. [' + q.priority + '] ' + q.question)
    .join('\n')
export function brief(p: Project) {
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
  for (const status of groups) {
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
              (status === 'Unclear' ? ' · To be confirmed' : ''),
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
    '',
    'Deliverables',
    checklist(p) || 'To be confirmed',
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
  return lines.join('\n')
}
