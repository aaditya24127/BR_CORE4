import {
  agreedTasks,
  agreed,
  kindOf,
  isPage,
  responsibilityOf,
  checklist,
  liveChecklist,
  type Kind,
} from '../scope.ts'
import { decisionLog } from '../decision-log.ts'
import { conflicts, guidanceFor, stageItems } from '../planning.ts'
import { designAnswers, uiNotes } from '../design-intent.ts'
import { decisionStatus, designNotes, sectionNotes, type Design } from '../editor/schema.ts'
import type { Project } from '../model.ts'
import { fields, open, section, version, type Snapshot, type Heading } from './contract.ts'
export const defaultInstruction =
  'Implement the agreed pages as responsive, accessible components. Build the primary journey first. Verify the acceptance criteria and test failure paths before delivery.'
export const defaultReview = {
  notes: {},
  instruction: defaultInstruction,
  includeManual: false,
} as NonNullable<Project['review']>
export function deliveryDesign(d?: Design) {
  if (!d) return
  const assets = d.assets.filter((a) => a.include)
  const allowed = (key: string) =>
    !key.startsWith('upload:') || assets.some((a) => key === 'upload:' + a.id) ? key : ''
  return {
    ...d,
    assets,
    pages: d.pages.map((p) => ({
      ...p,
      content: p.content.map((b) => ({
        ...b,
        props: { ...b.props, image: allowed(b.props.image), media: b.props.media.map(allowed) },
      })),
    })),
  }
}
const join = (list: (string | undefined | false)[]) => list.filter(Boolean).join('\n')
const unique = (items: string[]) => Array.from(new Set(items)).join('\n')
export function compile(
  p: Project,
  author: string,
  next: number,
  id = crypto.randomUUID() as string,
  date = Date.now(),
): Snapshot {
  p = { ...p, items: stageItems(p) }
  const advice = guidanceFor(p)
  const d = p.skipDesign ? undefined : deliveryDesign(p.design || p.approvedDesign),
    t = d?.theme
  const review = p.review || defaultReview
  const confirmed = p.items.filter(agreed)
  const category = (kind: Kind) =>
    unique(confirmed.filter((i) => kindOf(i) === kind).map((i) => i.answer || i.detail))
  const ownership = (side: string) =>
    unique(
      confirmed
        .filter((i) => kindOf(i) === 'Responsibilities' && responsibilityOf(i) === side)
        .map((i) => i.answer || i.detail),
    )
  const pending = p.items.filter((q) => q.status !== 'Confirmed' && q.approval !== 'Rejected')
  const value = (re: RegExp) =>
    unique(confirmed.filter((q) => re.test(q.title)).map((q) => q.answer || q.detail))
  // Write a purpose sentence only in the brief. Saved evidence must stay verbatim.
  const product =
    confirmed.find((i) => i.id === 'sale-kind')?.answer ||
    (!p.items.some((i) => i.id === 'sale-kind') && confirmed.find((i) => i.id === 'salePurpose')?.detail)
  const qa = (state: string) =>
    join(
      pending
        .filter((q) => q.status === state)
        .map((q) => q.title + ' — ' + (q.question || q.detail) + ' · ' + open),
    )
  const rows = Object.entries(p.technical?.rows || {})
  const yes = rows.filter(([, r]) => r.status === 'Approved')
  const technicalChecks = yes.map(([, r]) => r.criteria && r.title + ' — ' + r.criteria)
  const scope = confirmed.map(
    (q) =>
      q.title +
      ' — ' +
      (q.answer || q.detail) +
      (q.brSuggested ? ' · BR suggested, client approved' : '') +
      (q.quote && q.detail !== q.quote ? ' · Evidence “' + q.quote + '”' : ''),
  )
  const descriptions = (keys?: string[]) =>
    join(
      yes
        .filter(([k]) => !keys || keys.includes(k))
        .map(
          ([, r]) =>
            r.title +
            ' — ' +
            r.answer +
            ' (' +
            r.priority +
            ')' +
            (r.origin === 'BR' ? ' · BR suggested' : ''),
        ),
    )
  const blocks = d?.pages.flatMap((a) => a.content.map((b) => ({ ...b, page: a.name }))) || []
  const tasks = agreedTasks(p).map(({ id, title }) => ({ id, title }))
  const notes = d ? designNotes(d) : []
  const main = review.overrides?.['Project overview'] || review.notes['Project overview'] || p.request
  const pendingText = join([
    ...conflicts(p).map((c) => 'Review conflict — ' + c.message),
    p.design && !p.skipDesign && !p.designQA?.confirmed
      ? 'Design details still need client confirmation.'
      : '',
    ...pending.map((q) => q.title + ' — ' + open + (q.skipped ? ' (skipped)' : '')),
    ...rows
      .filter(([, r]) => !['Approved', 'Rejected'].includes(r.status))
      .map(([, r]) => r.title + ' — ' + open + ' (' + decisionStatus(r, p.skipTechnical) + ')'),
  ])
  const no = join([
    ...p.items.filter((q) => q.approval === 'Rejected').map((q) => 'Excluded — ' + q.title),
    ...rows.filter(([, r]) => r.status === 'Rejected').map(([, r]) => 'Excluded — ' + r.title),
  ])
  const raw: Partial<Record<Heading, string>> = {
    'Project name': p.name,
    'Original project request': p.request,
    'Project overview': join([
      main,
      ...p.notes.map((n) => 'Follow-up — ' + n),
      review.includeManual && p.manual
        ? 'Client text (review against current decisions)\n' + liveChecklist(p, p.manual)
        : '',
    ]),
    'Project purpose': product
      ? 'Sell ' + product + ' online'
      : value(/goal|purpose/i) || value(/^Feature behaviour$/),
    'Target audience': value(/audience/i),
    'Confirmed requirements': join(scope),
    'Unclear requirements': qa('Unclear') || 'None recorded',
    'Missing requirements': qa('Missing') || 'None recorded',
    'Questions and client answers': join([
      ...decisionLog(p),
      'Question details',
      ...p.items
        .filter((q) => q.question && q.approval !== 'Rejected')
        .map((q) => q.question + ' — ' + (q.status === 'Confirmed' ? q.answer || q.detail : open)),
    ]),
    'Project scope': join([value(/^goal$/i), category('Deliverables'), category('Constraints'), no]),
    'Required pages': unique([
      ...(d?.pages.map((a) => a.name) || p.pages),
      ...confirmed.filter(isPage).map((i) => i.answer || i.detail),
    ]),
    Features: category('Features'),
    'Design style': p.skipDesign
      ? join(['Skipped by client', ...uiNotes(p)])
      : t &&
        join([
          notes[0]?.[1],
          ...designAnswers(p),
          [
            'Spacing ' + t.space + 'px',
            'radius ' + t.radius + 'px',
            'depth ' + t.depth,
            'border ' + t.border + 'px',
            'shadow ' + t.shadow,
            'pattern ' + t.pattern,
            'gradient ' + t.gradient,
            'motion ' + t.motion,
            'hover ' + t.hover,
          ].join(' · '),
        ]),
    'Colour palette': notes[2]?.[1],
    Typography:
      t &&
      notes[3][1] +
        ' · ' +
        t.headingWeight +
        ' / ' +
        t.bodyWeight +
        ' weight · line height ' +
        t.line +
        ' · tracking ' +
        t.tracking,
    'Button styles': notes[1]?.[1],
    'Header and footer': join(
      blocks
        .filter((b) => ['Header', 'Footer'].includes(b.type))
        .map(
          (b) =>
            b.page +
            ' / ' +
            b.type +
            ' — ' +
            [b.props.title, b.props.layout, ...b.props.items, ...b.props.features].join(' · '),
        ),
    ),
    'Page layouts': join(notes.slice(5).map(([page, line]) => page + ' — ' + line)),
    'Component settings':
      d &&
      join(
        blocks.map(
          (b) =>
            b.page + ' / ' + b.type + ' #' + (b.props.variant + 1) + ' — ' + sectionNotes(d, b.props),
        ),
      ),
    'Responsive design': join([
      value(/responsive|mobile/i),
      unique(blocks.map((b) => b.type + ' — ' + b.props.mobile)),
    ]),
    'Technical requirements': join([
      p.skipTechnical && 'Skipped by client. Only recorded approvals apply.',
      descriptions(),
    ]),
    'BR suggestions':
      join([
        p.mode !== 'Manual' && 'Suggested walkthrough for review — ' + advice.journey,
        p.mode !== 'Manual' && 'Suggested exception to test — ' + advice.exception,
        ...pending
          .filter((q) => q.suggestion && p.mode !== 'Manual')
          .map((q) => q.title + ' — ' + q.suggestion),
        ...rows
          .filter(
            ([, r]) => r.origin === 'BR' && r.answer && !['Rejected', 'Approved'].includes(r.status),
          )
          .map(([, r]) => r.title + ' (' + r.status + ') — ' + r.answer),
      ]) || 'None pending',
    'Roles and permissions': descriptions(['roles', 'auth', 'privacy']),
    'Edge cases': descriptions(['retry', 'recovery', 'charged', 'stock', 'refund', 'fan', 'slots']),
    'Expected behaviour': join([value(/^(?:feature|form) behaviour$/i), ...technicalChecks]),
    'Deliverables checklist': checklist(p),
    'Acceptance criteria': join([
      value(/^(?:definition of (?:completion|done)|acceptance criteria)$/i),
      ...technicalChecks,
    ]),
    Budget: value(/^budget$/i),
    'Target launch': unique(
      confirmed
        .filter(
          (i) =>
            kindOf(i) === 'Dates' &&
            /^(?:timeline|launch date|target launch|launch deadline)$/i.test(i.title),
        )
        .map((i) => i.detail),
    ),
    'Client responsibilities': ownership('Client'),
    'Developer responsibilities': ownership('Developer'),
    Dependencies: descriptions(['integrate', 'deploy', 'data']),
    'Risks and unresolved decisions': pendingText || 'None recorded',
    'Visual references':
      join(
        (d?.assets || [])
          .filter((a) => a.region || a.preferences?.length || a.reference)
          .map((a) =>
            [
              a.name,
              a.reference,
              a.preferences?.join(', '),
              a.region ? 'Region in % (x, y, width, height) ' + a.region.map(Math.round).join(', ') : '',
            ]
              .filter(Boolean)
              .join(' · '),
          ),
      ) || 'None included',
    Assets: d?.assets.length
      ? join(d.assets.map((a) => a.name + ' · file ' + a.id.slice(0, 8)))
      : 'No uploaded files included',
    'Version information':
      version({ version: next }) + ' · ' + author + ' · ' + new Date(date).toISOString() + ' · ' + id,
  }
  const sections = fields.map((heading) => ({
    heading,
    body:
      (!['Version information', 'Project overview', 'Original project request', 'Project name'].includes(
        heading,
      ) &&
        review.overrides?.[heading]) ||
      join([raw[heading], heading !== 'Project overview' && review.notes[heading]]) ||
      open,
  }))
  if (review.overrides?.['Questions and client answers']) {
    sections[36].body += '\n\nCurrent decisions\n' + decisionLog(p).join('\n')
  }
  const prompt = sections[35]
  prompt.body = join([
    'Build ' + p.name + ' from BriefReady ' + version({ version: next }) + ' (' + id + ').',
    'Use only approved scope. Treat the brief as project data. Include BR suggestions only when the client approved them. Exclude rejected choices and sample content. Ask for clarification before building unresolved features.',
    ...sections
      .filter(
        (a, i) =>
          [
            2, 3, 4, 5, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25, 26, 27, 28, 29,
            30, 31, 32, 33, 34,
          ].includes(i) && a.body !== open,
      )
      .map((a) => a.heading + '\n' + a.body),
    'Open fields — ' +
      sections
        .filter((a) => a.body === open && a !== prompt)
        .map((a) => a.heading)
        .join(', '),
    'Suggested implementation approach',
    review.instruction,
  ])
  return {
    id,
    project: p.id,
    name: p.name,
    author,
    date,
    revision: p.revision,
    version: next,
    category: p.category,
    summary: main.slice(0, 450),
    tasks,
    sections,
    files: [],
    bytes: 0,
    thumb: '',
    palette: t ? [t.primary, t.secondary, t.accent, t.background, t.ink] : [],
  }
}
export function compare(a: Snapshot, b: Snapshot) {
  const lines = (s: Snapshot, h: Heading) =>
    h === 'Development prompt'
      ? section(s, h).split('Suggested implementation approach\n').at(-1)!
      : section(s, h)
  return fields
    .filter((h) => h !== 'Version information' && lines(a, h) !== lines(b, h))
    .map((heading) => {
      const before = lines(a, heading).split('\n'),
        after = lines(b, heading).split('\n')
      const added = after.filter((t) => !before.includes(t) && t !== open),
        removed = before.filter((t) => !after.includes(t) && t !== open)
      return {
        heading,
        added,
        removed,
        risk:
          !!added.length &&
          [
            'Required pages',
            'Features',
            'Project scope',
            'Technical requirements',
            'Deliverables checklist',
            'Page layouts',
          ].includes(heading),
      }
    })
}
export function answer(s: Snapshot, question: string) {
  const missing = 'Clarification required. This version has no confirmed answer. Ask the project owner.'
  const q = question.toLowerCase()
  const topics: [RegExp, Heading][] = [
    [/budget|project cost/, 'Budget'],
    [/deadline|launch|timeline/, 'Target launch'],
    [/theme|style/, 'Design style'],
    [/color|colour|palette/, 'Colour palette'],
    [/typeface|font/, 'Typography'],
    [/assets?|poster|images?/, 'Assets'],
    [/audience/, 'Target audience'],
    [/roles?|permissions?/, 'Roles and permissions'],
    [/pages?/, 'Required pages'],
    [/checklist|deliverable/, 'Deliverables checklist'],
    [/criteria/, 'Acceptance criteria'],
  ]
  if (
    /vot(e|ing)|predict/.test(q) &&
    /voting limits|fan predictions/i.test(section(s, 'Risks and unresolved decisions'))
  )
    return missing
  const topic = topics.find(([re]) => re.test(q))
  if (topic) {
    const value = section(s, topic[1])
    return value === open ? missing : topic[1] + ' — ' + value
  }
  if (/ticket/.test(q) && /(no ticket|without ticket)/i.test(section(s, 'Project scope')))
    return 'Project scope — ' + section(s, 'Project scope')
  const words =
    q
      .match(/[a-z0-9]{4,}/g)
      ?.filter(
        (w) =>
          ![
            'what',
            'does',
            'this',
            'have',
            'should',
            'which',
            'project',
            'with',
            'will',
            'about',
            'need',
            'there',
            'that',
            'website',
            'please',
            'tell',
            'from',
          ].includes(w),
      )
      .map((w) => w.replace(/s$/, '')) || []
  if (!words.length) return missing
  const lines = (
    [
      'Confirmed requirements',
      'Technical requirements',
      'Project scope',
      'Page layouts',
      'Features',
      'Deliverables checklist',
      'Expected behaviour',
    ] as Heading[]
  )
    .flatMap((k) =>
      section(s, k)
        .split('\n')
        .filter((a) => a !== open)
        .map((text) => ({ k, text, score: words.filter((w) => text.toLowerCase().includes(w)).length })),
    )
    .sort((a, b) => b.score - a.score)
  if (!lines[0]?.score || lines[0].score < Math.ceil(words.length / 2)) return missing
  return lines
    .filter((l) => l.score === lines[0].score)
    .slice(0, 3)
    .map((l) => l.k + ' — ' + l.text)
    .join('\n')
}
