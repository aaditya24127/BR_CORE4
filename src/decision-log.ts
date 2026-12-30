import type { Item } from './model.ts'

export function outcome(item: Item) {
  if (item.approval === 'Rejected') return 'Rejected'
  if (item.approval === 'Evidence') return 'From request'
  if (item.approval === 'Approved')
    return item.brSuggested ? 'BR suggested · Client approved' : 'Client approved'
  if (item.skipped) return 'Skipped'
  return 'Open'
}
