import type { Project } from '../model'
import type { Design, Kind, Block } from './schema'
import { block, themes, displayName, fieldsFor } from './library'
import { counts } from './schema'
import { clothing, salesSubject } from '../store-discovery'
import { applyTheme } from './themes'
import { direction } from './directions'
import { exclusions, projectContext } from '../br'
import { intent } from '../language'
import {
  bakery,
  chatOnly,
  chosen,
  classSite,
  offsiteBooking,
  serviceBooking,
  trialForm,
} from '../intake'
const seeds = `E-Commerce|Products Cart Checkout|Electronics,Fashion,Jewellery,Furniture,Grocery,Cosmetics,Sports gear,Marketplace,Single product,Digital downloads|shopping-bags
Travel|Destinations Gallery Appointments|Island tours,City breaks,Adventure,Safari,Rail trips,Guided tours,Backpacking,Cruises,Retreats,Road trips|airplane
Hotels|Rooms Gallery Appointments|Hotels,Resorts,Hostels,Boutique stays,Villas,Homestays,Cabins,Glamping,Apartments,Lodges|hotel
Restaurants|Menu Gallery Appointments|Bistro,Café,Bakery,Fine dining,Pizzeria,Cloud kitchen,Food truck,Brunch,Takeaway,Catering|pizza
Healthcare|Doctors Appointments Services|Hospital,Clinic,Dentist,Pharmacy,Diagnostics,Physiotherapy,Eye care,Telehealth,Family practice,Wellness|stethoscope
Education|Courses Team Registration|School,College,University,Admissions,Coaching,Tutoring,Academy,Art school,Preschool,Science lab|school
Learning|Courses Dashboard Login|Online courses,Learning LMS,Exam prep,Student portal,Live lessons,Certification,Bootcamp,Language,Library,Workshops|books
Portfolio|Projects About Contact|Developer,Designer,Artist,Photographer,Illustrator,Writer,Architect,Animator,Student,Studio|artist-palette
Corporate|Services Team Contact|Consulting,Enterprise,Agency,Manufacturing,Operations,Research,Group,Advisory,Firm,Business|briefcase
SaaS|Features Pricing Login|Analytics,Collaboration,CRM,Automation,Cloud,Security,Productivity,Email,Payments,Support|laptop
Startups|Features Team Newsletter|Product launch,Waitlist,MVP,Founders,Early access,Incubator,Launchpad,Pitch,Community,Beta|rocket
Real Estate|Properties Map Contact|Property listings,Rentals,Brokerage,Commercial,New homes,Leasing,Luxury homes,Co-living,Land,Realtors|house
Sports|Matches Roster Schedule|Cricket,Football,Wrestling,Basketball,MMA,Academy,Athlete,News,Live scores,Registration|trophy
Gaming|Leaderboard Matches Roster|Esports,Tournament,Guild,Game studio,Clan,League,Game launch,Streaming,Reviews,Fan club|video-game
Events|Schedule Speakers Registration|Concert,Festival,Conference,Competition,Theatre,Meetup,Exhibition,Convention,Ceremony,Standup|admission-tickets
Fitness|Services Team Pricing|Gym,Yoga,Coach,Training,Running,Pilates,Cycling,Nutrition,Classes,Membership|flexed-biceps
Fashion|Gallery Products Cart|Streetwear,Runway,Couture,Footwear,Lookbook,Models,Denim,Activewear,Accessories,Seasonal|t-shirt
Beauty|Services Products Appointments|Salon,Spa,Skincare,Makeup,Nails,Barber,Fragrance,Haircare,Cosmetics,Facials|lipstick
Finance|Dashboard Chart Services|Banking,Investing,Insurance,Fintech,Budgeting,Trading,Loans,Savings,Taxes,Wallet|money-bag
Automotive|Products Gallery Appointments|Dealer,Car rental,Service centre,Motorcycles,EV,Used cars,Parts,Garage,Detailing,Fleet|automobile
Booking System|Search Schedule Appointments|Ticket office,Reservations,Calendar,Class booking,Venues,Appointments,Time slots,Equipment,Coworking,Transfers|calendar
Social|Cards Articles Login|Forum,Network,Discussion,Clubs,Meetups,Chat,Creators,Groups,Alumni,Local network|speech-balloon
News|Articles Tabs Newsletter|Magazine,Newspaper,Local news,World news,Sports desk,Economy,Culture,Reports,Politics,Press|newspaper
Blog|Articles About Newsletter|Personal,Journal,Tech writing,Recipes,Editorial,Essays,Guides,Tutorials,Reviews,Newsletter|memo
Music|Tracks Schedule Gallery|Artist,Band,Albums,Label,Festival,Playlist,Concerts,Music school,Audio studio,Radio|musical-notes
Streaming|Video Gallery Login|Movies,Series,Trailers,Short film,OTT,Documentary,Watchlist,Cinema,Reviews,Video library|clapper-board
Photography|Gallery Projects Contact|Wedding photos,Portraits,Wildlife,Landscape,Architecture,Studio,Film,Editorial,Travel photos,Videography|camera
Charity|Projects Statistics Form|NGO,Fundraising,Volunteer,Community aid,Education fund,Wildlife rescue,Relief,Foundation,Climate,Campaign|heart-hands
Public Services|Services Search Form|Citizen portal,Directory,Municipality,Transport,Permits,Notices,Public library,Open data,Utilities,Services|classical-building
Professional|Services Team Contact|Law,Accounting,Legal aid,Audit,Consultancy,Advisors,Recruiting,Notary,Coaching,Translation|balance-scale
Architecture|Projects Gallery Services|Construction,Builder,Interiors,Architecture,Renovation,Landscape,Commercial,Design studio,Planning,Civil engineering|building-construction
Logistics|Search Timeline Table|Courier,Tracking,Freight,Shipping,Moving,Dispatch,Transport,Warehouse,Delivery,Fleet|delivery-truck
Recruitment|Jobs Search Registration|Job board,Freelance,Recruiter,Internships,Careers,Remote work,Talent pool,Hiring,Staffing,Placements|briefcase
Dashboard|Sidebar Chart Table|Analytics,Inventory,CRM,ERP,Orders,Sales,Reports,Marketing,Performance,Administration|bar-chart
AI & Technology|Features Pricing Form|AI assistant,Chatbot,Machine learning,Model hub,Automation,Robotics,Developer tools,API platform,Data science,Hardware|robot
Agriculture|Products Articles Contact|Farm,Produce,Equipment,Organic,Cooperative,Seeds,Dairy,Harvest,Marketplace,Farm tours|seedling
Wedding|Schedule Gallery Form|Wedding,Invitation,RSVP,Engagement,Anniversary,Reception,Registry,Ceremony,Planner,Venue|ring
Culture|Schedule Articles Gallery|Temple,Cultural centre,Museum,Heritage,Spiritual,Community festival,Gallery,Traditions,History,Exhibits|classical-building
Personal Brand|About Social Newsletter|Influencer,Creator,Speaker,Author,Podcaster,Mentor,Coach,Educator,Presenter,Musician|studio-microphone
Creative|Projects Gallery Carousel|Interactive,3D showcase,Experimental,Design lab,Motion,Installation,Art direction,Typography,Digital art,Playground|sparkles`
export const industries = seeds.split('\n').map((line) => line.split('|')[0])
export const templates = seeds.split('\n').flatMap((row, c) => {
  const [category, keys, names, art] = row.split('|')
  return names.split(',').map((name, i) => ({
    name,
    category,
    i,
    c,
    art,
    parts: keys.split(' ') as Kind[],
    key: category + ' / ' + name,
  }))
})
type Template = (typeof templates)[number]
export function rank(p: Project) {
  const context = intent(p)
  const product = saleFor(p)
  const words = (
    p.request +
    ' ' +
    p.items
      .filter((i) => i.approval === 'Approved')
      .map((i) => i.answer)
      .join(' ')
  ).toLowerCase()
  const matches = (s: string) =>
    new RegExp('\\b' + s.toLowerCase().replace(/[ .-]+/g, '[ .-]?') + 's?\\b').test(words)
  const score = (t: Template) => {
    if (product && clothing.test(product) && t.key === 'E-Commerce / Fashion') return 190
    if (serviceBooking(context) && !product && p.category !== 'E-Commerce') {
      const service = /\bbarber/i.test(p.request)
        ? 'Barber'
        : /\bspa|massage/i.test(p.request)
          ? 'Spa'
          : 'Salon'
      if (t.key === 'Beauty / ' + service) return 140
    }
    if (t.key === 'Fitness / Classes' && classSite(context) && !product) return 135
    if (t.key === 'Restaurants / Bakery' && !product && p.category !== 'E-Commerce' && bakery(context))
      return 130
    if (
      product &&
      /apples|fruit|produce|vegetables|apple-based/i.test(product) &&
      t.key === 'E-Commerce / Grocery'
    )
      return 190
    if (
      product &&
      /iphone|devices|accessories|macbook|ipad/i.test(product) &&
      t.key === 'E-Commerce / Electronics'
    )
      return 190
    if (t.key === 'Sports / Wrestling' && /wrestling|wwe|mfn night/.test(words)) return 200
    let value = t.category === p.category ? 45 : 0
    if (matches(t.category)) value += 24
    if (matches(t.name)) value += 32
    for (const k of t.parts) {
      if (matches(k.replace(/s$/, ''))) value += 4
      if (words.includes('no ' + k.toLowerCase())) value -= 45
    }
    if (t.category === 'Hotels' && /\b(hotels?|resorts?|hostels?)\b/i.test(words)) value += 50
    if (t.category === 'Restaurants' && /restaurant|cafe|pizzeria/i.test(words)) value += 45
    if (t.category === 'Dashboard' && /dashboard/i.test(words)) value += 45
    if (t.category === 'Travel' && /travel|tourism/i.test(words)) value += 30
    if (t.category === 'E-Commerce' && /store|shop|commerce/.test(words)) value += 25
    if (
      t.key === 'Booking System / Appointments' &&
      /\bbook (?:a |an )?(?:\w+ ){0,2}(?:repairs?|services?|appointments?|visits?)\b/i.test(p.request)
    )
      value += 65
    if (t.category === 'Corporate' && ['Website', 'Other'].includes(p.category)) value += 1
    if (t.category === 'SaaS' && ['Mobile App', 'Web App'].includes(p.category)) value += 1
    return value
  }
  return templates
    .map((t) => ({ t, value: score(t) }))
    .sort((a, b) => b.value - a.value)
    .map((a) => a.t)
}
const sequences = ['012', '0b12', '1a02', '02f1', 's102', '0q21', '21t0', '1f0b2', 'g021', '2s01q']
const artDirection: Record<string, [number, string, string]> = {
  'Restaurants / Bakery': [19, '#913b1d', '#fffaf2'],
  'Restaurants / Café': [3, '#613921', '#f8f1ea'],
  'Restaurants / Pizzeria': [2, '#b22518', '#fff5db'],
  'Travel / Adventure': [2, '#245240', '#f3f6ef'],
  'Travel / Island tours': [0, '#026e82', '#f3fcff'],
  'Hotels / Resorts': [3, '#196259', '#faf9f4'],
  'Hotels / Boutique stays': [19, '#793828', '#fffaf4'],
  'E-Commerce / Jewellery': [10, '#d4a34c', '#151314'],
  'Architecture / Interiors': [3, '#664c39', '#faf7f2'],
  'Creative / 3D showcase': [24, '#4932b1', '#efedff'],
}
export const templateTheme = (t: Template) => {
  const palette = artDirection[t.key]
  if (palette) {
    const [index, primary, background] = palette
    return { ...themes[index], primary, background }
  }
  return themes[
    t.c === 0 && t.i === 0 ? 0 : t.key === 'Sports / Wrestling' ? 28 : (t.c * 5 + t.i * 3) % 28
  ]
}
function saleFor(p?: Project) {
  if (p?.category !== 'E-Commerce') return ''
  const kind = p.items.find((i) => i.id === 'sale-kind')
  return kind ? kind.answer.slice(0, 120) : salesSubject(p.request)
}
export function compose(t: Template, p?: Project): Design {
  const shop = t.key === 'E-Commerce / Electronics',
    sport = t.key === 'Sports / Wrestling'
  const look = direction(t)
  const product = t.category === 'E-Commerce' ? saleFor(p) : ''
  const apples = !!product && /\bapples\b/i.test(product)
  const electronic = shop && /Apple devices|Apple accessories|iPhone|iPad|MacBook/i.test(product)
  const apparel = clothing.test(product)
  const variants = chosen(p, 'sale-variants')
  const order = (p?.request || '') + ' ' + (p?.items.find((i) => i.id === 'sale-order')?.answer || '')
  const direct =
    t.category === 'E-Commerce' && /whatsapp only|enquir(?:y|ies) only|external checkout/i.test(order)
  const whatsapp = direct && /whatsapp only/i.test(order)
  const checkout = direct && /external checkout/i.test(order)
  const info =
    p?.items
      .filter((i) => i.status === 'Confirmed')
      .map((i) => i.answer || i.detail)
      .join(' ') || ''
  const excluded =
    (p?.request || '') +
    ' ' +
    info +
    ' ' +
    (p?.items
      .filter((i) => i.approval === 'Rejected')
      .map((i) => 'exclude ' + i.answer)
      .join(' ') || '')
  const title = sport ? (/mfn night/i.test(excluded) ? 'MFN NIGHT' : t.name) : t.name
  const head = shop
    ? block('Header')
    : block(
        'Header',
        {
          title: sport ? title : t.name,
          items: ['Home', ...t.parts.map(displayName)],
          features: ['Search', 'Hamburger'],
          icon: sport ? 'trophy' : 'layers-intersect',
        },
        t.i % 5,
      )
  const hero = shop
    ? block('Hero')
    : block(
        'Hero',
        {
          title: sport ? title : look.title,
          body: sport ? 'The main event awaits.' : look.body,
          label: sport ? 'View Matches' : look.label,
          secondary: '',
          fit: 'cover',
          image: sport ? 'arena' : look.image(0),
          ...(!sport
            ? {
                imgRadius: [16, 0, 0, 18, 28, 0, 14, 0, 22, 10][t.i],
                media: t.i === 6 ? [look.image(1), look.image(2)] : [],
                ...(t.i === 4 ? { layout: 'Split screen' } : {}),
                ...(t.i === 9 ? { layout: 'Image left' } : {}),
                ...(t.i === 5 ? { layout: 'Editorial' } : {}),
                ...(t.i === 0 || t.i === 7 ? { tagline: t.category.toUpperCase() } : {}),
              }
            : {}),
        },
        sport ? 2 : t.i,
      )
  if (product) {
    const name = product.charAt(0).toUpperCase() + product.slice(1)
    const units = p?.items.find((i) => i.id === 'sale-units')?.answer.slice(0, 400)
    const models = p?.items.find((i) => i.id === 'sale-models')?.answer.slice(0, 400)
    const headline = apples ? 'Fresh apples' : name
    Object.assign(head.props, {
      title: headline,
      items: ['Home', 'Products', direct ? 'Contact' : 'Cart'],
      icon: apples ? 'apple' : 'shopping-bag',
    })
    Object.assign(hero.props, {
      title: headline,
      body:
        apparel && variants
          ? 'Choose your options: ' + variants.toLowerCase() + '.'
          : apples
            ? units
              ? 'Choose your apples · ' + units
              : 'Explore the selection and pick your favourite variety.'
            : models
              ? 'Explore ' + models
              : 'Browse our collection of ' + product + '.',
      label: whatsapp
        ? 'Order on WhatsApp'
        : checkout
          ? 'Continue to checkout'
          : direct
            ? 'Get in touch'
            : 'Browse products',
      secondary: '',
      action: whatsapp ? 'WhatsApp' : checkout ? 'External checkout' : direct ? 'Contact' : 'Products',
      image: apples ? 'photo:br-orchard' : electronic ? 'photo:br-computer' : hero.props.image,
      fit: 'cover',
    })
  }
  const extra: Record<string, Kind> = {
    a: 'About',
    f: 'Features',
    b: 'Benefits',
    q: 'FAQ',
    s: 'Statistics',
    g: 'Gallery',
    t: 'Testimonials',
  }
  const part = (k: Kind, offset = 0) =>
    block(
      k,
      {
        ...(k === 'Cart' && apparel
          ? {
              items: [
                product + ' | Price to be confirmed',
                'Shipping | To be confirmed',
                'Total | To be confirmed',
              ],
            }
          : {}),
        ...(k === 'Checkout' && apparel && chosen(p, 'payments')
          ? {
              fields: [
                ...fieldsFor('Payment').map((f) =>
                  f.type === 'select' ? { ...f, required: true, options: chosen(p, 'payments') } : f,
                ),
                ...(/shipping|delivery/i.test(chosen(p, 'sale-delivery'))
                  ? [
                      {
                        ...fieldsFor('Custom')[0],
                        label: 'Shipping address',
                        placeholder: 'Shipping address',
                      },
                    ]
                  : []),
              ],
              label: 'Place order',
              title: chosen(p, 'account') === 'Guest only' ? 'Guest checkout' : 'Checkout',
            }
          : {}),
        ...([
          'Gallery',
          'Cards',
          'Projects',
          'Articles',
          'Destinations',
          'Rooms',
          'Properties',
          'Menu',
          'Carousel',
          'Products',
        ].includes(k) && !shop
          ? {
              media: [look.image(1), look.image(2), look.image(3)],
              fit: 'cover',
              imgRadius: t.i % 2 ? 0 : 12,
              columns: t.i % 4 === 3 ? 2 : 3,
              ...([
                'Gallery',
                'Carousel',
                'Cards',
                'Products',
                'Destinations',
                'Projects',
                'Properties',
              ].includes(k)
                ? { items: look.captions }
                : {}),
              ...(k === 'Menu' && t.name === 'Bakery'
                ? { items: ['Raspberry cake', 'Pastries', 'Cupcakes'] }
                : {}),
            }
          : {}),
        ...(k === 'Products' && apples
          ? {
              title: 'Shop apples',
              items: ['Fresh apples', 'Apple baskets', 'Market selection'],
              media: ['photo:br-red-apples', 'photo:br-orchard', 'photo:br-fruit-market'],
              fit: 'cover',
              columns: 3,
            }
          : {}),
        ...(k === 'Products' && product && !apples
          ? {
              title: product,
              items: (p?.items.find((i) => i.id === 'sale-models')?.answer || product)
                .split(', ')
                .slice(0, 40)
                .map((s) => s.slice(0, 200)),
              media: apparel
                ? [/\b(?:t[- ]?shirts?|tees)\b/i.test(product) ? 'product:4' : look.image(0)]
                : electronic
                  ? ['photo:br-computer', 'photo:br-hardware', 'photo:br-headphones']
                  : [look.image(1), look.image(2), look.image(3)],
            }
          : {}),
        ...(k === 'Benefits' && !shop ? { items: t.parts.map(displayName) } : {}),
        ...(k === 'About'
          ? { title: 'About ' + t.name, body: look.body, image: look.image(2), fit: 'cover' }
          : {}),
        ...(['Services', 'Features'].includes(k)
          ? { items: [t.name + ' overview', 'How it works', 'Get in touch'] }
          : {}),
      },
      (t.i + offset + t.c * 3) % counts[k],
    )
  const chatBakery = t.key === 'Restaurants / Bakery' && chatOnly(p)
  if (chatBakery) {
    Object.assign(head.props, { items: ['Home', 'Gallery', 'Contact'], features: ['Hamburger'] })
    Object.assign(hero.props, {
      title: 'From our bakery',
      body: 'Browse the gallery and ask us about your order.',
      label: 'Ask on WhatsApp',
      action: 'WhatsApp',
    })
  }
  const context = p ? intent(p) : ''
  const classes = t.key === 'Fitness / Classes' && p && classSite(context)
  const service =
    t.category === 'Beauty' &&
    p &&
    serviceBooking(context) &&
    !/\b(?:sell|store|products?|cart|checkout)\b/i.test(p.request)
  const planned = new Map<string, Block>()
  if (service) {
    const mode = chosen(p, 'booking-path') || chosen(p, 'follow-reserve')
    const outside = offsiteBooking(p)
    const instant = mode === 'Book an available time instantly'
    const label = outside ? mode : instant ? 'Book a time' : 'Request a time'
    const haircut = /\bhair ?cuts?\b/i.test(context)
    const options = haircut ? 'Haircut' : 'Service to be confirmed'
    const fields = fieldsFor('Booking')
    fields[0].options = options
    const reply = chosen(p, 'follow-reply')
    if (/WhatsApp|Text message|Phone call/i.test(reply))
      Object.assign(fields[3], { type: 'tel', label: 'Phone number', placeholder: 'Phone number' })
    if (/customer chooses/i.test(chosen(p, 'follow-staff')))
      fields.splice(1, 0, {
        ...fields[0],
        type: 'text',
        label: 'Preferred staff member',
        placeholder: 'Name',
        options: '',
      })
    const duration = chosen(p, 'follow-duration')
    const hours = chosen(p, 'follow-hours')
    planned.set(
      'Services',
      block('Services', {
        items: [duration && !outside && duration.length < 80 ? options + ' · ' + duration : options],
      }),
    )
    if (!outside)
      planned.set(
        'Appointments',
        block('Appointments', {
          title: label,
          label,
          fields,
          ...(hours ? { body: hours.slice(0, 450) } : {}),
          success: instant ? 'Booking confirmed.' : 'Request received. Please wait for confirmation.',
        }),
      )
    Object.assign(head.props, { items: ['Home', ...planned.keys()], features: ['Hamburger'] })
    Object.assign(hero.props, {
      title: haircut ? 'Book a haircut' : t.name,
      body: outside
        ? 'Contact us to arrange a visit.'
        : instant
          ? 'Choose an available appointment.'
          : 'Choose a preferred time and wait for our reply.',
      label,
      action: outside ? mode : 'Appointments',
    })
  }
  if (classes) {
    const trial = trialForm(p.items)
    if (!/\b(?:no|without) (?:a )?(?:class )?(?:times|timings|schedule|timetable)\b/i.test(excluded))
      planned.set(
        'Timetable',
        block('Schedule', { title: 'Class timetable', items: ['Class | Time to be confirmed'] }),
      )
    if (trial) {
      const labels = chosen(p, 'trial-fields')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const fields = labels.length
        ? labels.slice(0, 50).map((s) => ({
            ...fieldsFor('Custom')[0],
            label: s.slice(0, 80),
            placeholder: s.slice(0, 80),
            type: /email/i.test(s) ? ('email' as const) : ('text' as const),
            required: false,
          }))
        : fieldsFor('Contact')
      planned.set(
        'Trial request',
        block('Form', {
          form: 'Custom',
          title: 'Request a trial',
          fields,
          label: 'Send request',
          success: 'Trial request sent. Your place is not confirmed yet.',
        }),
      )
    }
    Object.assign(head.props, {
      title: /\bdance\b/i.test(p.request) ? 'Dance Studio' : 'Classes',
      items: ['Home', ...planned.keys()],
      features: ['Hamburger'],
    })
    Object.assign(hero.props, {
      title: 'Find a class',
      body: trial ? 'Explore class times and request a trial.' : 'Find a class that fits your week.',
      label: trial ? 'Request a trial' : 'See class times',
      action: trial ? 'Trial request' : 'Timetable',
    })
  }
  const pieces =
    classes || service
      ? [...planned.values()]
      : chatBakery
        ? [
            part('Gallery'),
            block('CTA', {
              title: 'Ask about an order',
              body: 'Tell us what you have in mind.',
              label: 'Message on WhatsApp',
              action: 'WhatsApp',
            }),
          ]
        : product
          ? [part('Products'), ...(direct ? [block('Contact')] : [])]
          : sport
            ? [
                block('Countdown'),
                block('Matches', { columns: 2 }),
                block('Roster', { columns: 4 }),
                block('Schedule'),
              ]
            : shop
              ? [
                  block('Benefits'),
                  block('Categories'),
                  block('Banner'),
                  block('Products', { columns: 3 }),
                ]
              : [...sequences[t.i]].map((s, i) => {
                  const suggested = extra[s]
                  return part(
                    suggested ? (t.parts.includes(suggested) ? 'CTA' : suggested) : t.parts[Number(s)],
                    i,
                  )
                })
  const add = (k: Kind) => {
    if (!pieces.some((b) => b.type === k)) pieces.push(block(k))
  }
  if (/predictions/i.test(info) && !/no predictions/i.test(excluded)) add('Predictions')
  if (/sell tickets|ticket booking/i.test(info) && !/no ticket/i.test(excluded)) add('Appointments')
  if (/contact form/i.test(info)) add('Contact')
  if (/merchandise/i.test(info)) add('Products')
  if (/login/i.test(info) && !/no login/i.test(excluded)) add('Login')
  if (/gallery/i.test(info)) add('Gallery')
  if (/faq/i.test(info)) add('FAQ')
  if (/shopping cart/i.test(info)) add('Cart')
  const sections = chosen(p, 'sections')
  const extras: Record<string, Kind> = {
    'Featured main event': 'Banner',
    'Championship titles': 'Cards',
    'Results and highlights': 'Gallery',
    Sponsors: 'Team',
    Venue: 'Map',
    Lineup: 'Speakers',
    'Featured work': 'Projects',
  }
  for (const [label, kind] of Object.entries(extras))
    if (sections.includes(label))
      pieces.push(
        block(kind, {
          title: label,
          image: '',
          media: [],
          label: '',
          body: 'Details to be confirmed',
          items: [],
        }),
      )
  for (const [label, kind] of Object.entries({
    'Product grid': 'Products',
    'Doctor profiles': 'Doctors',
    About: 'About',
    Services: 'Services',
    Testimonials: 'Testimonials',
    Contact: 'Contact',
    'Event countdown': 'Countdown',
    'Event schedule': 'Schedule',
    'social links': 'Social',
  }))
    if (sections.includes(label)) add(kind as Kind)
  const deny = p ? exclusions(projectContext(p)) : undefined
  if (deny?.guest) head.props.features = head.props.features.filter((f) => f !== 'Login')
  if (direct || deny?.sales) head.props.features = head.props.features.filter((f) => f !== 'Cart')
  const allowed = (b: Pick<Block, 'type'>) =>
    !(
      (deny?.guest && ['Login', 'Registration'].includes(b.type)) ||
      ((direct || deny?.sales) && ['Cart', 'Checkout'].includes(b.type)) ||
      (deny?.payments && b.type === 'Checkout') ||
      (deny?.newsletter && b.type === 'Newsletter') ||
      (b.type === 'Login' && /no login|without login/i.test(excluded)) ||
      (b.type === 'Checkout' && /no payments|without payments/i.test(excluded)) ||
      new RegExp('(?:no|without|exclude) (?:a )?' + b.type + '\\b', 'i').test(excluded)
    )
  const foot = () => block('Footer', { body: '© ' + head.props.title }, t.i % 6)
  if (/(?:no|without) (?:a )?login/i.test(excluded))
    head.props.features = head.props.features.filter((a) => a !== 'Login')
  const hiddenLinks = t.parts.filter((k) => !allowed({ type: k })).map(displayName)
  head.props.items = head.props.items.filter((text) => !hiddenLinks.includes(text))
  const content = [head, hero, ...pieces, foot()].filter(allowed)
  const pages = [{ name: 'Homepage', id: crypto.randomUUID(), content }]
  if (!/single.page|one.page/i.test(excluded)) {
    const requestedPages = chosen(p, 'page-names') || chosen(p, 'pages')
    for (const [name, b] of planned) {
      if (!requestedPages.toLowerCase().includes(name.toLowerCase()) || !allowed(b)) continue
      pages.push({
        name,
        id: crypto.randomUUID(),
        content: [
          block('Header', { ...head.props, id: crypto.randomUUID() }),
          block(b.type, { ...b.props, id: crypto.randomUUID() }),
          foot(),
        ],
      })
    }
    const types: Kind[] =
      classes || service
        ? []
        : chatBakery
          ? ['Gallery']
          : direct
            ? ['Products', 'Contact']
            : shop || product
              ? ['Products', 'Cart', 'Checkout']
              : t.parts.slice(0, 1 + (t.i % 3))
    for (const k of types) {
      const other = part(k)
      if (allowed(other))
        pages.push({
          name: displayName(k),
          id: crypto.randomUUID(),
          content: [block('Header', { ...head.props, id: crypto.randomUUID() }), other, foot()].filter(
            allowed,
          ),
        })
    }
  }
  const requested = p?.items.find((i) => i.title === 'Design style' && i.approval === 'Approved')?.answer
  const aliases: Record<string, string> = {
    'Clean and minimal': 'Minimal',
    'Bold and energetic': 'Bold',
    'Classic and professional': 'Classic',
    'Playful and colourful': 'Pastel',
    'Championship gold': 'Luxury',
    Underground: 'Dark Mode',
    'Modern sports': 'Futuristic',
  }
  const picked = themes.find(
    (x) => requested && (aliases[requested] || requested).toLowerCase() === x.theme.toLowerCase(),
  )
  const design = { template: t.key, pages, theme: picked || templateTheme(t), assets: [] }
  return picked ? applyTheme(design, picked) : design
}
export { parseEdit } from './edits'
