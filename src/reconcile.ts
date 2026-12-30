import { projectSchema, type Project } from './model'
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((key) => same(Reflect.get(a, key), Reflect.get(b, key)))
}
const groups = [
  ['design', 'approvedDesign', 'designQA', 'skipDesign'],
  ['technical', 'skipTechnical'],
  ['manual', 'base', 'review'],
  ['items', 'tasks', 'notes'],
] as const
const equivalent = (a: Project, b: Project) =>
  same({ ...a, revision: 0, updated: 0 }, { ...b, revision: 0, updated: 0 })

// Acknowledgements can be lost after the server commits. Do not write another revision for the same content.
export function reconcile(base: Project | undefined, local: Project, remote: Project): Project | null {
  if (local.id !== remote.id || local.request !== remote.request) return null
  if (equivalent(local, remote)) return remote
  if (!base || base.id !== remote.id || base.revision > remote.revision) return null
  const merged = { ...remote }
  const fields = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])
  for (const key of ['updated', 'revision']) fields.delete(key)
  const units: string[][] = groups.map((g) => [...g])
  for (const g of units) for (const field of g) fields.delete(field)
  for (const field of fields) units.push([field])
  for (const unit of units) {
    const changed = (a: Project, b: Project) =>
      unit.some((k) => !same(Reflect.get(a, k), Reflect.get(b, k)))
    if (!changed(base, local) || !changed(local, remote)) continue
    if (changed(base, remote)) return null
    for (const k of unit) Reflect.set(merged, k, Reflect.get(local, k))
  }
  const result = projectSchema.safeParse(merged)
  return result.success ? result.data : null
}
