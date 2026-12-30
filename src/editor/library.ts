import {
  counts,
  kinds,
  type Kind,
  type Block,
  type Field,
  type Tokens,
  type Props,
  formTypes,
} from './schema'
import family from './fonts.json' with { type: 'json' }
export const fonts = ['Poppins', 'Inter', ...family]
export const fontCSS = family
  .map(
    (f) =>
      "@font-face{font-family:'" +
      f +
      "';font-display:swap;src:url(/fonts/" +
      f.toLowerCase().replaceAll(' ', '-') +
      '.woff2)}',
  )
  .join('')
export const font = (name: string) =>
  name === 'Inter' ? 'Inter Variable' : fonts.includes(name) ? name : 'inherit'
export const buttons = [
  'Rounded (Filled)',
  'Outlined',
  'Square',
  'Pill',
  'Gradient',
  'Transparent',
  'Glass',
  'Neumorphic',
  'Floating',
  'Icon',
  'Animated',
  'Underlined',
]
export const themes: Tokens[] = [
  ['Modern Clean', '6C3AF2', 'Poppins'],
  ['Minimal', '343438', 'Inter'],
  ['Bold', 'D64925', 'Archivo Black'],
  ['Classic', '30578D', 'Lora'],
  ['Glassmorphism', '6953F2', 'Outfit', 'EDEFFF'],
  ['Neumorphism', '4663A5', 'Nunito', 'E2E8F1'],
  ['Minimalism', '111827', 'DM Sans'],
  ['Material Design', '00766D', 'Roboto'],
  ['Flat Design', '057AAC', 'Lato'],
  ['Modern Corporate', '1340AA', 'Manrope'],
  ['Luxury', 'B58B43', 'Cinzel', '151314'],
  ['Brutalism', '20181A', 'Anton', 'F9EAC5'],
  ['Neo-brutalism', 'E6453C', 'Space Grotesk', 'FFFAE1'],
  ['Dark Mode', '8863FD', 'Inter', '101322'],
  ['Light Mode', '2154D5', 'Figtree'],
  ['Gradient', '8426D4', 'Plus Jakarta Sans', 'FBF7FF'],
  ['Bento Grid', '4745C9', 'Space Grotesk', 'F5F6FF'],
  ['Retro', 'AE3D23', 'Alfa Slab One', 'FFE7AE'],
  ['Futuristic', '2F9DEE', 'Orbitron', '0C1729'],
  ['Editorial', '9C2639', 'Playfair Display', 'FFFDF7'],
  ['Soft UI', '8267D0', 'Quicksand', 'FAF7FF'],
  ['Monochrome', '191919', 'Geist', 'F6F6F6'],
  ['Pastel', '9D4973', 'Comfortaa', 'FFEEF5'],
  ['Clean SaaS', '493BEA', 'DM Sans'],
  ['3D-inspired', '375EDB', 'Sora', 'E9F2FF'],
  ['Cyberpunk', 'ED2582', 'Orbitron', '160E2B'],
  ['Professional Dashboard', '1961C0', 'Inter', 'F3F6FA'],
  ['Creative Portfolio', 'BF3422', 'Syne'],
  ['Cinematic arena', 'DA173D', 'Anton', '100C10'],
].map(([theme, c, heading, bg = 'FFFFFF'], i) => {
  const dark = parseInt(bg.slice(0, 2), 16) < 65,
    hard = [1, 2, 10, 11, 12, 17, 19, 21, 28].includes(i)
  return {
    theme,
    buttonScale: 1,
    primary: '#' + c,
    secondary: i === 0 ? '#3B82F6' : dark ? '#B859F2' : '#1C69C2',
    accent: i === 28 ? '#E8B350' : i === 0 ? '#A855F7' : dark ? '#83EEF2' : '#DA8442',
    background: '#' + bg,
    ink: dark ? '#FAFAFF' : '#11132D',
    heading,
    body: 'Inter',
    button: buttons[hard ? 2 : i === 4 ? 6 : i === 5 ? 7 : i === 15 ? 4 : i % 4],
    radius: hard ? 0 : i % 4 === 3 ? 30 : 12,
    depth: i === 5 ? 24 : hard ? 0 : 8,
    border: i === 11 || i === 12 ? 3 : 0,
    space: 24,
    headingWeight: i === 1 ? 450 : 700,
    bodyWeight: 400,
    pattern: '',
    gradient: i === 15 ? '1' : '',
    shadow: i === 12 ? 12 : i === 24 ? 24 : 0,
    motion: 0,
    hover: 1,
    line: 1.45,
    tracking: 0,
  }
})
export const presets: Record<string, string> = {
  Login: 'Email:email,Password:password',
  Registration: 'Name,Email:email,Password:password',
  Contact: 'Full name,Email:email,Message:textarea',
  Booking: 'Service:select,Date:date,Time:time,Email:email',
  Payment: 'Name,Payment method:select,Billing email:email',
  Survey: 'Rating:radio,Comments:textarea',
  Feedback: 'Email:email,Feedback:textarea',
  'Multi-step': 'Name,Email:email,Preference:select,Notes:textarea',
  Custom: 'Your answer',
  Newsletter: 'Email:email',
}
export function fieldsFor(form: Props['form']): Field[] {
  return presets[form].split(',').map((s, i) => {
    const [label, type = 'text'] = s.split(':')
    return {
      label,
      type: type as Field['type'],
      required: i === 0 || type === 'email',
      placeholder: label,
      rule: 'None',
      options:
        form === 'Payment'
          ? 'Card, UPI, Bank transfer'
          : form === 'Survey'
            ? 'Great, Good, Fair'
            : 'Option 1, Option 2, Option 3',
      step: form === 'Multi-step' && i >= 2 ? 2 : 1,
    }
  })
}
export const forms: Kind[] = [
  'Form',
  'Login',
  'Contact',
  'Appointments',
  'Newsletter',
  'Registration',
  'Checkout',
  'Input',
  'Search',
  'Dropdown',
]
export const mediaKinds: Kind[] = [
  'Hero',
  'Banner',
  'Image',
  'Video',
  'Gallery',
  'Products',
  'Cards',
  'Carousel',
  'About',
  'Roster',
  'Team',
  'Projects',
  'Properties',
  'Categories',
  'Icon',
]
export const arrangements = [
  'Single column',
  'Two columns',
  'Three columns',
  'Grid',
  'Bento grid',
  'Sidebar',
  'Full-width',
  'Card layout',
  'Split screen',
  'Masonry',
]
export const layouts: Partial<Record<Kind, string[]>> = {
  Header: [
    'Logo left',
    'Centred logo',
    'Sticky',
    'Transparent',
    'Floating',
    'Hamburger',
    'Mega menu',
    'Sidebar',
  ],
  Hero: [
    'Split screen',
    'Image left',
    'Fullscreen',
    'Centred',
    'Face-off',
    'Video',
    'Carousel',
    'Editorial',
    'Overlapping',
    'Minimal',
  ],
  Banner: ['Image + Text (Promo)', 'Image left', 'Centred', 'Full-width'],
  Footer: ['Simple', 'Multi-column', 'Newsletter', 'Social', 'Contact', 'Policies'],
  Button: buttons,
  Form: [...formTypes],
  Chart: ['Columns', 'Bars', 'Donut', 'Line', 'Area'],
  Cards: [
    'Product',
    'Profile',
    'Service',
    'Pricing',
    'Testimonial',
    'Image',
    'Statistics',
    'Editorial',
    'Event',
    'Project',
  ],
}
export const displayName = (k: Kind) =>
  (
    ({
      Banner: 'Banner Section',
      CTA: 'Call to action',
      Empty: 'Error & empty states',
      FAQ: 'FAQs',
      Matches: 'Match cards',
      Predictions: 'Fan predictions',
      Login: 'Login & registration',
      Hero: 'Hero section',
      Properties: 'Property listings',
    }) as Partial<Record<Kind, string>>
  )[k] || k
