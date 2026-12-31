import { item, type Item } from './model'
import type { Kind } from './scope'

const pageCount =
  /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|single|multi)[- ]pages?\b/i
const website =
  /\b(?:(?:e[- ]?commerce|portfolio|business|hospital|school|event|restaurant|travel|hotel|wwe) )?(?:web ?site|site)\b/i
const terms: [string, RegExp, boolean?][] = [
  ['Website', website, true],
  ['Online store', /\b(?:online store|online shop|e-?commerce|marketplace)\b/i, true],
  [
    'Application',
    /\b(?:web app(?:lication)?|mobile app(?:lication)?|portal|android app|iOS app|app)\b/i,
    true,
  ],
  [
    'Project context',
    /\b(?:MFN Night|wrestling|WWE|clinic|fitness|restaurant|portfolio|hospital|learning platform|school|travel agency|hotel)\b/i,
  ],
  ['Home page', /\bhome ?page\b/i, true],
  ['About page', /\babout (?:us|page)\b/i, true],
  ['Contact form', /\b(?:contact (?:page with a )?form|lead capture form|form(?! submission))\b/i, true],
  ['Contact page', /\bcontact page\b/i, true],
  ['Products', /\bproducts?\/services?|product (?:catalog(?:ue)?|listings?|pages?|grid)\b/i, true],
  [
    'Online payments',
    /\b(?:(?:(?:online|card|digital|secure|stripe|upi|paypal|razorpay) )?payments?(?: gateway| integration)?|pay (?:via|using|with) (?:upi|stripe|paypal|card|razorpay))\b/i,
    true,
  ],
  ['Shopping cart', /\b(?:shopping )?cart\b/i, true],
  ['Checkout', /\b(?:(?:guest|online) )?checkout\b/i, true],
  ['Bookings', /\b(?:appointment booking|book appointments|bookings?|reservations?)\b/i, true],
  ['Responsive design', /\b(?:mobile[- ]friendly|responsive(?: design)?)\b/i, true],
  ['Ticketing', /\b(?:ticket (?:sales|booking)|ticketing|sell tickets|tickets?)\b/i, true],
  ['Order tracking', /\b(?:order tracking|track (?:their )?orders?)\b/i, true],
  ['User progress', /\bprogress tracking\b/i, true],
  ['Certificates', /\bcertificates?\b/i, true],
  ['Doctor profiles', /\bdoctor profiles?\b/i, true],
  ['Login', /\b(?:log[ -]?in|sign[ -]?in|user accounts?)\b/i, true],
  ['Gallery', /\b(?:photo |project |image )?gallery\b/i, true],
  ['Blog', /\bblog\b/i, true],
  ['Administration', /\badmin (?:panel|dashboard)\b/i, true],
  ['Search', /\b(?:product |site |full[- ]text )?search(?: bar)?\b/i, true],
  ['Match cards', /\bmatch cards?\b/i, true],
  ['Roster', /\b(?:wrestler )?roster\b/i, true],
  ['Page count', pageCount],
  ['Landing page', /\blanding pages?\b/i, true],
  ['Pricing page', /\bpricing page\b/i, true],
  ['Services page', /\bservices? page\b/i, true],
  ['FAQ page', /\bfaqs?(?: page| section)?\b/i, true],
  ['Dashboard', /\b(?:analytics |customer |admin )?dashboard\b/i, true],
  [
    'Design files',
    /\b(?:(?:editable )?figma (?:designs?|files?|prototypes?|mockups?)|design system|wireframes?|mockups?|prototypes?|source (?:code|files?)|brand guidelines|style guide|logo design|(?:user |api |technical )?documentation|training materials?|user manual)\b/i,
    true,
  ],
  ['Report', /\b(?:(?:weekly|monthly|analytics|sales|audit|PDF|project|progress) )+reports?\b/i, true],
  ['Newsletter', /\bnewsletter(?: sign[- ]?up| subscription)?\b/i, true],
  [
    'Contact form',
    /\b(?:enquiry|inquiry|feedback|registration|sign[- ]?up|booking|subscription|application) forms?\b/i,
    true,
  ],
  ['Filtering', /\b(?:product |price |category )?filter(?:ing|s)?\b/i, true],
  ['Reviews', /\b(?:(?:product|customer) )?(?:reviews|ratings|testimonials)\b/i, true],
  ['Notifications', /\b(?:(?:push|email|sms|whatsapp) )?(?:notifications?|reminders?|alerts?)\b/i, true],
  [
    'Account access',
    /\b(?:sign[- ]?up|registration|password reset|two[- ]factor authentication|social login|authentication|user profiles?|role[- ]based access)\b/i,
    true,
  ],
  [
    'Integrations',
    /\b(?:stripe|paypal|razorpay|google maps|mailchimp|whatsapp|CRM|shopify|google analytics|salesforce)(?: integration| checkout| chat| API)?\b/i,
    true,
  ],
  [
    'Export',
    /\b(?:(?:download(?:able)?|export(?: to)?) (?:csv|pdf|excel)(?: files?| reports?)?|(?:pdf|csv|excel) (?:downloads?|exports?))\b/i,
    true,
  ],
  ['Messaging', /\b(?:chatbot|live chat|messaging|chat support)\b/i, true],
  [
    'Store tools',
    /\b(?:wishlist|wish list|coupons?|inventory (?:management|tracking)|order history|discount codes?|product comparisons?)\b/i,
    true,
  ],
  [
    'Content tools',
    /\b(?:file uploads?|image uploads?|cms|content management system|analytics|SEO|multilingual support|dark mode|social sharing)\b/i,
    true,
  ],
  [
    'Goal',
    /\b(?:generate leads|showcase (?:our|my) (?:products|work)|sell(?:ing)? [\w -]{2,30}|promote [\w -]{2,30})\b/i,
  ],
  ['Target audience', /\b(?:target audience(?: is|:)|aimed at|designed for|targeting) [^.,!?\n]{2,80}/i],
]

