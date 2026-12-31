import { item, type Item, type Project } from './model'
import { bakery, chosen, classSite, offsiteBooking, serviceBooking, trialForm } from './intake'
import { intent, interpret } from './language'
import { agreed } from './scope'
import { clothing, salesSubject } from './store-discovery'
import { plan } from './editor/plan'

// Rebuild only the dependent questions. Keep edits on surviving branches and
// remove linked checklist entries if their parent answer no longer applies.
export function adapt(p: Project): Project {
  const original = interpret(p.request)
  const method = chosen(p, 'booking-path') || chosen(p, 'follow-reserve')
  const retired = new Set(
    p.items
      .filter(
        (i) =>
          i.id.startsWith('model-') &&
          i.title === 'Delayed booking response' &&
          (offsiteBooking(p) || /instant/i.test(method)),
      )
      .map((i) => i.id),
  )
  const real = p.items.filter((i) => !i.id.startsWith('follow-') && !retired.has(i.id))
  const active: Item[] = []
  const text = intent({ ...p, items: real })
  const answer = (id: string) => chosen(p, id)
  function ask(
    key: string,
    title: string,
    question: string,
    options: string[] = [],
    priority: Item['priority'] = 'Important',
    multi = false,
    kind: Item['kind'] = 'Features',
  ) {
    const id = 'follow-' + key
    const old = p.items.find((q) => q.id === id)
    if (
      real.some((q) => q.title === title || q.question === question) ||
      active.some((q) => q.id === id)
    )
      return
    if (real.length + active.length >= 245) return
    active.push(
      old ??
        item(title, {
          id,
          question,
          options,
          priority,
          multi,
          kind,
          skipped: p.mode === 'Let BR Decide',
        }),
    )
  }
  const services = serviceBooking(text)
  const booking =
    services ||
    /(?:make a booking|book appointments|reserve a time|book a (?:visit|session|service)|appointment booking)/i.test(
      text,
    )
  const path = answer('booking-path') || answer('follow-reserve') || answer('slots')
  if (
    booking &&
    !real.some((i) => i.id === 'booking-path' || i.id === 'slots') &&
    !/no (?:online )?(?:bookings?|appointments?)/i.test(text)
  )
    ask(
      'reserve',
      'Reservation method',
      'How should a customer secure a time?',
      [
        'Request a time for staff approval',
        'Book an available time instantly',
        'Call to book',
        'Use another booking service',
      ],
      'Critical',
    )
  if (path && (booking || answer('slots'))) {
    if (offsiteBooking(p) || /phone|external|call to book|another booking/i.test(path)) {
      if (/phone|call/i.test(path))
        ask(
          'call',
          'Booking calls',
          'When should people call, and what should they see outside opening hours?',
          [],
          'Critical',
        )
      else
        ask(
          'provider',
          'Booking service',
          'Which booking service should open, and where should the button take visitors?',
          [],
          'Critical',
        )
    } else {
      if (
        !/\b(?:opens?|open from|hours are|mon(?:day)?\s*[-–]|[0-9] ?(?:am|pm) (?:to|[-–]) )/i.test(text)
      )
        ask(
          'hours',
          'Working hours',
          'Which days and times should be available for appointments?',
          [],
          'Critical',
          false,
          'Constraints',
        )
      if (
        !/\b\d+[- ]*(?:min(?:ute)?s?|hours?)\s*(?:each|per|slots?|sessions?|appointments?|haircuts?|visits?)\b|(?:haircut|appointment|visit)s? (?:take|last|is|are)s? \d+ (?:minutes?|hours?)/i.test(
          text,
        )
      )
        ask(
          'duration',
          'Appointment length',
          'How long should we reserve for each visit?',
          ['15 minutes', '30 minutes', '45 minutes', 'Different for each service'],
          'Critical',
          false,
          'Constraints',
        )
      if (answer('follow-duration') === 'Different for each service')
        ask(
          'lengths',
          'Service durations',
          'Which services will you offer and how long does each take?',
          [],
          'Critical',
          false,
          'Constraints',
        )
      if (!/only (?:one (?:staff|stylist|person)|me)|i work alone/i.test(text))
        ask(
          'staff',
          'Staff availability',
          'Who can take an appointment?',
          [
            'Only me',
            'First available team member',
            'Customer chooses a staff member',
            'Depends on the service',
          ],
          'Critical',
        )
      if (/team member|staff member|depends/i.test(answer('follow-staff')))
        ask(
          'roster',
          'Staff schedules',
          'Who updates each staff member’s available times?',
          ['Each staff member', 'The manager', 'Reception', 'An existing calendar'],
          'Critical',
          false,
          'Responsibilities',
        )
      if (/staff|approval|manual/i.test(path))
        ask(
          'reply',
          'Request updates',
          'How should the customer hear that staff accepted or declined the time?',
          ['Email', 'WhatsApp', 'Text message', 'Phone call'],
          'Critical',
        )
      else if (/instant/i.test(path))
        ask(
          'availability',
          'Live availability',
          'Where should the website check for free times before promising a slot?',
          ['Website calendar', 'Shared calendar', 'Existing booking tool', 'Staff rota'],
          'Critical',
        )
      if (!/cancell?ation policy|cannot cancel|no cancellations/i.test(text))
        ask(
          'cancel',
          'Cancellation policy',
          'What should customers be able to do if their plans change?',
          ['Call us', 'Cancel online', 'Reschedule online', 'Neither after confirmation'],
        )
      if (/cancel online|reschedule online/i.test(answer('follow-cancel')))
        ask(
          'cutoff',
          'Change deadline',
          'How close to the appointment can a customer change it?',
          [],
          'Important',
          false,
          'Constraints',
        )
      if (/deposit|in full online/i.test(answer('booking-fee')))
        ask(
          'deposit',
          'Booking refunds',
          'What happens to a payment if the appointment is cancelled?',
          [],
          'Critical',
        )
      if (!/\b(?:no (?:appointment )?reminders?|remind .* (?:day|hour) before)\b/i.test(text))
        ask(
          'reminders',
          'Appointment reminders',
          'Would a reminder help customers remember their appointment?',
          ['No reminders', 'The day before', 'An hour before', 'Let customers choose'],
          'Optional',
        )
    }
  }
  if (bakery(text)) {
    if (!/flavou?rs? (?:are|include)|cake menu includes/i.test(text))
      ask(
        'menu',
        'Bakery selection',
        'Which cakes or other items should people see first?',
        [],
        'Important',
      )
    ask(
      'custom',
      'Custom orders',
      'What can customers personalise?',
      ['Nothing, fixed menu', 'Flavour', 'Size or portions', 'Decoration or message'],
      'Important',
      true,
    )
    if (/decoration|message/i.test(answer('follow-custom')))
      ask('decoration', 'Design references', 'How should the customer share a decoration idea?', [
        'Describe it in chat',
        'Send a photo in chat',
        'Add a note to the enquiry',
        'Discuss by phone',
      ])
    if (
      !real.some((i) => i.id === 'sale-delivery') &&
      !/\b(?:pickup only|collection only|delivery only|no delivery|no pickup)\b/i.test(text)
    )
      ask('fulfil', 'Pickup and delivery', 'How will customers receive an order?', [
        'Pickup only',
        'Delivery only',
        'Both pickup and delivery',
        'Agree in chat',
      ])
    if (!/\b(?:lead time|days? in advance|hours? notice)\b/i.test(text))
      ask(
        'notice',
        'Order notice',
        'How far in advance should customers request an order?',
        [],
        'Important',
        false,
        'Constraints',
      )
  }
  if (classSite(text) && (answer('class-times') || trialForm(real))) {
    if (!/no (?:class )?(?:times|schedule|timetable)/i.test(text))
      ask(
        'schedule',
        'Timetable owner',
        'Who will update class times when a session changes?',
        ['Reception', 'Each instructor', 'Studio owner', 'Existing calendar'],
        'Important',
        false,
        'Responsibilities',
      )
    ask('capacity', 'Full classes', 'What should a family see when a class is full?', [
      'Join a waiting list',
      'Suggest another class',
      'Show full and stop requests',
      'Ask reception',
    ])
    if (/wait/i.test(answer('follow-capacity')))
      ask('wait', 'Waiting list', 'When a place opens, who should receive the offer first?', [
        'First on the list',
        'Staff choose',
        'Everyone on the list',
        'By age group',
      ])
  }
  if (
    /fill in an enquiry form/i.test(answer('chat-path')) ||
    (/send an enquiry|generate leads|contact form/i.test(text) &&
      !/no contact form/i.test(text) &&
      !real.some((i) => i.id === 'trial-fields'))
  ) {
    if (!/\b(?:form fields|collect their|fields include)\b/i.test(text))
      ask(
        'fields',
        'Enquiry fields',
        'Which details should visitors provide when they contact you?',
        ['Name', 'Email address', 'Phone number', 'Message'],
        'Critical',
        true,
      )
    if (
      answer('follow-fields') &&
      !real.some((i) => i.id === 'behaviour') &&
      !/form (?:should |will )?(?:email|send|notify)/i.test(text)
    )
      ask(
        'destination',
        'Enquiry delivery',
        'Who should receive a new enquiry, and how?',
        [],
        'Critical',
      )
  }
  const store =
    p.category === 'E-Commerce' || /buy online|sell online|online shop|online store/i.test(text)
  if (store && !real.some((i) => i.id === 'sale-kind' && !agreed(i))) {
    const variants = answer('sale-variants')
    const product = salesSubject(p.request) || answer('sale-kind') || answer('goal')
    if (clothing.test(product) && /size/i.test(variants))
      ask('sizes', 'Available sizes', 'Which sizes should customers be able to choose?', [], 'Critical')
    if (clothing.test(product) && /colou?r/i.test(variants))
      ask('colours', 'Available colours', 'Which colours should be listed at launch?', [], 'Critical')
    if (
      !/digital download|licence key|digital delivery/i.test(text) &&
      !/whatsapp only|enquiry only/i.test(text)
    ) {
      ask(
        'returns',
        'Returns policy',
        'What should a customer do to return or exchange an item?',
        ['Contact the seller', 'Request a return online', 'Exchange only', 'No returns'],
        'Important',
      )
      if (/online/i.test(answer('follow-returns')))
        ask(
          'return-date',
          'Return window',
          'How many days after delivery can a return be requested?',
          [],
          'Important',
          false,
          'Constraints',
        )
    }
    if (!/who manages|manag(?:e|es) (?:the )?(?:inventory|stock|products)/i.test(text))
      ask(
        'inventory',
        'Catalogue owner',
        'Who should update products, prices and availability?',
        ['Store owner', 'Store staff', 'Supplier', 'Existing inventory system'],
        'Important',
        false,
        'Responsibilities',
      )
    if (/owner|staff/i.test(answer('follow-inventory')))
      ask('admin', 'Store management', 'Where should the team manage products and orders?', [
        'A dashboard on this site',
        'An existing store dashboard',
        'A spreadsheet import',
        'Developer handles updates',
      ])
    if (!product && !real.some((i) => i.id === 'goal' && !agreed(i)))
      ask('product', 'Product range', 'Which products or services will you sell?', [], 'Critical')
  }
  const delivery =
    answer('sale-delivery') ||
    answer('delivery') ||
    answer('follow-fulfil') ||
    (/delivery only|national shipping/i.test(original) ? original : '')
  if (
    delivery &&
    !/^(?:pickup only|no delivery|agree in chat)$/i.test(delivery) &&
    /shipping|delivery|nationwide|international|local only/i.test(delivery)
  ) {
    if (!/free (?:shipping|delivery)|flat (?:shipping|delivery) fee|shipping included/i.test(text))
      ask(
        'shipping',
        'Shipping charges',
        'How should customers see the delivery cost?',
        ['Free delivery', 'Flat fee', 'By location', 'By weight'],
        'Important',
      )
    if (/by location/i.test(answer('follow-shipping')))
      ask(
        'areas',
        'Delivery areas',
        'Which areas do you deliver to and what does each cost?',
        [],
        'Important',
        false,
        'Constraints',
      )
  }
  if (/^(?:account required|optional account)$/i.test(answer('account')))
    ask(
      'history',
      'Account features',
      'What should a signed-in customer be able to see?',
      ['Order history', 'Saved addresses', 'Saved items', 'Return requests'],
      'Important',
      true,
    )
  if (answer('ticket-type') && /paid|sell tickets/i.test(text))
    ask('soldout', 'Sold-out tickets', 'What should visitors see if tickets sell out?', [
      'Sold out',
      'Waiting list',
      'Next event',
      'Other ticket categories',
    ])
  const keep = new Set(active.map((i) => i.id))
  const tasks = p.tasks.filter(
    (t) => !retired.has(t.link) && (!t.link?.startsWith('follow-') || keep.has(t.link)),
  )
  const next = { ...p, items: [...real, ...active], tasks }
  if (p.technical && !p.skipTechnical) {
    next.technical = plan(next, p.technical.mode, p.technical.rows)
  }
  return next
}
