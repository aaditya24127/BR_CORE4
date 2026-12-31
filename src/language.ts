import type { Project } from './model'

// Match intent on a separate string. Evidence always comes from the untouched input.
export function interpret(text: string) {
  const substitutions: [RegExp, string][] = [
    [/\b(?:websit|webiste|webstie|websiet|websyt|websait|webste)\b/gi, 'website'],
    [/\b(?:saloon|salon|sallon|parlour|parlor)\b/gi, 'salon'],
    [/\b(?:apointment|appointmnt|appoinment|appointment)\b/gi, 'appointment'],
    [/\b(?:buk|bookin|bookng|booking|book kar(?:na|ni|ne|wana)?)\b/gi, 'booking'],
    [/\b(?:whats ?ap+|watsapp|whatsaap)\b/gi, 'WhatsApp'],
    [/\b(?:dukaan|dukan|onlain shop|onl[iy]ne stor)\b/gi, 'online store'],
    [/\b(?:bekary|bakry|bekery)\b/gi, 'bakery'],
    [/\b(?:paise|paisa|paymnt|pament)\b/gi, 'payment'],
    [/\b(?:nahi|nhi|nahin|mat chahiye)\b/gi, 'no'],
    [/\b(?:jaldi|jldi|jaldi se)\b/gi, 'soon'],
    [/\b(?:chahiye|chaiye|chahie|banana hai|banani hai)\b/gi, 'needed'],
    [/\b(?:mujhe|mere liye|hume|mujko)\b/gi, 'I want'],
    [/\bhair ?cut\b/gi, 'haircut'],
  ]
  return substitutions
    .reduce((s, [r, t]) => s.replace(r, t), text)
    .replace(
      /\b(online payments?|payments?|login|bookings?|tickets?|delivery|appointments?)\s+(?:is )?no\b/gi,
      'no $1',
    )
}

export function guidance(p: Project) {
  if (p.guidance) return p.guidance
  const s = [p.request, ...p.notes].join(' ')
  if (
    /\b(?:no idea|beginner|first (?:site|website)|non[- ]technical|don['’]?t (?:understand|know)|new to (?:web|this)|pata nahi|nahi pata|nhi pata)\b/i.test(
      s,
    )
  )
    return 'Simple'
  if (
    /\b(?:api|webhooks?|crm|oauth|responsive|database|checkout|backend|frontend|breakpoints?|accessibility|wordpress)\b/i.test(
      s,
    )
  )
    return 'Detailed'
  return 'Simple'
}

export const unknownAnswer = (text: string) =>
  /^(?:i(?:'m| am)? )?(?:not sure|unsure|don't know|don’t know|dont know|no idea|idk|tbd|tbc|to be (?:decided|confirmed)|pata nahi|pata nhi|nahi pata|skip|you decide|let br (?:decide|select))[.!? ]*$/i.test(
    text.trim(),
  )

export function intent(p: Project) {
  return interpret(
    [
      p.request,
      ...p.items
        .filter((i) => i.approval === 'Approved' && i.status === 'Confirmed')
        .map((i) => i.answer),
    ].join('\n'),
  )
}
