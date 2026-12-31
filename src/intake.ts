import type { Item, Project } from './model'
import { agreed } from './scope.ts'

export const bakery = (text: string) =>
  /\b(?:bakery|bakeries|cakes?|cupcakes?|pastries|baked goods)\b/i.test(text)

export function serviceBooking(text: string) {
  return (
    /\b(?:salons?|barbers?(?:hop)?|haircuts?|hair cuts?|spa|massages?|grooming|beauty treatments?)\b/i.test(
      text,
    ) &&
    /\b(?:book(?:ing)?s?|appointments?|reserve|schedule a visit)\b/i.test(text) &&
    !/\b(?:no|without|don['’]t (?:want|need)) (?:online )?(?:appointments?|bookings?)\b/i.test(text)
  )
}

export const offsiteBooking = (p: Project) =>
  /^(?:Call to book|Use another booking service)$/.test(
    chosen(p, 'booking-path') || chosen(p, 'follow-reserve'),
  )

export function chosen(p: Project | undefined, id: string) {
  const i = p?.items.find((a) => a.id === id && agreed(a))
  return i?.answer || i?.detail || ''
}

export const chatOnly = (p?: Project) =>
  /WhatsApp only/i.test(chosen(p, 'chat-path') || chosen(p, 'sale-order') || p?.request || '')

export const classSite = (text: string) =>
  /\b(?:(?:dance|yoga|pilates|fitness|music|art|martial arts) (?:school|studio|classes)|class (?:times|timings|timetable|schedule))\b/i.test(
    text,
  )

export const trialForm = (items: Item[]) =>
  items.some(
    (i) =>
      agreed(i) &&
      i.kind === 'Features' &&
      /\btrial (?:class |lesson )?(?:request |enquiry |signup )?form\b/i.test(i.detail),
  )

export const receptionEmail = (p: Project) =>
  trialForm(p.items) &&
  p.items.some(
    (i) => agreed(i) && i.kind === 'Features' && /\bemail (?:the )?reception\b/i.test(i.detail),
  )