export const variantName = (k: Kind, i: number) => {
  const options = layouts[k] || arrangements
  return (
    options[i % options.length] +
    ' · ' +
    ['Clean', 'Tinted', 'Framed', 'Elevated', 'Contrast', 'Soft', 'Compact', 'Bold', 'Airy', 'Accent'][
      Math.floor(i / options.length)
    ]
  )
}
export function variant(k: Kind, i: number): Partial<Props> {
  const list = layouts[k] || arrangements
  const style = list[i % list.length],
    tone = Math.floor(i / list.length)
  return {
    variant: i,
    layout: style,
    stroke: tone === 1 ? '#b8acf6' : tone === 4 ? '#15142e' : undefined,
    columns: [1, 2, 3, 4, 3, 2, 1, 3, 2, 3][i % 10],
    align: ['Centred', 'Centred logo'].includes(style) ? 'center' : 'left',
    ...(k === 'Button'
      ? { btn: style, btnSize: [14, 16, 12, 19, 15][tone], btnRadius: [9, 12, 4, 20, 8][tone] }
      : {}),
    ...(k === 'Header'
      ? {
          features: [
            'Search',
            'Login',
            'Cart',
            ...(['Sticky', 'Hamburger', 'Mega menu', 'Transparent', 'Floating'].includes(style)
              ? [style]
              : []),
          ],
        }
      : {}),
    ...(k === 'Form' ? { form: style as Props['form'], fields: fieldsFor(style as Props['form']) } : {}),
    ...(k === 'Login'
      ? {
          form: i % 2 ? 'Registration' : 'Login',
          fields: fieldsFor(i % 2 ? 'Registration' : 'Login'),
          title: i % 2 ? 'Create account' : 'Welcome back',
        }
      : {}),
    ...(k === 'Input'
      ? { fields: [{ ...fieldsFor('Custom')[0], type: inputsForPreset[i % inputsForPreset.length] }] }
      : {}),
    ...(i === 0 || style === 'Single column' ? { columns: 1 } : {}),
    ...(forms.includes(k)
      ? { input: ['Rounded', 'Square', 'Pill', 'Filled', 'Underlined'][Math.floor(i / 2) % 5] }
      : {}),
    radius: tone === 2 ? 0 : 12,
    shadow: tone === 3 ? 16 : 0,
    border: tone === 2 ? 1 : tone === 1 ? 1 : tone === 4 ? 2 : 0,
    margin: tone === 1 ? 5 : tone === 4 ? 8 : 0,
  }
}
const inputsForPreset: Field['type'][] = [
  'text',
  'tel',
  'date',
  'email',
  'search',
  'number',
  'range',
  'color',
  'url',
  'textarea',
  'password',
  'select',
  'checkbox',
  'radio',
  'time',
  'file',
  'month',
  'week',
  'datetime-local',
]
const items: Partial<Record<Kind, string>> = {
  Cards: 'Featured story|Explore more,New collection|Discover now,Our story|About us',
  Leaderboard: 'Player A|120 pts,Player B|98 pts,Player C|75 pts',
  Team: 'Alex|Design,Jamie|Engineering,Jo|Operations',
  Speakers: 'Guest speaker|Keynote,Industry panel|Discussion',
  Map: 'Venue|Address to be confirmed,Directions|Plan your trip',
  Services: 'Strategy|Planning,Design|Prototyping,Delivery|Launch',
  Articles: 'Featured article|5 min,News|2 min,Interviews|8 min',
  Accordion: 'What is included?|Review your plan,Need help?|Contact our team',

  Header: 'Home,Shop,Categories,Deals',
  Benefits:
    'Free Shipping|On orders over $50,Secure Payment|100% protected,Easy Returns|Within 30 days,24/7 Support|We’re here for you',
  Categories: 'Electronics,Home & Living,Fashion,Fitness,Beauty',
  Products: 'Headphones|$99,Lounge Chair|$149,Everyday Tee|$24',
  Matches: 'Competitor A vs Competitor B|Main event,Challenger A vs Challenger B|Title match',
  Roster: 'Competitor A,Competitor B,Challenger A,Challenger B',
  Predictions: 'Competitor A,Competitor B',
  Schedule: 'Doors open|To be confirmed,Main event|To be confirmed',
  FAQ: 'Where do I start?|Choose an option above.,Can I make changes?|Contact our team.',
  Pricing: 'Starter|Free,Plus|$19,Pro|$49',
  Doctors: 'General practice,Paediatrics,Cardiology',
  Courses: 'Fundamentals,Applied skills,Advanced topics',
  Rooms: 'Standard,Deluxe,Suite',
  Menu: 'Starters,Mains,Desserts',
  Jobs: 'Design,Engineering,Operations',
  Footer: 'About,Contact,Privacy,Terms',
  Timeline: 'Discover,Design,Deliver',
  Testimonials: 'Easy to use|Sample review,Thoughtfully made|Sample review',
  Statistics: 'Active|128,New|24,Completed|78',
  Dashboard: 'Sessions|489,Visitors|307,Signups|81',
  Tabs: 'Overview,Details,Reviews',
  Table: 'Name|Status,Sample A|Active,Sample B|Pending',
  Social: 'Instagram,Facebook,LinkedIn',
  Chart: 'January|40,February|70,March|55,April|95',
  Sidebar: 'Home,Projects,Settings',
  Tracks: 'Opening track,Second track,Final track',
  Cart: 'Product|$29,Shipping|$5,Total|$34',
}
export function block(type: Kind, custom: Partial<Props> = {}, v = 0): Block {
  const form =
    (
      {
        Appointments: 'Booking',
        Registration: 'Registration',
        Checkout: 'Payment',
        Newsletter: 'Newsletter',
        Login: 'Login',
      } as Partial<Record<Kind, Props['form']>>
    )[type] || 'Contact'
  const base: Partial<Props> =
    type === 'Hero'
      ? {
          title: 'Discover\nEveryday Essentials',
          body: 'Shop the latest in tech, lifestyle, and more. Great products, better prices.',
          label: 'Shop Now',
          secondary: 'Explore Deals',
          image: 'product:0',
          padding: 26,
          vertical: 38,
        }
      : type === 'Banner'
        ? {
            title: 'New Arrivals\nUp to 40% Off',
            body: 'Fresh styles, top brands, and more.',
            image: 'product:1',
            label: 'Shop New In',
            vertical: 19,
            padding: 32,
          }
        : type === 'Header'
          ? { title: 'ShopMate', icon: 'shopping-bag', vertical: 16 }
          : type === 'Categories'
            ? {
                title: 'Shop by Category',
                media: [2, 3, 4, 5, 6].map((n) => 'product:' + n),
                columns: 5,
              }
            : type === 'Benefits'
              ? { title: '', vertical: 18 }
              : type === 'Footer'
                ? { title: 'Stay connected', body: '© Your brand' }
                : type === 'Countdown'
                  ? { title: 'Event countdown', body: 'Date to be confirmed' }
                  : type === 'CTA'
                    ? { title: 'Ready to get started?', label: 'Contact us' }
                    : type === 'Button'
                      ? { label: 'Get started' }
                      : type === 'Image'
                        ? { image: 'product:0' }
                        : type === 'Icon'
                          ? { image: 'icon:sparkles' }
                          : type === 'Text'
                            ? { title: 'Your headline', body: 'Add your text here.' }
                            : type === 'Empty'
                              ? { title: 'Nothing here yet', body: 'Return later for updates.' }
                              : type === 'Notification'
                                ? { title: 'Changes saved' }
                                : type === 'Modal'
                                  ? { label: 'Open dialog' }
                                  : {}
  const f = forms.includes(type) ? fieldsFor(form) : []
  if (type === 'Dropdown' || type === 'Search') {
    f.splice(0, f.length, {
      ...fieldsFor('Custom')[0],
      type: type === 'Dropdown' ? 'select' : 'search',
      label: type,
      placeholder: type,
    })
  }
  const props: Props = {
    id: crypto.randomUUID(),
    title: displayName(type),
    body: '',
    label: forms.includes(type) ? 'Continue' : '',
    secondary: '',
    variant: v,
    items: (
      items[type] ||
      (!forms.includes(type) &&
      ![
        'Hero',
        'Banner',
        'Image',
        'Text',
        'Button',
        'Divider',
        'Icon',
        'Countdown',
        'Video',
        'CTA',
        'Progress',
        'Empty',
        'Modal',
        'Notification',
        'Loading',
      ].includes(type)
        ? 'Explore,Discover,Connect'
        : '')
    )
      .split(',')
      .filter(Boolean),
    image: '',
    layout: 'Grid',
    radius: 12,
    padding: 22,
    vertical: 22,
    margin: 0,
    align: 'left',
    width: 100,
    height: 0,
    font: '',
    size: 0,
    weight: 0,
    line: 0,
    tracking: 0,
    opacity: 100,
    shadow: 0,
    border: 0,
    hover: 0,
    motion: 0,
    speed: 400,
    columns: 3,
    action: 'Next section',
    btn: '',
    btnSize: 0,
    btnRadius: 0,
    icon: '',
    iconSide: 'Right',
    alt: '',
    cropX: 50,
    cropY: 50,
    fit: 'contain',
    ratio: 'Auto',
    imgRadius: 0,
    imgWidth: 100,
    imgHeight: 0,
    zoom: 100,
    links: [],
    features: [],
    mobile: 'Stack',
    form,
    fields: f,
    success: 'Thanks! Preview complete.',
    error: 'Please check the fields.',
    input: 'Rounded',
    submit: 'Show success',
    pattern: '',
    gradient: '',
    media: [],
    ...variant(type, v),
    ...base,
    ...(type === 'Products' ? { media: ['product:0', 'product:3', 'product:4'] } : {}),
    ...(type === 'Cards' || type === 'Team'
      ? { media: ['icon:user', 'icon:star', 'icon:sparkles'] }
      : {}),
    ...custom,
  }
  return { type, props }
}
export const palette = (n: number) =>
  [0, 42, 292].map((delta, i) => {
    const hue = (n * 137.508 + delta) % 360
    const channel = (s: number) =>
      Math.round(
        255 *
          (0.5 -
            (0.33 - i * 0.018) *
              Math.max(-1, Math.min(((s + hue / 30) % 12) - 3, 9 - ((s + hue / 30) % 12), 1))),
      )
        .toString(16)
        .padStart(2, '0')
    return '#' + channel(0) + channel(8) + channel(4)
  })
export const gradient = (i: number) =>
  'linear-gradient(' + ((i * 29) % 360) + 'deg,' + palette(i).join(',') + ')'
export const pattern = (i: number, texture = false) => {
  const n = 4 + (i % 17),
    c = 'color-mix(in srgb, currentColor ' + (texture ? 5 + (i % 8) : 10 + (i % 12)) + '%,transparent)',
    angle = (i * 31) % 180
  return {
    backgroundImage: [
      'radial-gradient(' + c + ' 15%, transparent 18%)',
      'repeating-linear-gradient(' + angle + 'deg,' + c + ' 0 1px, transparent 1px ' + n + 'px)',
      'conic-gradient(' + c + ' 25%,transparent 25% 50%,' + c + ' 50% 75%,transparent 75%)',
      'radial-gradient(circle at 0 0,transparent 55%,' + c + ' 56% 60%,transparent 61%)',
    ][i % 4],
    backgroundSize: n * (texture ? 1 : 2) + 'px ' + n * (texture ? 1 : 2) + 'px',
  }
}
export const count = kinds.reduce((n, k) => n + counts[k], 0)
