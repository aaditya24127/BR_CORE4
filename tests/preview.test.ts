import { describe, it, expect } from 'vitest'
import { discover } from '../src/discovery'
import { brief, item } from '../src/model'
import { compile } from '../src/handover/document'
import { plain } from '../src/handover/contract'
import { decide } from '../src/decisions'
import { reconcile } from '../src/reconcile'
import { plan } from '../src/editor/plan'

describe('save recovery', () => {
  const base = discover('A bakery website with a gallery.')
  it('recognises a committed request when its response was lost', () => {
    const remote = { ...base, updated: base.updated + 1, revision: 1 }
    expect(reconcile(undefined, base, remote)).toBe(remote)
  })
  it('merges independent changes, and stops on a collision', () => {
    const local = { ...base, name: 'My bakery' }
    const remote = { ...base, archived: true, revision: 2 }
    expect(reconcile(base, local, remote)).toMatchObject({
      archived: true,
      name: local.name,
      revision: 2,
    })
    expect(reconcile(base, local, { ...remote, name: 'Another bakery' })).toBeNull()
    expect(reconcile(base, local, { ...remote, request: 'A different request' })).toBeNull()
    expect(
      reconcile(base, { ...base, skipTechnical: true }, { ...remote, technical: plan(base, 'Manual') }),
    ).toBeNull()
  })
})
it('records the decision source and status in both exports', () => {
  const p = discover('A bakery website.')
  const q = item('Gallery layout', { question: 'Which layout?' })
  p.items.push(
    q,
    item('New blog', { question: 'Include this?', suggestion: 'Add a blog', approval: 'Rejected' }),
  )
  p.technical = plan(p, 'Let BR Decide')
  p.technical.rows.auth.status = 'Approved'
  p.skipDesign = true
  p.skipTechnical = true
  const chosen = decide(p, q, 'Grid', true)
  for (const text of [brief(chosen), plain(compile(chosen, 'Owner', 1))]) {
    expect(text).toContain('BR suggested')
    expect(text).toContain('Rejected')
    expect(text).toContain('Design — Skipped by client')
    expect(text).toContain('Technical questions — Skipped by client')
    expect(text).toContain('Grid')
  }
  expect(
    decide(chosen, q, 'Manual selection').items.find((i) => i.id === q.id)?.brSuggested,
  ).toBeUndefined()
})