const deliveries = new Set([
  'Website',
  'Online store',
  'Application',
  'Dashboard',
  'Home page',
  'About page',
  'Contact page',
  'Products',
  'Landing page',
  'Pricing page',
  'Services page',
  'FAQ page',
  'Design files',
  'Report',
])
const labels: Record<string, Kind> = {
  deliverable: 'Deliverables',
  deliverables: 'Deliverables',
  outputs: 'Deliverables',
  pages: 'Deliverables',
  features: 'Features',
  feature: 'Features',
  functionality: 'Features',
  constraints: 'Constraints',
  constraint: 'Constraints',
  restrictions: 'Constraints',
  limitations: 'Constraints',
  responsibilities: 'Responsibilities',
  responsibility: 'Responsibilities',
  owners: 'Responsibilities',
  dates: 'Dates',
  milestones: 'Dates',
  deadlines: 'Dates',
}
const vague =
  /\b(?:maybe|could|might|optional(?:ly)?|possibly|if possible|around|roughly|about(?=\s+(?:[$£€₹\d]|a |an |one|two|three|four|five|six|seven|eight|nine|ten|half|a few))|approximately|hop(?:e|ing)|unsure|whether|consider(?:ing)?|tentative(?:ly)?|ideally|tbd|tbc|nice[- ]to[- ]have|estimated|prefer(?:ably)?|perhaps|if time permits)\b/i
const negative =
  /\b(?:no(?! more than| later than| idea\b| clue\b)|not(?! only| more than| later than)|without|exclud(?:e|ing)|skip|avoid|don['’]t(?! know\b)|never|doesn['’]t)\b/i
const datePattern =
  /\b(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/. -]\d{1,2}[/. -](?:\d{4}|\d{2})|(?:\d{1,2}(?:st|nd|rd|th)?(?:\s+of)?\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?(?:\s+(?:\d{4}|\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?))?|(?:\d+|one|two|three|four|five|six|eight|ten|twelve)(?:\s*(?:[-–]|to)\s*\d+)?\s*(?:business |working )?(?:days?|weeks?|months?)|(?:next |this )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:the )?end of (?:this |next )?(?:week|month|year)|tomorrow|today|next (?:week|month|year)|Q[1-4](?: \d{4})?)\b/gi
const money =
  /(?:[$₹£€]\s*|\b(?:INR|USD|GBP|EUR|Rs\.?)\s*)\d+(?:[.,]\d+)*(?:\s?(?:[km]|lakhs?|crores?))?(?:\s*(?:[-–]|to)\s*(?:[$₹£€]|INR|USD|GBP|EUR|Rs\.?)?\s*\d+(?:[.,]\d+)*(?:\s?(?:[km]|lakhs?|crores?))?)?\b|\b\d+(?:[.,]\d+)*(?:\s?(?:[km]|lakhs?|crores?))?\s*(?:dollars|rupees|USD|INR|GBP|EUR|euros|pounds)\b/gi
