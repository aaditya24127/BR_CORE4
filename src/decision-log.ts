import { decisionStatus } from './editor/schema.ts'
import type { Item, Project } from './model.ts'
import { uiNotes } from './design-intent.ts'

export function outcome(item: Item) {
  if (item.approval === 'Rejected') return 'Rejected'
  if (item.approval === 'Evidence') return 'From request'
  if (item.approval === 'Approved')
    return item.brSuggested ? 'BR suggested · Client approved' : 'Client approved'
  if (item.skipped) return 'Skipped'
  return 'Open'
}

export function stages(p: Project) {
  const approved = p.design && JSON.stringify(p.design) === JSON.stringify(p.approvedDesign)
  return [
    'Design — ' +
      (p.skipDesign
        ? 'Skipped by client'
        : approved
          ? 'Approved by client'
          : p.design
            ? 'Selected · pending approval'
            : 'Not started'),
    ...uiNotes(p),
    ...(!p.skipDesign && p.design
      ? ['Design confirmation — ' + (p.designQA?.confirmed ? 'Confirmed' : 'Pending review')]
      : []),
    'Technical questions — ' +
      (p.skipTechnical
        ? 'Skipped by client · only recorded decisions apply'
        : !p.technical
          ? 'Not started'
          : Object.values(p.technical.rows).every((a) => ['Approved', 'Rejected'].includes(a.status))
            ? 'Reviewed'
            : 'In progress'),
  ]
}

export function decisionLog(p: Project) {
  const items = p.items.filter(
    (i) => i.approval !== 'Evidence' && (i.question || i.approval !== 'Open' || i.skipped),
  )
  return [
    ...stages(p),
    ...items.map(
      (i) =>
        i.title +
        ' — ' +
        outcome(i) +
        (i.approval === 'Approved'
          ? ' · ' + (i.answer || i.detail)
          : i.approval === 'Rejected' && i.suggestion
            ? ' · BR suggestion declined · ' + i.suggestion
            : i.skipped && i.suggestion && p.mode !== 'Manual'
              ? ' · BR suggestion pending'
              : ''),
    ),
    ...Object.values(p.technical?.rows || {}).map(
      (r) =>
        r.title +
        ' — ' +
        decisionStatus(r, p.skipTechnical) +
        (r.origin === 'BR' && r.answer ? ' · BR suggested' : '') +
        (r.answer ? ' · ' + r.answer : ''),
    ),
  ]
}
