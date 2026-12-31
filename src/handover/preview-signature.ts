import type { Design } from '../editor/schema.ts'
export function previewSignature(design: Design) {
  return JSON.stringify(design, (key, value) => (key === 'id' ? undefined : value))
}
