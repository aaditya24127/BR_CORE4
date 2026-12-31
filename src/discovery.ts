import { item, uid, type Item, type Project, type Mode } from './model'

import { extractRequest } from './extract'
import { addAgreed, agreed, kindOf, isPage } from './scope'
import { salesSubject, storeQuestions } from './store-discovery'
import { bakery, classSite, serviceBooking, trialForm } from './intake'
import { adapt } from './adaptive'
import { interpret } from './language'
const kinds: [RegExp, string][] = [
  [/wrestl|wwe|mfn night|concert|event\b|festival|ticketing|sell(?:ing)? tickets?/i, 'Events'],
  [
    /e[- ]?commerce|store\b|online shop|shopping cart|marketplace|\bsell(?:ing)? (?:things|products|items)\b/i,
    'E-Commerce',
  ],
  [/portfolio|showcase my work/i, 'Portfolio'],
  [/hospital|clinic|doctors?|patients?/i, 'Healthcare'],
  [/school|courses?|learning|lms\b/i, 'Learning'],
  [/hotel|booking|reservations?/i, 'Booking System'],
  [/travel|tourism/i, 'Travel'],
  [/restaurant|cafe|café/i, 'Restaurant'],
  [/dashboard/i, 'Dashboard'],
  [/mobile app|android|iphone/i, 'Mobile App'],
  [/web app|saas/i, 'Web App'],
  [/\b(?:web ?site|site)\b/i, 'Website'],
]
export const detect = (s: string) =>
  salesSubject(s) && !kinds[0][0].test(s)
    ? 'E-Commerce'
    : kinds.find(([r]) => r.test(interpret(s)))?.[1] || 'Other'

const counts = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
]
export function pageQuestion(items: Item[]) {
  const names = items.filter((i) => agreed(i) && isPage(i)).map((i) => i.detail)
  const count = items.find((i) => i.title === 'Page count')
  if (count && !agreed(count)) return ''
  const token = count?.detail.toLowerCase().split(/[- ]/)[0]
  const size = token === 'single' ? 1 : Number(token) || counts.indexOf(token || '')
  if (size > 0) {
    if (names.length === size || (size === 1 && !names.length)) return ''
    if (names.length > size)
      return 'The list contains more pages than the stated count. Which pages should be included at launch?'
    if (names.length)
      return (
        'Which other pages are needed to reach ' +
        size +
        ' pages, besides ' +
        names.join(', ').slice(0, 260) +
        '?'
      )
    return 'Which ' + size + ' pages should the website include?'
  }
  if (names.length >= 2 || items.some((i) => i.title === 'Required page')) return ''
  return names.length
    ? 'How many pages are needed in total, and which others besides ' +
        names.join(', ').slice(0, 260) +
        '?'
    : 'How many pages should the website have, and what are their names?'
}

