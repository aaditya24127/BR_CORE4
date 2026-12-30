import { z } from 'zod'
export const fields = [
  'Project name',
  'Original project request',
  'Project overview',
  'Project purpose',
  'Target audience',
  'Confirmed requirements',
  'Unclear requirements',
  'Missing requirements',
  'Questions and client answers',
  'Project scope',
  'Required pages',
  'Features',
  'Design style',
  'Colour palette',
  'Typography',
  'Button styles',
  'Header and footer',
  'Page layouts',
  'Component settings',
  'Responsive design',
  'Technical requirements',
  'BR suggestions',
  'Roles and permissions',
  'Edge cases',
  'Expected behaviour',
  'Deliverables checklist',
  'Acceptance criteria',
  'Budget',
  'Target launch',
  'Client responsibilities',
  'Developer responsibilities',
  'Dependencies',
  'Risks and unresolved decisions',
  'Visual references',
  'Assets',
  'Development prompt',
  'Version information',
] as const
export type Heading = (typeof fields)[number]
export const open = 'To be confirmed'
export const priorities = ['High', 'Medium', 'Low'] as const
export const kinds = [
  'Question',
  'Asset request',
  'Change',
  'Message',
  'Reply',
  'Resolve',
  'Reopen',
  'Progress',
  'Estimate',
  'Accept',
  'Decline',
  'Complete',
  'Undo completion',
] as const
const short = z.string().max(240),
  id = z.uuid()
const resource = z.object({
  path: z
    .string()
    .max(300)
    .regex(/^(?!.*\.\.)[\w ./()-]+$/),
  name: short,
  size: z.int().nonnegative(),
  type: short,
})
export const snapshot = z
  .object({
    id,
    project: id,
    revision: z.int().nonnegative(),
    version: z.int().positive(),
    date: z.int().positive(),
    name: short,
    category: z.string().max(500),
    author: short,
    summary: z.string().max(8500),
    sections: z.array(z.object({ heading: z.enum(fields), body: z.string().max(550000) })).length(37),
    tasks: z.array(z.object({ id: z.string().max(500), title: z.string().max(2000) })).max(200),
    files: z.array(resource).max(1500),
    bytes: z
      .int()
      .min(0)
      .max(50 * 1024 * 1024),
    thumb: z
      .string()
      .max(230000)
      .regex(/^(?:data:image\/jpeg;base64,[a-zA-Z0-9+/=]+)?$/),
    palette: z.array(z.string().regex(/^#[a-fA-F0-9]{6}$/)).max(5),
  })
  .strict()
  .refine(
    (s) => s.sections.every((a, i) => a.heading === fields[i]),
    'Include every brief section in order.',
  )
export type Snapshot = z.infer<typeof snapshot>
export const entry = z
  .object({
    id,
    kind: z.enum(kinds),
    text: z.string().trim().min(1).max(3000),
    target: z.string().max(500).default(''),
    priority: z.enum(priorities).default('Medium'),
    due: z
      .string()
      .regex(/^(?:|\d{4}-\d{2}-\d{2})$/)
      .default(''),
  })
  .refine(
    (a) =>
      a.kind !== 'Progress' || ['In Progress', 'Blocked', 'In Review', 'Completed'].includes(a.text),
    'Choose a build status.',
  )
export type Entry = z.infer<typeof entry> & { author: string; uid: string; time: number }
export type Grant = { id: string; email: string; name: string }
export type Summary = Pick<
  Snapshot,
  'id' | 'project' | 'version' | 'name' | 'summary' | 'author' | 'date' | 'revision'
> & { mine: boolean; status: string }
export type RecordView = {
  storageOwner?: string
  snapshot: Snapshot
  mine: boolean
  grants: Grant[]
  entries: Entry[]
  user: string
}
export const command = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list') }),
  z.object({ action: z.literal('approve'), snapshot }),
  z.object({ action: z.literal('read'), id }),
  z.object({ action: z.literal('invite'), id, email: z.email().max(254).toLowerCase() }),
  z.object({ action: z.literal('revoke'), id, recipient: id }),
  z.object({ action: z.literal('post'), id, entry }),
])
export type Command = z.infer<typeof command>
export function lastStatus(entries: Entry[], user?: string) {
  const last = entries
    .filter((e) => (!user || e.uid === user) && ['Accept', 'Decline', 'Progress'].includes(e.kind))
    .at(-1)
  return last?.kind === 'Accept'
    ? 'Accepted'
    : last?.kind === 'Decline'
      ? 'Declined'
      : last?.text || 'Invited'
}
export function resolved(entries: Entry[], id: string) {
  return (
    entries.filter((e) => e.target === id && ['Resolve', 'Reopen'].includes(e.kind)).at(-1)?.kind ===
    'Resolve'
  )
}
export function completed(entries: Entry[], id: string) {
  return (
    entries.filter((e) => e.target === id && ['Complete', 'Undo completion'].includes(e.kind)).at(-1)
      ?.kind === 'Complete'
  )
}
export function version(s: { version: number }) {
  return 'v' + s.version + '.0'
}
export const section = (s: Snapshot, k: Heading) => s.sections.find((a) => a.heading === k)?.body || open
export const plain = (s: Snapshot) =>
  s.sections.map(({ heading, body }, i) => i + 1 + '. ' + heading + '\n' + body).join('\n\n')
export const summaryOf = (s: Snapshot, mine: boolean, status = 'Private'): Summary => ({
  id: s.id,
  project: s.project,
  version: s.version,
  name: s.name,
  summary: s.summary,
  author: s.author,
  date: s.date,
  revision: s.revision,
  mine,
  status,
})
