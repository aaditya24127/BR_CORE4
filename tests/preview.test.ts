import { describe, it, expect } from 'vitest'
import { discover } from '../src/discovery'
import { reconcile } from '../src/reconcile'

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
      reconcile(base, { ...base, manual: 'My edits' }, { ...remote, base: 'Other revision' }),
    ).toBeNull()
  })
})