export function missingContent(items: Item[]) {
  const supplied = items
    .filter(
      (i) =>
        agreed(i) &&
        ((i.title === 'Exclusion' &&
          /^no (?:logo|images?|photos?|branding|text|copy)\b/i.test(i.detail)) ||
          (kindOf(i) === 'Responsibilities' &&
            /:|\b(?:supply|supplies|supplied|provide[ds]?|send|sent|write|written|create[ds]?|prepare[ds]?|deliver(?:ed)?|source[ds]?|share[ds]?|responsible for|handle[ds]?|own(?:s|ed)?)\b/i.test(
              i.detail,
            ))),
    )
    .map((i) => i.detail)
    .join('\n')
  if (
    /\b(?:all (?:of )?(?:the )?(?:website |site )?content|content (?:will be |is )?(?:provided|supplied|prepared|handled|written) by|(?:provide|supply|send|write|create|prepare|deliver|supplies|provides) (?:the )?(?:website |site )?content)\b/i.test(
      supplied,
    )
  )
    return ''
  const missing = [
    !/\b(?:text|copy|writing|articles?|descriptions?|written content)\b/i.test(supplied) && 'text',
    !/\b(?:photos?|photographs?|photography|images?|pictures?|visuals?|graphics?)\b/i.test(supplied) &&
      'images',
    !/\b(?:logos?|brand|branding)\b/i.test(supplied) && 'branding',
  ].filter(Boolean) as string[]
  return new Intl.ListFormat('en-GB').format(missing)
}
const designs = [
  'Clean and minimal',
  'Bold and energetic',
  'Classic and professional',
  'Playful and colourful',
]
export function discover(
  request: string,
  mode: Mode = 'BR Assisted',
  category = detect(request),
): Project {
  if (category === 'Website' && detect(request) === 'E-Commerce') category = 'E-Commerce'
  const sales = category === 'E-Commerce' && salesSubject(request)
  const { items, negated } = extractRequest(request)
  const meaning = interpret(request)
  const typo = /\b(?:websit|webiste|webstie|websiet|websyt|websait|webste)\b/i.exec(request)
  if (typo && !items.some((i) => i.title === 'Website'))
    items.push(
      item('Website', {
        id: 'website-word',
        kind: 'Deliverables',
        status: 'Unclear',
        detail: 'Check the intended project type.',
        source: 'Request',
        quote: typo[0],
        priority: 'Critical',
        question: 'Did you mean a website when you wrote “' + typo[0] + '”?',
        options: ['Website', 'Web app', 'Mobile app', 'Landing page'],
      }),
    )
  const excludedPayment = /\b(?:online )?payments? (?:nahi|nhi|nahin)\b/i.exec(request)
  if (excludedPayment) {
    negated.add('Online payments')
    if (!items.some((i) => i.title === 'Online payments' && i.kind === 'Constraints'))
      items.push(
        item('Online payments', {
          kind: 'Constraints',
          source: 'Request',
          status: 'Confirmed',
          approval: 'Evidence',
          quote: excludedPayment[0],
          detail: excludedPayment[0],
        }),
      )
  }
  function ask(
    id: string,
    title: string,
    question: string,
    options: string[] = [],
    suggestion = '',
    multi = false,
    priority: Item['priority'] = 'Important',
    quote = '',
    reason = '',
  ) {
    if (items.some((i) => i.title === title)) return
    items.push(
      item(title, {
        id,
        question,
        options,
        suggestion,
        multi,
        priority,
        quote,
        ...(quote ? { source: 'Request', status: 'Unclear', detail: reason } : {}),
      }),
    )
  }
  if (/mfn/i.test(request))
    ask(
      'meaning',
      'MFN Night',
      'What exactly is MFN Night?',
      [
        'A wrestling event I organise',
        'A fan-made show',
        'A virtual tournament',
        'A private competition',
      ],
      '',
      false,
      'Critical',
      request.match(/mfn(?: night)?/i)![0],
      'The name alone doesn’t explain the event.',
    )
  const wrestling = /wrestl|wwe|mfn night/i.test(request),
    event = category === 'Events',
    store = category === 'E-Commerce',
    health = category === 'Healthcare',
    portfolio = category === 'Portfolio'
  const preset: Record<string, [string, string[]]> = {
    Events: [
      'What should visitors do on the event site?',
      wrestling
        ? ['Explore matches', 'Meet the roster', 'View event details', 'Make predictions']
        : ['View the programme', 'Meet the speakers', 'Find the venue', 'Register interest'],
    ],
    'E-Commerce': [
      'What products will you sell?',
      ['Physical products', 'Digital downloads', 'Subscriptions', 'Services'],
    ],
    Healthcare: [
      'What should patients be able to do?',
      ['Find doctors', 'Book appointments', 'Browse services', 'Contact the clinic'],
    ],
    Portfolio: [
      'Which work should your portfolio showcase?',
      ['Design projects', 'Development work', 'Photography', 'Case studies'],
    ],
    Learning: [
      'How should students access courses?',
      ['Open lessons', 'Enrolled classes', 'Paid subscriptions', 'Live sessions'],
    ],
    'Booking System': [
      'What should visitors reserve?',
      ['Rooms', 'Appointments', 'Tables', 'Activities'],
    ],
    Travel: [
      'What should travellers discover?',
      ['Destinations', 'Tour packages', 'Itineraries', 'Travel guides'],
    ],
    Restaurant: [
      'What should diners do first?',
      ['Explore the menu', 'Book a table', 'Order online', 'Find the restaurant'],
    ],
    Dashboard: [
      'Which data should the dashboard show?',
      ['Sales', 'Operations', 'User activity', 'Financial reports'],
    ],
  }
  if (!items.length && !sales)
    ask(
      'type',
      'Project type',
      'What kind of project would you like to plan?',
      ['Website', 'Web app', 'Mobile app', 'Other software'],
      '',
      false,
      'Critical',
    )
  const [goal, opts] = preset[category] || [
    'What is the main goal of this project?',
    ['Showcase products', 'Generate leads', 'Share information', 'Offer a service'],
  ]
  if (sales && !items.some((i) => i.title === 'Goal'))
    items.push(
      item('Goal', {
        id: 'salePurpose',
        status: 'Confirmed',
        approval: 'Evidence',
        source: 'Request',
        quote: sales,
        detail: sales,
      }),
    )
  const chat =
    !store &&
    !negated.has('Integrations') &&
    !/\bno WhatsApp/i.test(meaning) &&
    (items.some((i) => agreed(i) && i.kind === 'Features' && /\bWhatsApp\b/i.test(i.detail)) ||
      (/\bWhatsApp\b/i.test(meaning) && !/WhatsApp/i.test(request)))
  if (chat) {
    if (!/WhatsApp only/i.test(request))
      ask(
        'chat-path',
        'Enquiry method',
        'Should customers go straight to WhatsApp or do something on the website first?',
        [
          'WhatsApp only',
          'Fill in an enquiry form first',
          'Choose items before opening WhatsApp',
          'Offer WhatsApp and email',
        ],
        '',
        false,
        'Critical',
      )
    ask(
      'chat-details',
      'Enquiry details',
      'What should customers include in their WhatsApp message?',
      ['What they want', 'Quantity', 'Preferred date', 'A photo or reference'],
      '',
      true,
      'Critical',
    )
  }
  const classes = classSite(meaning)
  const checkoutPhrase = /\b(?:smooth|easy|fast|simple|seamless|quick|frictionless) checkout\b/i.exec(
    request,
  )?.[0]
  if (store && checkoutPhrase && !negated.has('Checkout')) {
    ask(
      'checkout-experience',
      'Checkout experience',
      'What would make a “' + checkoutPhrase + '” for your customers?',
      [
        'One short page',
        'Show the full cost before payment',
        'Autofill delivery details',
        'Keep the basket if payment fails',
      ],
      '',
      true,
      'Critical',
      checkoutPhrase,
      'The checkout is requested, but the expected experience is unclear.',
    )
  }
  const trial = classes && trialForm(items)
  if (classes) {
    const timing = /\b(?:something for )?class (?:timings|times|schedule|timetable)\b/i.exec(
      request,
    )?.[0]
    if (!/\b(?:no|without) (?:a )?(?:class )?(?:times|timings|schedule|timetable)\b/i.test(request))
      ask(
        'class-times',
        'Class timetable',
        'How should visitors find a suitable class?',
        ['Weekly timetable', 'Filter by age group', 'Filter by level', 'Show available trial places'],
        '',
        true,
        'Critical',
        timing || '',
        'The timetable format is undecided.',
      )
    if (trial)
      ask(
        'trial-fields',
        'Trial request details',
        'What information should the trial request form collect?',
        ['Contact name', 'Email address', 'Age group', 'Preferred class'],
        '',
        true,
        'Critical',
      )
  }
  const booking = serviceBooking(meaning) && !store && !negated.has('Bookings')
  if (booking) {
    const methods = [
      [/\b(?:call to book|phone bookings? only|book(?:ing)? by phone only)\b/i, 'Call to book'],
      [
        /\b(?:staff approval (?:required|only)|(?:staff|we) must (?:approve|confirm) (?:each |all )?(?:appointment|request|booking)s?)\b/i,
        'Request a time for staff approval',
      ],
      [
        /\b(?:book (?:a time )?instantly|instant booking|automatically confirm (?:all )?(?:appointments|bookings))\b/i,
        'Book an available time instantly',
      ],
    ] as const
    const matches = methods.flatMap(([r, choice]) => {
      const match = r.exec(request)
      if (
        !match ||
        /\b(?:not|without|no|maybe|might|or|avoid|don't|don’t)\b/i.test(
          request
            .slice(0, match.index)
            .split(/[.!?\n]/)
            .pop() || '',
        ) ||
        /^\s+(?:or|if|maybe)\b|^\?/i.test(request.slice(match.index + match[0].length))
      )
        return []
      return [{ choice, quote: match[0] }]
    })
    if (matches.length === 1) {
      const { choice, quote } = matches[0]
      items.push(
        item('Appointment confirmation', {
          id: 'booking-path',
          source: 'Request',
          status: 'Confirmed',
          kind: 'Features',
          approval: 'Evidence',
          priority: 'Critical',
          detail: choice,
          quote,
        }),
      )
    } else
      ask(
        'booking-path',
        'Appointment confirmation',
        'How should a customer book a time?',
        [
          'Request a time for staff approval',
          'Book an available time instantly',
          'Call to book',
          'Use another booking service',
        ],
        '',
        false,
        'Critical',
      )
    if (
      !negated.has('Online payments') &&
      !items.some((i) => i.title === 'Online payments' && agreed(i))
    )
      ask(
        'booking-fee',
        'Booking payment',
        'When should customers pay for their visit?',
        ['Pay at the visit', 'Deposit online', 'Pay in full online', 'No charge'],
        '',
        false,
        'Critical',
      )
  }
  if (!sales && !chat && !trial && !booking) ask('goal', 'Goal', goal, opts, opts[0], true, 'Critical')
  if (event && !negated.has('Ticketing'))
    ask(
      'tickets',
      'Ticketing',
      'Should the site handle tickets?',
      ['No ticketing', 'Free registration', 'Sell tickets', 'Link to another site'],
      '',
      false,
      'Critical',
    )
  if (/wwe/i.test(request))
    ask(
      'rights',
      'Brand permissions',
      'What is your relationship with WWE?',
      ['Authorised event', 'Independent organiser', 'Unofficial fan project', 'Personal project'],
      '',
      false,
      'Critical',
    )
  if (store && !sales && !negated.has('Login'))
    ask(
      'account',
      'Customer accounts',
      'How should customers check out?',
      ['Guest only', 'Optional account', 'Account required', 'Enquiry only'],
      'Optional account',
      false,
      'Critical',
    )
  if (!sales && (store || items.some((i) => i.title === 'Online payments' && i.status === 'Confirmed')))
    if (!negated.has('Online payments'))
      ask(
        'payments',
        'Payment methods',
        'Which payment methods should be supported?',
        ['Cards', 'UPI', 'Bank transfer', 'Cash on delivery'],
        '',
        true,
      )
  if (health)
    ask(
      'doctors',
      'Doctor profiles',
      'Which details belong on each doctor profile?',
      ['Specialty', 'Availability', 'Languages', 'Qualifications'],
      'Specialty',
      true,
    )
  if (portfolio)
    ask(
      'contact',
      'Enquiries',
      'How should potential clients reach you?',
      ['Contact form', 'Email link', 'Social links', 'Booking calendar'],
      'Email link',
    )
  ask(
    'audience',
    'Target audience',
    classes
      ? 'Who needs to find a class on this site?'
      : 'Who will use the ' +
          (category === 'Other'
            ? 'project'
            : /^(Website|Web App|Mobile App|Dashboard|Booking System)$/.test(category)
              ? category.toLowerCase()
              : category.toLowerCase() + ' site') +
          '?',
    [
      classes
        ? 'Parents and carers'
        : wrestling
          ? 'Wrestling fans'
          : event
            ? 'Attendees'
            : health
              ? 'Patients'
              : portfolio
                ? 'Potential clients'
                : 'Individual customers',
      'Businesses',
      'Members',
      'General public',
    ],
    '',
    false,
    category === 'Website' && !classes ? 'Important' : 'Critical',
  )
  const pagePrompt = pageQuestion(items)
  if (pagePrompt && !['Mobile App', 'Dashboard', 'Web App'].includes(category)) {
    const vaguePages = /\b(?:a few|some|several|a handful of|a couple of) pages\b/i.exec(request)?.[0]
    ask(
      'pages',
      'Required pages',
      vaguePages
        ? 'You mentioned “' + vaguePages + '”. How many pages should there be and what are their names?'
        : pagePrompt,
      [],
      '',
      false,
      'Critical',
      vaguePages || '',
      'The number and names of pages are undecided.',
    )
  }

  const outcomes = items
    .filter((i) => agreed(i) && ['Feature behaviour', 'Definition of completion'].includes(i.title))
    .map((i) => i.detail)
    .join('\n')
  const form = items.find((i) => agreed(i) && i.kind === 'Features' && /\bforms?$/i.test(i.quote))
  if (
    form &&
    !/\b(?:forms?|submi\w+|enquir\w+|inquir\w+|it (?:should|must|will) (?:send|email|redirect|notify))\b/i.test(
      outcomes,
    )
  )
    ask(
      'behaviour',
      'Form behaviour',
      'What should happen after someone submits the ' + form.quote.slice(0, 200) + '?',
      ['Email the team', 'Save the enquiry', 'Send a confirmation', 'Show a thank-you message'],
      '',
      true,
      'Critical',
    )
  else if (
    !items.some((i) => i.kind === 'Features' && agreed(i)) &&
    !preset[category] &&
    !sales &&
    !classes &&
    !booking &&
    !chat
  )
    ask(
      'features',
      'Required features',
      category === 'Mobile App' || category === 'Web App'
        ? 'What must people be able to do in the app?'
        : 'What must visitors be able to do on the site?',
      ['Browse products or services', 'Send an enquiry', 'Make a booking', 'Buy online'],
      '',
      true,
      'Critical',
    )
  const content = missingContent(items)
  if (content)
    ask(
      'content',
      'Content responsibility',
      'Who will supply the ' + content + '?',
      [
        'The client will supply the ' + content,
        'The developer will supply the ' + content,
        'The content team will supply the ' + content,
        'An external agency will supply the ' + content,
      ],
      '',
      false,
      'Critical',
    )
  ask(
    'complete',
    'Definition of completion',
    booking
      ? 'How will you check that a customer and your staff both know when a visit is confirmed?'
      : trial
        ? 'What must work from choosing a class to sending the trial request?'
        : chat
          ? 'What should you be able to do on your phone to check the WhatsApp enquiry works?'
          : 'What must work or be delivered before you accept the project as complete?',
    [],
    '',
    false,
    'Critical',
  )
  let styleSpecified = false
  const milestone =
    /\b(?:before|by|for) (?:the )?(?:(?:next|new|upcoming|start of the|end of the) )?(?:term|semester|school year|holiday season|grand opening)\b/i.exec(
      request,
    )?.[0]
  if (milestone)
    ask(
      'date',
      'Timeline',
      'What launch date would meet “' + milestone + '”?',
      [],
      '',
      false,
      'Critical',
      milestone,
      'The milestone has no calendar date.',
    )
  const dateOpen =
    /\b(?:no (?:fixed |set )?(?:date|deadline)|(?:haven['’]t|have not|not yet) (?:picked|set|decided|chosen) (?:a |the )?(?:date|deadline))\b/i.test(
      request,
    )
  for (const m of request.matchAll(
    /\b(modern|fresh(?= (?:responsive |new )?(?:website|site|look|design))|simple|clean|professional|user[- ]friendly|fast|quickly|asap|soon|jaldi|jldi|premium|easy|quick|beautiful|reasonable|cheap|affordable)\b/gi,
  )) {
    const word = m[0]
    if (checkoutPhrase && store && /^ checkout\b/i.test(request.slice(m.index + word.length))) continue
    const timing = /^(?:asap|soon|quickly|jaldi|jldi)$/i.test(word)
    const speed = /^fast$/i.test(word)
    const style = /^(?:modern|fresh|clean|professional|beautiful|premium)$/i.test(word)
    const topic = timing ? 'Timeline' : style && !styleSpecified ? 'Design style' : '“' + word + '”'
    styleSpecified ||= style
    const key = 'vague-' + word.toLowerCase()
    const simpleBooking = booking && /^simple$/i.test(word)
    ask(
      key,
      topic,
      timing
        ? dateOpen
          ? 'You mentioned “' +
            word +
            '” without a date. Is there a week to aim for, or should we leave it open?'
          : 'What exact launch date does “' + word + '” mean?'
        : speed
          ? 'What measurable speed would count as fast?'
          : style
            ? 'What does “' + word + '” look like to you? Can you share a reference website?'
            : 'What does “' + word + '” mean for this project?',
      simpleBooking
        ? ['No sign-up', 'One short form', 'One page', 'Only essential services']
        : style
          ? designs
          : [],
      '',
      simpleBooking,
      (timing && !dateOpen) || simpleBooking ? 'Critical' : 'Important',
      word,
      timing
        ? 'The request does not specify a launch date.'
        : style
          ? 'A visual reference would clarify the style.'
          : 'This needs a specific target or an example.',
    )
  }
  ask('date', 'Timeline', 'What is the target launch date?', [], '', false, 'Critical')
  const sections = wrestling
    ? [
        'Hero banner',
        'Event countdown',
        'Featured main event',
        'Match cards',
        'Wrestler roster',
        'Championship titles',
        'Event schedule',
        'Fan predictions',
        'Results and highlights',
        'Sponsors',
        'FAQs',
        'Footer and social links',
      ]
    : event
      ? ['Hero banner', 'Event countdown', 'Event schedule', 'Venue', 'Lineup', 'FAQs']
      : [
          'Hero banner',
          store
            ? 'Product grid'
            : health
              ? 'Doctor profiles'
              : booking
                ? 'Appointments'
                : classes
                  ? 'Class timetable'
                  : bakery(request)
                    ? 'Gallery'
                    : 'Featured work',
          'About',
          'Services',
          'Testimonials',
          'Contact',
          'FAQs',
          'Footer',
        ]
  ask(
    'sections',
    'Sections',
    'Which sections would you like?',
    sections,
    wrestling
      ? 'Hero banner, Event countdown, Match cards, Wrestler roster'
      : event
        ? 'Hero banner, Event schedule, Venue'
        : 'Hero banner, About, Contact',
    true,
  )
  if (!styleSpecified)
    ask(
      'style',
      'Design style',
      'Which visual direction feels right?',
      wrestling ? ['Cinematic arena', 'Championship gold', 'Underground', 'Modern sports'] : designs,
      wrestling ? 'Cinematic arena' : designs[0],
    )
  ask('budget', 'Budget', 'What budget and currency should we plan for?')
  const name = sales
    ? (sales[0].toUpperCase() + sales.slice(1)).replace(/(shirts)$/i, (s) => s.slice(0, -1)) + ' store'
    : booking
      ? /\bsalon\b/i.test(meaning)
        ? 'Salon Website'
        : 'Appointments Website'
      : classes
        ? /\bdance\b/i.test(request)
          ? 'Dance Studio Website'
          : 'Classes Website'
        : bakery(request) && category === 'Website'
          ? 'Bakery Website'
          : /mfn night/i.test(request)
            ? 'MFN Night'
            : category === 'Other'
              ? request.trim().slice(0, 48)
              : category +
                (['Portfolio', 'Events', 'Healthcare', 'E-Commerce', 'Travel', 'Restaurant'].includes(
                  category,
                )
                  ? ' Website'
                  : ' Project')
  return adapt({
    id: uid(),
    request,
    name,
    mode,
    category,
    items: (sales ? storeQuestions(items, request) : items).map((i) => ({
      ...i,
      kind: kindOf(i),
      skipped: mode === 'Let BR Decide' && i.status !== 'Confirmed',
    })),
    tasks: addAgreed([], items),
    notes: [],
    updated: Date.now(),
    revision: 0,
    archived: false,
    manual: null,
    base: null,
    pages: [],
    assets: [],
    decisions: [],
    snapshots: [],
    shares: [],
  })
}
