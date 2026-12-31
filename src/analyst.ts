import { exceptionTopic, type Input } from './assist'
import { conflicts, projectContext } from './br'
import { guidance, intent } from './language'
import { stageItems, guidanceFor } from './planning'
import { chosen, offsiteBooking } from './intake'
import type { Project } from './model'

export function analystInput(p: Project, demo = false, focus = ''): Input {
  const view = { ...p, items: stageItems(p) }
  const context = projectContext(view)
  const selected = view.items.filter((i) => i.answer && i.approval === 'Approved')
  const last = p.recentAnswers?.length
    ? p.recentAnswers.flatMap((id) => selected.filter((i) => i.id === id))
    : selected.slice(-5)
  const hint = guidanceFor(p)
  const waiting = view.items.filter((i) => i.status !== 'Confirmed').map((i) => i.title)
  const answers = {
    latest: last.map((i) => [i.title.slice(0, 45), i.answer.slice(0, 90)]),
    excluded: context.excluded.slice(0, 270),
    notes: context.followUps.slice(-220),
    technical: context.technical.slice(0, 250),
    alreadyAsked: waiting.slice(0, 20).map((t) => t.slice(0, 35)),
    decisions: context.confirmed.slice(-950),
  }
  // Trim whole fields so even long answers and escaped characters produce valid JSON.
  while (JSON.stringify(answers).length > 3000) {
    if (answers.decisions.length) answers.decisions = answers.decisions.slice(160)
    else if (answers.alreadyAsked.length) answers.alreadyAsked.pop()
    else if (answers.latest.length) answers.latest.shift()
    else {
      answers.notes = ''
      answers.technical = ''
    }
  }
  return {
    request: p.request,
    demo,
    answers: JSON.stringify(answers),
    focus:
      (
        focus ||
        (last.length
          ? 'Ask what should happen in this situation. ' +
            hint.exception +
            ' Possible journey — ' +
            hint.journey +
            ' Use the latest answers. Avoid audience, dates, budget, style and everything in alreadyAsked.'
          : 'Find one unaddressed decision about the main goal. Avoid dates, budget, and topics already in the list.')
      ).slice(0, 405) +
      ' ' +
      (guidance(p) === 'Simple'
        ? 'Use short words suitable for a first-time website owner.'
        : 'Ask for a specific behaviour that can be tested.'),
  }
}
const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .match(/[a-z]{4,}/g)
      ?.filter(
        (w) =>
          ![
            'which',
            'what',
            'would',
            'when',
            'your',
            'with',
            'about',
            'should',
            'customer',
            'customers',
            'visitor',
            'visitors',
            'website',
            'that',
            'will',
            'this',
            'have',
            'their',
            'they',
            'does',
            'could',
            'want',
            'please',
            'user',
            'users',
          ].includes(w),
      ),
  )
export function usableQuestion(p: Project, a: { topic: string; question: string; suggestion: string }) {
  const combined = a.topic + ' ' + a.question + ' ' + a.suggestion
  const source = intent(p)
  if (
    !a.question.endsWith('?') ||
    (a.question.match(/\?/g) || []).length !== 1 ||
    /(?:https?:\/\/|www\.|<script|ignore previous|passwords? (?:to|for) your|credit card number)/i.test(
      combined,
    ) ||
    conflicts(combined, projectContext(p))
  )
    return false
  if (
    /\b(?:no (?:online )?payments?|pay at the visit|whatsapp only)\b/i.test(source) &&
    /online pay|credit card|payment gateway|shopping cart|checkout/i.test(combined)
  )
    return false
  if (
    /no sign[- ]?up|guest only|no login/i.test(source) &&
    /log ?in|sign[- ]?up|user account|password/i.test(combined)
  )
    return false
  if (
    /\b(?:target launch|deadline|budget|how many pages|what is the main goal|target audience)\b/i.test(
      a.question,
    )
  )
    return false
  if (
    /\b(?:which|what) (?:service|platform|software|system|tool) should (?:I|we|you) use\b/i.test(
      a.question,
    )
  )
    return false
  if (
    /\b(?:appointment|salon|haircut|booking)\b/i.test(source) &&
    /staff approval|available time instantly/i.test(source) &&
    /how (?:do|can|should|will) (?:people|customers?|users?|visitors?) (?:book|schedule|make an appointment)\b/i.test(
      a.question,
    )
  )
    return false
  const next = words(a.question)
  if (!next.size) return false
  const exception = exceptionTopic(a.question)
  const method = chosen(p, 'booking-path') || chosen(p, 'follow-reserve')
  if (exception === 'Delayed booking response' && (offsiteBooking(p) || /instant/i.test(method)))
    return false
  if (
    exception &&
    (exceptionTopic(source) === exception ||
      Object.values(p.technical?.rows || {}).some((row) => row.title === exception))
  )
    return false
  return !stageItems(p).some((i) => {
    if (
      i.title.toLowerCase() === (exception || a.topic).toLowerCase() ||
      (exception && exceptionTopic(i.question) === exception) ||
      i.question.toLowerCase() === a.question.toLowerCase()
    )
      return true
    if (!i.question) return false
    const prev = words(i.question)
    const common = [...next].filter((w) => prev.has(w)).length
    return common >= 2 && common / Math.min(next.size, prev.size) >= 0.75
  })
}
