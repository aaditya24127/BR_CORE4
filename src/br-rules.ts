import {
  alphabet,
  checkOptions,
  conflicts,
  editActions,
  finishInference,
  type InferenceInput,
  type SuggestionInput,
} from './br.ts'

const provider = 'BR built-in rules' as const

const journeys = [
  [
    /salon|haircut|appointment|book(ing)?s?\b|reservations?/i,
    'Schedule changes',
    'How should customers change a booking they already made?',
    'Show how to contact the team to move or cancel an appointment.',
  ],
  [
    /bakery|cakes?|catering/i,
    'Order availability',
    'What should happen if the requested date is full?',
    'Offer the next available date before accepting the order.',
  ],
  [
    /sell|store|shop|products?|orders?/i,
    'Unavailable products',
    'What should visitors see when a product is out of stock?',
    'Mark it unavailable and show similar items that are in stock.',
  ],
  [
    /course|class|tutor|school/i,
    'Class capacity',
    'What should happen when a class fills up?',
    'Show the next available class and explain how to register interest.',
  ],
  [
    /event|concert|wrestling|festival/i,
    'Schedule updates',
    'Where should visitors check for a last-minute schedule change?',
    'Show the updated time on the event page and highlight what changed.',
  ],
  [
    /portfolio|contact|enquir|inquir|leads?/i,
    'Enquiry delivery',
    'How should visitors know their enquiry was received?',
    'Show a receipt after submission and offer a way to retry if it fails.',
  ],
] as const

function rank(input: SuggestionInput, options: string[]) {
  const c = input.context
  const facts = [c.followUps, c.confirmed, c.technical, c.request, c.category].map((s) =>
    s.toLowerCase(),
  )
  const current = 'current' in input ? input.current : ''
  return options
    .flatMap((option, i) => {
      if (conflicts(option, c) || c.excluded.toLowerCase().split(' | ').includes(option.toLowerCase()))
        return []
      const words =
        option
          .toLowerCase()
          .match(/[a-z]{3,}/g)
          ?.filter((w) => !['the', 'and', 'for', 'with', 'from', 'website', 'only'].includes(w)) || []
      let score = option === current ? -5 : 0
      for (const [j, fact] of facts.entries()) {
        if (!fact) continue
        for (const word of words) if (fact.includes(word)) score += 5 - j
        if (fact.includes(option.toLowerCase())) score += 10
        if (
          /salon|haircut|appointment|booking|reservation/.test(fact) &&
          /book|appointment|reserv|schedule/i.test(option)
        )
          score += 6
        if (/sell|store|shop|product/.test(fact) && /sell|products|catalog|shopping/i.test(option))
          score += 6
        if (/no login|guest only|no account/.test(fact) && /guest/i.test(option)) score += 15
      }
      return [{ code: alphabet[i], score }]
    })
    .sort((a, b) => b.score - a.score)
}

// Only offer a recommendation. Approval and edits remain in the client.
export function builtIn(input: InferenceInput, lastResort = false) {
  if (!('task' in input)) {
    const journey = journeys.find(
      ([pattern, topic]) => pattern.test(input.request) && !input.answers.includes(topic),
    )
    if (!journey && !lastResort) return
    const quote = journey ? input.request.match(journey[0])?.[0] || '' : ''
    return finishInference(
      {
        topic: journey?.[1] || 'Visitor support',
        question:
          journey?.[2] || 'How should visitors get help if they cannot complete the main action?',
        suggestion:
          journey?.[3] || 'Give clear recovery steps and a contact option where visitors get stuck.',
        quote,
        evidence: quote ? [quote] : [],
      },
      input,
      provider,
    )
  }
  let options: string[] = []
  if (input.task === 'pick') {
    const ranked = rank(input, input.options)
    if (!ranked.length || (!lastResort && ranked[0].score <= 0 && ranked.length > 1)) return
    options = ranked
      .filter((r, i) => i === 0 || (input.multi && r.score > 0 && r.score >= ranked[0].score * 0.6))
      .slice(0, 5)
      .map((r) => r.code)
  } else if (input.task === 'plan') {
    for (const t of input.topics) {
      const choice = rank(input, t.options)[0]
      if (!choice) return
      options.push(choice.code)
    }
  } else if (input.task === 'edit') {
    const text = input.instruction
      .toLowerCase()
      .replace(/\bround\b/g, 'rounded')
      .replace(/\bbutton\b/g, 'buttons')
    if (/\b(no|don't|remove|without|avoid)\b/.test(text)) return
    options = editActions
      .filter(
        (a) =>
          a !== 'No change' &&
          (!a.startsWith('add ') || /\b(add|include|insert|create)\b/.test(text)) &&
          a
            .toLowerCase()
            .split(' ')
            .filter((w) => w.length > 2 && !['the', 'use', 'add', 'make'].includes(w))
            .every((w) => text.includes(w)),
      )
      .slice(0, 4)
    if (!options.length && lastResort) options = ['No change']
  } else if (input.task === 'answer') {
    const q = input.question
    if (/cancel|reschedule|change.*appointment/i.test(q))
      options = [
        'Let customers contact the team to change a booking and confirm the revised time before releasing the old slot.',
      ]
    else if (/security|privacy|protect/i.test(q))
      options = [
        'Collect only the details needed for this request and restrict access to the staff handling it.',
      ]
    else if (/performance|how fast/i.test(q))
      options = [
        'Compress images and test the main journey on a phone with a slow connection before launch.',
      ]
    else if (/accessib|mobile/i.test(q))
      options = [
        'Make the main action easy to reach on a phone and test it with a keyboard and a screen reader.',
      ]
  } else if (input.task === 'copy' && !input.direction) {
    const brand = (input.brand || input.context.name).slice(0, 70)
    if (/button|link/i.test(input.field)) options = ['Explore options', 'Learn more', 'Get in touch']
    else if (/title|heading/i.test(input.field))
      options = ['Explore ' + brand, 'Discover ' + brand, 'Welcome to ' + brand]
  }
  if (options.length) return { provider, options: checkOptions({ options }, input) }
}