const responsibility =
  /\b((?:(?:the|our|your|my)\s+)?(?:(?:frontend|backend|development|design|marketing|content|dev|QA|sales|product|project|legal|engineering|client|internal|design and development) (?=team|developers?|designers?|manager|owner))?(?:team|client|customers?|developers?|designers?|agency|owner|vendor|manager|we|i|you|[A-Z][a-z]+(?: (?!will\b|shall\b|must\b|to\b|is\b|are\b|should\b)[A-Z][a-z]+)?))(?:(?:\s+(?:will|shall|can|must|to|should|is going to|are going to)|['’]ll)\s+(?:be responsible for |be handling )?|\s+(?=(?:is |are )?responsible for |handles? |owns? |provides? |supplies |manages? |approves? |maintains? )|:\s+)(?:[^;.!?\n]{2,280})/gi
const action =
  /^(?:supply|provide|send|write|share|prepare|create|build|deliver|implement|develop|host|handle|manage|maintain|upload|configure|deploy|approve|review|test|design|take care of|set up|pay|own|cover|integrate|sign off|lead|arrange|source|organise|organize|purchase|update|produce|be responsible for|be handling|be in charge of)\b/i
const technology = String.raw`(?:wordpress|shopify|react(?:\.js)?|next\.?js|node\.?js|supabase|webflow|wix|python|django|vue|angular|aws|vercel|firebase|postgres(?:ql)?|mysql|flutter|laravel|php|tailwind(?: css)?|typescript|stripe|razorpay|paypal|figma)`
const constraints: [string, RegExp][] = [
  [
    'Availability',
    /\b(?:at least |minimum )?\d{1,3}(?:\.\d+)?%\s+(?:service )?(?:uptime|availability)\b/gi,
  ],
  [
    'Languages',
    /\b(?:support|available in|translate(?:d)? (?:to|into)|offer(?:ed)? in|in)\s+(?:both )?(?:english|marathi|hindi|spanish|french|german|arabic|tamil|gujarati|chinese|portuguese)(?:(?:,\s*|\s+(?:and|or)\s+)(?:english|marathi|hindi|spanish|french|german|arabic|tamil|gujarati|chinese|portuguese))*(?: only)?\b/gi,
  ],
  [
    'Hosting',
    /\b(?:host|deploy|run)(?:ed)? (?:it |the site )?(?:on|to|using) (?:aws|azure|vercel|netlify|cloudflare(?: pages)?|github pages|gcp|google cloud|our servers?|our hosting)\b/gi,
  ],
  [
    'Performance',
    /\b(?:load(?:s|ing)?(?: time)?|respond|response time|LCP|TTFB|page speed|lighthouse(?: score)?)\s*(?:must |should |of |in |be |within |under |below |less than |at least |no more than |faster than |[:<>=≤]\s*){0,5}\d+(?:\.\d+)?\s*(?:milliseconds?|ms|seconds?|secs?|s\b|points?|%|\+)?/gi,
  ],
  [
    'Compatibility',
    /\b(?:support(?:s)?|compatible with|work(?:s)? (?:on|in)|run(?:s)? on)\s+(?:all |modern |latest |both )?(?:android|iOS|mobile|desktop|tablet|chrome|safari|firefox|edge|windows|browsers?)(?:[\s,]+(?:and |or )?(?:android|iOS|mobile|desktop|tablet|chrome|safari|firefox|edge|windows|browsers?|\d+\+?))*/gi,
  ],
  [
    'Accessibility & compliance',
    /\b(?:WCAG(?:\s+\d\.\d)?(?:\s+(?:AAA|AA|A))?|GDPR|HIPAA|PCI[- ]DSS|ADA)(?:[- ](?:compliant|compliance|accessible))?\b/gi,
  ],
  [
    'Technology',
    new RegExp(
      String.raw`\b(?:(?:must|only|should|please)\s+)?(?:use|using|built (?:in|on|with)|build (?:it )?(?:in|on|with)|powered by|hosted on|host on|requires?)\s+(?:only )?${technology}(?:\s*(?:,|and|with|\+)\s*${technology})*(?:\s+only)?\b`,
      'gi',
    ),
  ],
  [
    'Limits',
    /\b(?:(?:at (?:least|most)|under|no more than|up to|maximum(?: of)?|minimum(?: of)?|limited to|fewer than)\s+)?\d+(?:[.,]\d+)*\s*(?:(?:concurrent|active|monthly|daily) )?(?:users|visitors|products|items|requests per second|MB|GB|KB|languages|screens|revisions|pages)\b/gi,
  ],
]
const clean = (s: string) =>
  s
    .trim()
    .replace(/^[•*\-–\s]+/, '')
    .replace(/[.,!?:\s]+$/, '')
function validDate(s: string) {
  const iso = /^(\d{4})-(\d+)-(\d+)$/.exec(s)
  if (iso) {
    const [year, month, day] = iso.slice(1).map(Number)
    const d = new Date(Date.UTC(year, month - 1, day))
    return d.getUTCMonth() + 1 === month && d.getUTCDate() === day
  }
  const numeric = /^(\d+)[./ -](\d+)[./ -](\d+)$/.exec(s)
  if (numeric) {
    const [a, b, year] = numeric.slice(1).map(Number)
    if ((a <= 12 && b <= 12 && a !== b) || year < 1000) return false
    return validDate(year + '-' + Math.min(a, b) + '-' + Math.max(a, b))
  }
  const month =
    ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(
      s
        .match(/[a-z]{3,}/i)?.[0]
        .toLowerCase()
        .slice(0, 3) ?? '',
    ) + 1
  if (month) {
    const year = s.match(/\b\d{4}\b/)?.[0]
    const day = s.match(/\b\d{1,2}(?=(?:st|nd|rd|th)?\b)/i)?.[0]
    if (day) return validDate((year || '2000') + '-' + month + '-' + day)
  }
  return !/monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|next |end of /i.test(
    s,
  )
}

function dateTitle(prefix: string, following: string) {
  const before = prefix.split(/\b(?:and|then|but)\b|[,;]/i).pop() || ''
  const text = before + ' ' + (following.split(/,|\b(?:and|then|but)\b/i)[0] || '').slice(0, 32)
  if (/\b(?:launch|go live|go-live|release|publish|live by)\b/i.test(text)) return 'Timeline'
  if (
    /\b(?:event|concert|show|match|festival|conference|wedding|webinar)\b/i.test(text) &&
    !/\b(?:due|by|ready|deadline|deliver)\b/i.test(before)
  )
    return 'Event date'
  if (/\b(?:beta|pilot|alpha|staging)\b/i.test(text)) return 'Testing milestone'
  if (/\b(?:kick[- ]?off|start|begin)\b/i.test(text)) return 'Start date'
  if (/\b(?:review|test|approval|sign[- ]?off|uat|feedback)\b/i.test(text)) return 'Review date'
  if (/\b(?:mockups?|prototype|wireframe|design|draft|demo)\b/i.test(text)) return 'Design deadline'
  if (/\b(?:copy|photos?|assets?|content|images?|supply|provide|send|upload)\b/i.test(text))
    return 'Content deadline'
  if (
    /\b(?:deadline|deliver(?:y|ed)?|due|time *line|within|by|before|ready|finish|complet(?:e|ed|ion)|takes?|duration|in|milestone|deploy)\b/i.test(
      before,
    )
  )
    return 'Timeline'
  if (/\b(?:deadline|deliver|due|target|milestone)\b/i.test(following.slice(0, 22))) return 'Timeline'
  return 'Project date'
}

function ownerOf(actor: string) {
  if (/\b(?:dev(?:eloper)?s?|agency|vendor|development team|you|your)\b/i.test(actor)) return 'Developer'
  if (/\b(?:client|we|our|us|i|my)\b/i.test(actor)) return 'Client'
  return 'Other'
}
const person =
  /^(?:(?:the|our|your|my) )?(?:(?:[\w-]+ )?(?:team|client|developers?|designers?|agency|owner|vendor|manager)|we|you|i)$/i
const splits =
  /(?:[;\n]+|(?<!\b(?:Mr|Ms|Dr|Rs|vs|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.)(?<=[.!?])\s+|(?:,\s*|\s+(?:and |but |while |then )+)(?=(?:the |our |my |your )?(?:(?:[a-z-]+ ){1,2}(?:will |shall |must |is responsible |are responsible |owns? |handles? |provides? |suppl(?:y|ies) |manages? |reviews? |approves? |deploys? )|budget\b|deadline\b|launch\b|go live\b|features:|deliverables:|constraints:|responsibilities:|pages:|done when\b|acceptance criteria:|definition of done:|maybe\b|optional\b|no\b|without\b)))/i
const taskPrefix =
  /^(?:please\s+)?(?:we (?:need|want|require)|i (?:need|want)|it (?:must|should) include|include|add|deliver|create|build|provide|implement|support)\s+/i

// Match the client's condition, without turning the example inside it into extra deliverables.
const completion =
  /^(?:(?:definition of (?:done|completion)|acceptance (?:criteria|test|conditions?)|completion criteria|sign[- ]off criteria|done means)\s*(?:is\b|[:=–—-])?\s*|(?:(?:the |this )?(?:project|website|site|work|app|build|it) (?:is |will be |is considered |will be considered )?)?(?:done|complete|finished|accepted|ready for sign[- ]off)\s+(?:when|once|if)\s+|(?:we|i|the client)(?: will|['’]ll)? (?:accept(?: the (?:site|project)| it)?|sign off) (?:when|once|if)\s+)/i
const interaction =
  /\b(?:when|after|upon|on)\s+[^.!?;]{1,120}?,\s*(?:please )?(?:send|email|notify|redirect|display|show|save|trigger|create|open|confirm|forward|generate|record|allow|update|[^.!?;]{1,65}?\s+(?:receives?|gets?|sees?|is notified|is redirected))\b/i
const behaviour =
  /\b(?:forms?(?: submissions?)?|submissions?|bookings?|orders?|checkout|payments?|sign[- ]?ups?|registrations?|system|website|site|app|platform|button|it)\s+(?:(?:must|should|shall|will|needs? to|that|which)\s+)?(?:automatically\s+)?(?:send|email|notif(?:y|ies)|redirect|display|show|save|trigger|create|open|validate|confirm|take|forward|generate|record|allow|enable|prevent|block|update|return|download|upload|accept|reject|require|support|process|calculate|store)(?:s|es)?\b/i
const userAction =
  /\b(?:people|users?|visitors?|customers?|admins?|members?|patients?|buyers?)\s+(?:must|should|shall|can|need to|will be able to)\s+(?:be able to\s+)?\w+/i

export function extractRequest(request: string) {
  const items: Item[] = []
  const negated = new Set<string>()
  const seen = new Set<string>()
  let heading: Kind | undefined
  let list: 'pages' | 'acceptance' | undefined
  function add(
    title: string,
    kind: Kind,
    quote: string,
    unclear = false,
    owner?: Item['owner'],
    reason = 'The wording is tentative.',
  ) {
    quote = quote.trim()
    if (
      title === 'Website' &&
      kind === 'Deliverables' &&
      !unclear &&
      /^(?:web ?site|site)$/i.test(quote) &&
      items.some(
        (i) =>
          i.title === 'Website' &&
          i.kind === 'Deliverables' &&
          i.status === 'Confirmed' &&
          /^(?:web ?site|site)$/i.test(i.quote),
      )
    )
      return
    const key = [kind, quote.toLowerCase(), kind === 'Dates' ? title : ''].join('|')
    if (!quote || quote.length > 500 || items.length >= 175 || seen.has(key) || !request.includes(quote))
      return
    seen.add(key)
    items.push(
      item(title, {
        kind,
        owner,
        status: unclear ? 'Unclear' : 'Confirmed',
        source: 'Request',
        quote,
        detail: unclear ? reason : quote,
        approval: unclear ? 'Open' : 'Evidence',
        question: unclear ? 'What is the final decision on ' + title.toLowerCase() + '?' : '',
        priority: 'Critical',
      }),
    )
  }

  let previous = ''
  for (const raw of request.split(splits)) {
    if (
      /[.!?]$/.test(previous) ||
      (previous.includes(':') &&
        !previous.endsWith(':') &&
        !/^\s*[-•*]/.test(raw) &&
        !/^(?:client|developer|owner|design team|we|you)\b/i.test(raw.trim()))
    )
      heading = undefined
    previous = raw.trim()
    let part = clean(raw)
    if (!part) continue
    const bullet = /^\s*[-•*]/.test(raw)
    if (!bullet) list = undefined
    const done = completion.exec(part.replace(/\b(when|once|if):/i, '$1 '))
    if (done || list === 'acceptance') {
      heading = undefined
      const condition = part.slice(done?.[0].length || 0).trim()
      if (!condition) {
        list = 'acceptance'
        continue
      }
      const pending =
        vague.test(condition) ||
        raw.trim().endsWith('?') ||
        /^(?:unknown|not (?:yet )?(?:defined|decided)|to be (?:confirmed|decided)|unspecified|later)$/i.test(
          condition,
        )
      add(
        'Definition of completion',
        'Constraints',
        condition,
        pending,
        undefined,
        'Confirm the acceptance criteria.',
      )
      continue
    }
    // Page names can be arbitrary. Only interpret a list as pages when it is labelled as such.
    const pageList =
      /\bpages\s*(?::|include\b|are\b|[–—-]|\()\s*|\b(?:with|include|including|needs?) (?:the )?(?:following )?pages\s+(?!(?:and|with|for|to|by)\b)/i.exec(
        part,
      )
    if (/\bpages:$/i.test(raw.trim())) {
      list = 'pages'
      heading = undefined
      if (!pageCount.test(part)) part = part.replace(/\b(?:required |following )?pages$/i, '').trim()
      if (!part) continue
    }
    if (pageList || (bullet && list === 'pages')) {
      const names = pageList ? part.slice(pageList.index + pageList[0].length) : part
      const [pageNames, tail] = names.split(
        /\)\s*,?\s*|(?:,\s*(?:and )?|\s+(?:with|and) )(?:a |an )?(?=(?:contact |enquiry |inquiry |registration |booking )?form\b)/i,
      )
      const entries = pageNames.split(/,\s*(?:and\s+)?|\s+(?:and|&|\+)\s+/i)
      const prefix = pageList ? part.slice(0, pageList.index).trim() : ''
      const scope =
        /\b(?:maybe|possibly|optional|might|perhaps|or)\b/i.test(prefix) || raw.trim().endsWith('?')
      for (const entry of entries) {
        const name = clean(entry)
        if (!name) continue
        const pending = scope || vague.test(name) || /^(?:unknown|not sure|to be confirmed)$/i.test(name)
        if (negative.test(name)) add('Exclusion', 'Constraints', name, pending)
        else add('Required page', 'Deliverables', name, pending)
      }
      heading = undefined
      const lead =
        pageList && pageCount.test(part.slice(0, pageList.index + 5))
          ? part.slice(0, pageList.index + 5)
          : prefix
      part = (lead + (tail ? ' with ' + tail : '')).trim()
      if (!part || /^(?:required|following)$/i.test(part)) continue
    }
    const header = /^(?:\d+[.)]\s*)?([a-z ]{3,23})\s*:\s*/i.exec(
      part + (raw.trim().endsWith(':') ? ':' : ''),
    )
    const label = header?.[1].trim().toLowerCase()
    const group = label && Object.hasOwn(labels, label) ? labels[label] : undefined
    if (group && header) {
      heading = group
      part = part.slice(header[0].length).trim()
      if (!part) continue
    } else if (
      !/^\s*[-•*]/.test(raw) &&
      (header ||
        taskPrefix.test(part) ||
        /\b(?:will|shall|budget|deadline|launch|due|responsible for)\b/i.test(part))
    )
      heading = undefined
    // A person's lack of knowledge isn't an exclusion or evidence for a new feature.
    if (
      /^(?:i|we) (?:have no (?:idea|clue)|don['’]t know) (?:what|how|where|why|who)\b/i.test(part) &&
      !/\b(?:but|must|need|want|will)\b/i.test(part)
    )
      continue
    const uncertain = vague.test(part) || raw.trim().endsWith('?')
    const flow = interaction.exec(part) || behaviour.exec(part) || userAction.exec(part)
    const isList = !flow && heading && ['Features', 'Deliverables', 'Constraints'].includes(heading)
    const when = [...part.matchAll(datePattern)].filter(
      (m) =>
        /\d|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|next |end of |weeks?|months?|days?/i.test(
          m[0],
        ) || /(?:by|until|in|during|before|deadline|launch|due|on)\s*$/i.test(part.slice(0, m.index)),
    )
    for (const m of when) {
      const prefix = part.slice(0, m.index)
      const after = part.slice(m.index + m[0].length)
      const title = dateTitle(prefix, after)
      if (
        /\b(?:days?|weeks?|months?)$/i.test(m[0]) &&
        (title === 'Project date' ||
          /(?:free|trial|support|return|retention|warranty|refund|subscriptions?)\b/i.test(
            prefix + ' ' + after.slice(0, 20),
          ))
      )
        continue
      const invalid = !validDate(m[0])
      const qualifier = /(?:no later than|no earlier than|before|after|until|within|not by)\s+$/i.exec(
        prefix,
      )
      const tentative =
        invalid ||
        uncertain ||
        (when.length > 1 && /\bor\b/i.test(part)) ||
        /\b(?:not|or)\s+(?:by )?$/i.test(prefix)
      add(
        title,
        'Dates',
        (qualifier?.[0] || '') + m[0],
        tentative,
        undefined,
        invalid ? 'Confirm the exact calendar date.' : 'Please confirm this target.',
      )
    }
    const budget =
      /\b(?:budget|spend(?:ing)?|cost (?:limit|cap)|price cap|project (?:cost|price)|maximum cost|total cost|allocated|up to|less than|no more than|under|within|capped at)\b/i
    const amounts = [...part.matchAll(money)]
    const range =
      amounts.length === 2 &&
      budget.test(part) &&
      /\bbetween\s*$/i.test(part.slice(0, amounts[0].index)) &&
      /^\s*and\s*$/i.test(part.slice(amounts[0].index + amounts[0][0].length, amounts[1].index))
    if (range)
      add(
        'Budget',
        'Constraints',
        part.slice(
          part.toLowerCase().lastIndexOf('between', amounts[0].index),
          amounts[1].index + amounts[1][0].length,
        ),
        uncertain,
      )
    for (const m of range ? [] : amounts) {
      const before = part.slice(0, m.index)
      const nearby =
        before.slice(-60) + ' ' + part.slice(m.index + m[0].length, m.index + m[0].length + 18)
      if (
        !budget.test(nearby) ||
        (/\b(?:tickets?|per (?:person|item|month)|each|products? (?:cost|price))\b/i.test(nearby) &&
          !/budget/i.test(nearby))
      )
        continue
      const prefix =
        /(?:under|up to|maximum(?: of)?|no more than|less than|at most|at least|not (?:more than|exceed(?:ing)?)|capped at|within)\s*$/i.exec(
          before,
        )?.[0] || ''
      add('Budget', 'Constraints', prefix + m[0], uncertain)
    }
    if (/\bbudget\b/i.test(part) && !amounts.length && /\d/.test(part)) {
      const amount = /\bbudget(?:\s+is|\s+of)?\s*[:=-]?\s*\d+(?:[.,]\d+)*[kKmM]?\b/i.exec(part)
      if (amount)
        add('Budget', 'Constraints', amount[0], true, undefined, 'Confirm the amount and currency.')
    }
    if (!isList)
      for (const [title, re] of constraints) {
        for (const m of part.matchAll(re)) {
          if (title === 'Limits' && /^\d+ pages?$/i.test(m[0])) continue
          const deny = negative.test(
            part
              .slice(0, m.index)
              .split(/,|\band\b/i)
              .pop() || '',
          )
          add(title, 'Constraints', deny ? part : m[0], uncertain)
        }
      }

    // An obligation includes both the actor and their own words. Names stay unassigned to a side.
    let assigned = false
    for (const m of part.matchAll(responsibility)) {
      if (flow && m.index >= flow.index) continue
      const actor = m[1].replace(/^(?:and|while|but|then)\s+/i, '')
      const body = m[0].slice(m[1].length)
      const known = person.test(actor)
      if (
        !known &&
        (!/^[A-Z][a-z]+(?: [A-Z][a-z]+)?$/.test(actor) ||
          /^(?:it|site|website|app|project|platform|budget|deadline|features|pages|system|team members|launch|phase|requirements?|store|users?|visitors?)\b/i.test(
            actor,
          ) ||
          (body.startsWith(':') && heading !== 'Responsibilities'))
      )
        continue
      const verb = body
        .replace(
          /^\s*(?:(?:will|shall|can|must|to|should|is going to|are going to|['’]ll)\s+|:\s*)/i,
          '',
        )
        .trim()
      if (
        !body.startsWith(':') &&
        !action.test(verb) &&
        !/^(?:(?:is|are) responsible for|handles?|owns?|provides?|supplies|manages?|approves?|maintains?)\b/i.test(
          verb,
        )
      )
        continue
      const owner = ownerOf(actor)
      const phrase = m[0].slice(m[1].length - actor.length).trim()
      const title = owner === 'Other' ? actor + ' responsibility' : owner + ' responsibility'
      add(
        title,
        'Responsibilities',
        phrase,
        uncertain ||
          /^(?:\s+can|\s+should)\b/i.test(body) ||
          negative.test(verb) ||
          when.some((m) => !validDate(m[0])),
        owner,
      )
      assigned = true
    }
    const passive =
      /\b(?:provided|supplied|prepared|sent|written|delivered|owned|handled|managed|approved|maintained|deployed|created|designed|hosted|implemented|tested)\s+by\s+((?:the |our |your )?(?:client|developers?|agency|dev team|design team|us|you|vendor|[A-Z][a-z]+(?: [A-Z][a-z]+)?))\b/i.exec(
        part,
      )
    if (
      !assigned &&
      passive &&
      !/^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(
        passive[1],
      )
    ) {
      const owner = ownerOf(passive[1])
      add(
        owner === 'Other' ? 'Responsibility' : owner + ' responsibility',
        'Responsibilities',
        part,
        uncertain,
        owner,
      )
      assigned = true
    }
    if (!assigned && heading === 'Responsibilities') {
      add(
        'Responsibility',
        'Responsibilities',
        part,
        uncertain || !/[:–—]|\s-\s|assigned to|responsible for/i.test(part),
        ownerOf(part.split(/[:–—-]/)[0]),
      )
      assigned = true
    }

    if (assigned && isList) heading = undefined
    if (heading && isList) {
      const title =
        heading === 'Constraints' ? 'Constraint' : heading === 'Features' ? 'Feature' : 'Deliverable'
      for (const entry of part.split(/,(?!\d)\s*(?:and\s+)?|\s+and\s+|\s+\+\s+/i)) {
        const quote = clean(entry)
        if (
          !quote ||
          /^and$/i.test(quote) ||
          (heading === 'Constraints' && amounts.length && /budget/i.test(quote))
        )
          continue
        const exclusion = negative.test(quote)
        add(
          exclusion ? 'Exclusion' : title,
          exclusion ? 'Constraints' : heading,
          quote,
          vague.test(quote) || raw.trim().endsWith('?'),
        )
      }
      continue
    }
    if (
      !assigned &&
      !when.length &&
      !budget.test(part) &&
      /^(?:no |without |(?:please )?(?:do not|don['’]t|avoid|exclude|must not) )/i.test(part) &&
      !terms.some(([, re]) => re.test(part))
    ) {
      add('Exclusion', 'Constraints', part, uncertain)
    }
    if (
      !assigned &&
      !when.length &&
      !budget.test(part) &&
      !constraints.some(([, r]) => new RegExp(r.source, 'i').test(part)) &&
      /\b(?:must|needs? to|should|only)\b/i.test(part) &&
      /\b(?:offline|compatible|supported|works? on|browsers?|hosted|technology|platform|plugins?|hosting|ads|frameworks?|accessibility|encryption|retention|data residency|custom code|open source|third.party|languages?|english|hindi|french|spanish|android|ios|security|secure|accessible|backups?|uptime|paid tools|tracking)\b/i.test(
        part,
      )
    )
      add('Constraint', 'Constraints', part, uncertain)
    if (flow && !assigned) {
      const lead = part.slice(0, flow.index)
      const embedded =
        /\b(?:with|include|including|add|and)\s+(?=(?:a |an |the )?(?:(?:contact|registration|booking|successful|online|enquiry) )?$)/i.exec(
          lead,
        )
      const relative = /\bwhere\s+$/i.test(lead) && userAction.test(flow[0])
      const phrase = relative
        ? part.slice(flow.index)
        : embedded
          ? part.slice(embedded.index + embedded[0].length)
          : part
      const excluded = negative.test(phrase) || (embedded && negative.test(lead))
      const site = website.exec(phrase)
      if (site && !excluded && !items.some((i) => i.title === 'Website'))
        add('Website', 'Deliverables', site[0], uncertain)
      add(
        excluded ? 'Exclusion' : 'Feature behaviour',
        excluded ? 'Constraints' : 'Features',
        phrase,
        uncertain,
      )
      if (relative) part = lead.replace(/\bwhere\s+$/i, '').trim()
      else if (embedded) part = part.slice(0, embedded.index).trim()
      else continue
    }
    const matches: { title: string; kind: Kind; start: number; end: number; quote: string }[] = []
    for (const [label, pattern, work] of terms) {
      for (const m of part.matchAll(new RegExp(pattern.source, 'gi'))) {
        const quote = m[0].trim()
        if (
          label === 'Ticketing' &&
          /^tickets?$/i.test(quote) &&
          /^(?: cost| priced| are | at | price)/i.test(part.slice(m.index + quote.length))
        )
          continue
        const kind: Kind =
          label === 'Responsive design' || label === 'Page count'
            ? 'Constraints'
            : deliveries.has(label)
              ? 'Deliverables'
              : work
                ? 'Features'
                : 'Context'
        if (
          assigned &&
          (kind === 'Context' ||
            /\b(?:provide|supply|send|own|existing|supplied|provided)\b/i.test(part))
        )
          continue
        if (label === 'Contact form' && !/contact|lead capture/i.test(quote)) {
          matches.push({ title: 'Form', kind, start: m.index, end: m.index + quote.length, quote })
          continue
        }
        matches.push({ title: label, kind, start: m.index, end: m.index + quote.length, quote })
      }
    }
    const occupied: typeof matches = []
    for (const m of matches.sort((a, b) => a.start - b.start || b.end - a.end)) {
      if (occupied.some((o) => o.kind !== 'Context' && o.end > m.start)) continue
      if (
        m.title === 'Page count' &&
        items.some((i) => i.title === 'Limits' && i.quote.endsWith(m.quote))
      )
        continue
      const left =
        part
          .slice(0, m.start)
          .split(/,|\b(?:but|however|with|except)\b/i)
          .pop() || ''
      const right = part.slice(m.end)
      const exclusionScope =
        part
          .slice(0, m.start)
          .split(/\b(?:but|however|with|except|include|add|require)\b/i)
          .pop() || ''
      const no =
        negative.test(left) ||
        negative.test(exclusionScope) ||
        /^\s*(?:(?:is |are )?not (?:needed|required|wanted)|(?:nahi|nhi|nahin)\b)/i.test(right)
      const unsure =
        raw.trim().endsWith('?') ||
        vague.test(left) ||
        /^\s*(?:(?:is |are )?(?:optional|maybe|if possible|or\b)|\(?optional\)?)/i.test(right)
      if (no) negated.add(m.title)
      if (
        m.title === 'Login' &&
        no &&
        /\b(?:(?:personal )?order history|must log in|require login)\b/i.test(request)
      ) {
        add(m.title, 'Features', part, true, undefined, 'These requirements may conflict.')
      } else if (no) add(m.title, 'Constraints', part, uncertain)
      else add(m.title, m.kind, unsure && part.length <= 280 ? part : m.quote, unsure)
      occupied.push(m)
    }
    // Keep project-specific nouns in requests and lists, even outside the vocabulary.
    if (!assigned) {
      const intro = taskPrefix.exec(part)
      const section =
        /\b(?:with|include|includes|including|allow users to|(?:users|people|customers|visitors) (?:can|should be able to)|let users)\s+/i.exec(
          part,
        )
      const start = section || intro
      if (start) {
        const isFeature = !!section || /include|implement|add|support/i.test(start[0])
        const kind = isFeature ? 'Features' : 'Deliverables'
        const list = part.slice(start.index + start[0].length)
        for (const rawEntry of list.split(/,(?!\d)\s*(?:and\s+)?|\s+and\s+/i)) {
          const phrase = clean(
            rawEntry.split(/\s+(?:by|before|within|using|without|with (?:a )?budget)\s+/i)[0],
          ).replace(/^(?:a|an|the)\s+/i, '')
          if (
            !phrase ||
            phrase.length > 100 ||
            occupied.some((o) => phrase.includes(o.quote) || o.quote.includes(phrase)) ||
            items.some((i) => i.quote && (i.quote.includes(phrase) || phrase.includes(i.quote))) ||
            negative.test(phrase) ||
            negative.test(part.slice(0, part.indexOf(rawEntry))) ||
            /^(?:to |for |it |me |something|help|you |more |a |an |built$|powered$|use$)|\b(?:budget|ASAP|soon|must|should|sell(?:ing)?|make|project|launch|deadline|days?|weeks?|months?)\b|[$₹£€]/i.test(
              phrase,
            )
          )
            continue
          if (
            !isFeature &&
            !occupied.length &&
            !/^(?:please )?(?:deliver|provide|create|build)/i.test(start[0])
          )
            continue
          if (
            /^(?:modern|clean|simple|fast|professional|affordable|quick|responsive|mobile-friendly)$/i.test(
              phrase,
            )
          )
            continue
          const page =
            /\b(?:pages?|menu|screens?|documents?|dashboard|guide|kit|report|prototype)\b/i.test(
              phrase,
            ) || /^(?:home|about|contact|pricing|services|portfolio|products|blog|faqs?)$/i.test(phrase)
          add(
            page || !isFeature ? 'Deliverable' : 'Feature',
            page ? 'Deliverables' : kind,
            phrase,
            uncertain,
          )
        }
      }
    }
  }
  // One launch decision even if the request proposes several dates. Keep the
  // competing targets visible and never promote an alternative automatically.
  const launches = items.filter((i) => i.title === 'Timeline')
  if (launches.length > 1) {
    const first = launches[0]
    const candidates = launches.map((i) => '“' + i.quote + '”').join(', ')
    first.status = 'Unclear'
    first.approval = 'Open'
    first.detail = 'Conflicting launch targets: ' + candidates.slice(0, 1900)
    first.question =
      'Which launch date should we use' + (candidates.length < 440 ? ' (' + candidates + ')' : '') + '?'
    for (const extra of launches.slice(1)) items.splice(items.indexOf(extra), 1)
  }
  for (const i of items) {
    if (
      (negated.has(i.title) && items.some((a) => a.title === i.title && a.kind !== 'Constraints')) ||
      (i.title === 'Budget' && items.some((a) => a.title === i.title && a.quote !== i.quote))
    ) {
      i.status = 'Unclear'
      i.approval = 'Open'
      i.detail = 'These requirements may conflict.'
      i.question = 'Which ' + i.title.toLowerCase() + ' requirement should apply?'
    }
  }
  return { items, negated }
}
