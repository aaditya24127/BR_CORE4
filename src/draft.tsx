import { brief, type Project } from './model'

export function editedProject(p: Project, text: string): Project {
  const current = brief(p)
  return {
    ...p,
    manual: text,
    base: p.manual !== null ? p.base : current.length <= 60000 ? current : null,
  }
}
