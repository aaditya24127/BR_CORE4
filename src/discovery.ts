import { item, uid, type Item, type Project, type Mode } from './model'

import { salesSubject, storeQuestions } from './store-discovery'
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
  [/website|web site/i, 'Website'],
]
export const detect = (s: string) =>
  salesSubject(s) && !kinds[0][0].test(s) ? 'E-Commerce' : kinds.find(([r]) => r.test(s))?.[1] || 'Other'

const terms: [string, RegExp, boolean?][] = [
  [
    'Website',
    /\b(?:(?:e[- ]?commerce|portfolio|business|hospital|school|event|restaurant|travel|hotel|wwe) )?(?:web ?site|site)\b/i,
    true,
  ],
  ['Online store', /\b(?:online store|online shop|e-?commerce|marketplace)\b/i, true],
  [
    'Application',
    /\b(?:web app(?:lication)?|mobile app(?:lication)?|dashboard|portal|android app|iOS app|app)\b/i,
    true,
  ],
  [
    'Project context',
    /\b(?:MFN Night|wrestling|WWE|clinic|fitness|restaurant|portfolio|hospital|learning platform|school|travel agency|hotel)\b/i,
  ],
  ['Home page', /\bhome ?page\b/i, true],
  ['About page', /\babout (?:us|page)\b/i, true],
  ['Contact form', /\b(?:contact (?:page with a )?form|lead capture form)\b/i, true],
  ['Contact page', /\bcontact page\b/i, true],
  ['Products', /\bproducts?\/services?|product (?:catalog(?:ue)?|listings?|pages?|grid)\b/i, true],
  ['Online payments', /\b(?:(?:online|card|digital|secure|stripe|upi) )?payments?\b/i, true],
  ['Shopping cart', /\b(?:shopping )?cart\b/i, true],
  ['Checkout', /\b(?:guest )?checkout\b/i, true],
  ['Bookings', /\b(?:appointment booking|book appointments|bookings?|reservations?)\b/i, true],
  ['Responsive design', /\b(?:mobile[- ]friendly|responsive(?: design)?)\b/i, true],
  ['Ticketing', /\b(?:ticket (?:sales|booking)|ticketing|sell tickets|tickets?)\b/i, true],
  ['Order tracking', /\border tracking\b/i, true],
  ['User progress', /\bprogress tracking\b/i, true],
  ['Certificates', /\bcertificates?\b/i, true],
  ['Doctor profiles', /\bdoctor profiles?\b/i, true],
  ['Login', /\b(?:log[ -]?in|sign[ -]?in|user accounts?)\b/i, true],
  ['Gallery', /\b(?:photo |project |image )?gallery\b/i, true],
  ['Blog', /\bblog\b/i, true],
  ['Administration', /\badmin (?:panel|dashboard)\b/i, true],
  ['Search', /\bsearch(?: bar)?\b/i, true],
  ['Match cards', /\bmatch cards?\b/i, true],
  ['Roster', /\b(?:wrestler )?roster\b/i, true],
  ['Page count', /\b(?:\d+|one|two|three|four|five|six|single|multi)[- ]pages?\b/i],
  [
    'Budget',
    /(?:[$₹£€]\s?\d+(?:[.,]\d+)*[kKmM]?|\b(?:INR|USD|Rs\.?)\s*[\d,.]+(?:k| lakh)?|\b[\d,.]+(?:k)? (?:dollars|rupees|USD|INR))\b/i,
  ],
  [
    'Timeline',
    /\b(?:\d+(?:\s*[-–]\s*\d+)?\s*(?:days?|weeks?|months?)|\d{4}-\d\d-\d\d|(?:\d{1,2} )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (?:\d{1,2},? )?\d{4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2})\b/i,
  ],
  [
    'Content responsibility',
    /\b(?:we|i|client|developer|you)(?: will|'ll| shall| to) (?:provide|supply|write|send|prepare) [^.!?\n]{2,100}/i,
  ],
  [
    'Goal',
    /\b(?:generate leads|showcase (?:our|my) (?:products|work)|sell(?:ing)? [\w -]{2,30}|promote [\w -]{2,30})\b/i,
  ],
  ['Target audience', /\b(?:target audience(?: is|:)|aimed at|designed for|targeting) [^.,!?\n]{2,80}/i],
]
const scope = ['Single page', 'Multi-page website', 'Interactive platform', 'Mobile-first experience']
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
  const items: Item[] = []
  const tasks: Project['tasks'] = []
  const negated = new Set<string>()
  for (const [title, re, deliver] of terms) {
    const m = re.exec(request)
    if (!m || items.some((i) => i.status === 'Confirmed' && i.quote.includes(m[0]) && i.quote !== m[0]))
      continue
    const before =
      request
        .slice(0, m.index)
        .split(/[.!?\n;]/)
        .pop() || ''
    const after = request.slice(m.index + m[0].length)
    const no =
      /\b(no|not|without|exclude|skip|avoid|don't|do not|never|doesn't)\b[^,;]{0,45}$/i.test(before) ||
      /^\s+(?:is )?not (?:needed|required|wanted)/i.test(after)
    // Prices and event dates may be unrelated to a build budget or deadline.
    if (
      title === 'Budget' &&
      !/budget|spend|cost limit|price cap|project cost/i.test(before + ' ' + after.slice(0, 18))
    ) {
      continue
    }
    if (
      title === 'Timeline' &&
      !/deadline|launch|due|deliver|time *line|complete|finish|ready|within|by\s*$/i.test(
        before + ' ' + after.slice(0, 16),
      ) &&
      !/\bby\s*$/i.test(before)
    ) {
      continue
    }
    const repeated = re.test(after)
    const disputed =
      repeated && /\b(no|not|without|exclude|skip|avoid|don't|never)\b/i.test(after.slice(0, 180))
    const uncertain =
      disputed ||
      /\b(maybe|could|might|optional|possibly|if possible|around|roughly|about(?! (?:us|page))|approximately|hope|hoping|unsure|whether|consider)\b/i.test(
        before,
      ) ||
      /^[^.!?\n]{0,50}\?/.test(after) ||
      /^\s*(?:is )?(?:optional|maybe|if possible|or )/i.test(after)
    const conflict =
      disputed ||
      (title === 'Login' &&
        /\b(no|without) (?:a )?(?:login|accounts?).*(?:order history|must log in|require login)/is.test(
          request,
        ))
    const quote =
      no || uncertain || conflict
        ? (before.slice(-160) + m[0] + after.split(/[.!?\n;]/)[0].slice(0, 160)).trim()
        : m[0]
    if (no) negated.add(title)
    const open = conflict || uncertain || no
    const row = item(title, {
      status: open ? 'Unclear' : 'Confirmed',
      source: 'Request',
      quote,
      detail: open
        ? conflict
          ? 'These requirements may conflict.'
          : no
            ? 'Verify this exclusion.'
            : 'The wording is tentative.'
        : quote,
      approval: open ? 'Open' : 'Evidence',
      question: open ? 'What is the final decision on ' + title.toLowerCase() + '?' : '',
      priority: 'Critical',
    })
    items.push(row)
    if (deliver && !open) tasks.push({ id: uid(), title: quote, done: false, link: row.id })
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
  if (!sales) ask('goal', 'Goal', goal, opts, opts[0], true, 'Critical')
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
    'Who will use the ' + (category === 'Other' ? 'project' : category.toLowerCase() + ' site') + '?',
    [
      wrestling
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
    'Critical',
  )
  for (const m of request.matchAll(
    /\b(modern|simple|clean|professional|user[- ]friendly|fast|quickly|asap|soon|premium|easy|quick|beautiful|reasonable|cheap|affordable)\b/gi,
  )) {
    const word = m[0]
    const timing = /asap|soon|quickly/i.test(word)
    const speed = /^fast$/i.test(word)
    const key = 'vague-' + word.toLowerCase()
    ask(
      key,
      '“' + word + '”',
      timing
        ? 'What exact launch date does “' + word + '” mean?'
        : speed
          ? 'What measurable speed would count as fast?'
          : 'What does “' + word + '” mean for this project?',
      timing || speed ? [] : designs,
      '',
      false,
      timing ? 'Critical' : 'Important',
      word,
      'This needs a specific target or an example.',
    )
  }
  if (!items.some((i) => i.title === 'Page count'))
    ask(
      'scope',
      'Website scope',
      'What scale of experience do you need?',
      scope,
      event || portfolio ? scope[0] : scope[1],
    )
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
          store ? 'Product grid' : health ? 'Doctor profiles' : 'Featured work',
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
  ask(
    'style',
    'Design style',
    'Which visual direction feels right?',
    wrestling ? ['Cinematic arena', 'Championship gold', 'Underground', 'Modern sports'] : designs,
    wrestling ? 'Cinematic arena' : designs[0],
  )
  ask('content', 'Content responsibility', 'Who supplies the text, images and branding?', [
    'I will',
    'The developer',
    'A content team',
    'Shared responsibility',
  ])
  if (!items.some((i) => i.id === 'vague-asap')) ask('date', 'Timeline', 'When should this launch?')
  ask('budget', 'Budget', 'What budget and currency should we plan for?')
  ask(
    'complete',
    'Definition of completion',
    'What will you check before accepting the project?',
    [],
    '',
    false,
    'Optional',
  )
  const name = sales
    ? sales[0].toUpperCase() + sales.slice(1) + ' store'
    : /mfn night/i.test(request)
      ? 'MFN Night'
      : category === 'Other'
        ? request.trim().slice(0, 48)
        : category +
          (['Portfolio', 'Events', 'Healthcare', 'E-Commerce', 'Travel', 'Restaurant'].includes(category)
            ? ' Website'
            : ' Project')
  return {
    id: uid(),
    request,
    name,
    mode,
    category,
    items: (sales ? storeQuestions(items, request) : items).map((i) => ({
      ...i,
      skipped: mode === 'Let BR Decide' && i.status !== 'Confirmed',
    })),
    tasks,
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
  }
}
