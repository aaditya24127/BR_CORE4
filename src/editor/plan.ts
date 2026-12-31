import type { Project } from '../model'
import type { Technical } from './schema'
import { chatOnly, chosen, offsiteBooking, receptionEmail, serviceBooking } from '../intake.ts'
import { intent, interpret } from '../language.ts'
const decisions = [
  [
    'auth',
    'Authentication',
    'How should a visitor access the service?',
    'Guest access',
    'Email and password',
    'Social sign-in',
    'Guests can start faster. Accounts support private history.',
    'A visitor can access only the chosen sign-in methods.',
  ],
  [
    'roles',
    'Roles and permissions',
    'Who can view, edit and approve changes?',
    'Reader and administrator',
    'Owner, editor and reviewer',
    'Custom roles',
    'More roles give finer control but need more permission tests.',
    'A reader cannot change another user’s data.',
  ],
  [
    'data',
    'Data & recovery',
    'What must survive a lost device or failure?',
    'Back up project records daily',
    'Keep only session data',
    'Define a retention schedule',
    'Longer retention helps recovery but increases privacy obligations.',
    'Restore a sample record from a backup.',
  ],
  [
    'privacy',
    'Security & privacy',
    'How should personal files be handled?',
    'Private by default',
    'Explicitly shared files only',
    'No personal uploads',
    'Restricted access protects files but requires session checks.',
    'A revoked user cannot reopen a private file.',
  ],
  [
    'notify',
    'Notifications',
    'How should important changes reach users?',
    'In-app messages',
    'Email and in-app',
    'Optional SMS',
    'External channels need consent and delivery monitoring.',
    'Notify once per event and honour opt-outs.',
  ],
  [
    'performance',
    'Performance',
    'How should the site cope with busy periods?',
    'Lazy-load images',
    'Cache public pages',
    'Test peak traffic',
    'Caching improves delivery but can show stale data.',
    'Measure a typical page on mobile and verify its agreed loading target.',
  ],
  [
    'access',
    'Accessibility & mobile',
    'How should the interface adapt?',
    'Responsive with keyboard support',
    'Large text and high contrast',
    'Reduced motion by default',
    'Accessible controls require checks across screen sizes and input methods.',
    'Complete the primary journey using only a keyboard.',
  ],
  [
    'integrate',
    'Integrations',
    'Which systems must exchange data?',
    'No external sync',
    'CRM and email',
    'Analytics with consent',
    'A connected service adds downtime and data handling requirements.',
    'A disconnected service never blocks saving the draft.',
  ],
  [
    'deploy',
    'Deployment & maintenance',
    'Who releases updates and monitors errors?',
    'Managed hosting with rollback',
    'Client-managed hosting',
    'Staging and production',
    'A separate staging site reduces release risk but requires an extra environment.',
    'Restore the last working release without losing saved records.',
  ],
  [
    'retry',
    'Interrupted submission',
    'The connection drops during submission. What happens?',
    'Save a draft and retry safely',
    'Offer manual retry',
    'Queue for reconnection',
    'Automatic retries require duplicate protection.',
    'Retrying the same submission creates one record.',
  ],
  [
    'recovery',
    'Password recovery',
    'A user forgets their password. How do they recover access?',
    'Expiring email link',
    'Verified support request',
    'Provider-managed recovery',
    'Email recovery depends on access to the inbox.',
    'A used or expired recovery link cannot reset the password.',
  ],
  [
    'payments',
    'Payments',
    'Which checkout methods should be available?',
    'Online payments',
    'Cash on delivery',
    'Both',
    'Online payments require failure handling and refund decisions.',
    'Verify a successful payment before confirming an order.',
  ],
  [
    'charged',
    'Payment succeeded, order missing',
    'The payment cleared but the order failed. What should happen?',
    'Verify and retry order creation once',
    'Queue a manual review',
    'Refund if recovery fails',
    'Safe retries avoid duplicate charges. Manual review needs an owner.',
    'One payment produces at most one order. The customer receives a status update.',
  ],
  [
    'stock',
    'Last item race',
    'Two customers buy the final item simultaneously. Who gets it?',
    'Reserve during checkout',
    'First successful purchase',
    'Offer a waitlist',
    'Reservations reduce conflicts but need an expiry.',
    'One item is sold once and the other buyer sees availability.',
  ],
  [
    'refund',
    'Refunds and cancellation',
    'How do you handle cancellations?',
    'Staff review',
    'Automatic within an approved window',
    'Store credit',
    'Automatic refunds are faster but need eligibility checks.',
    'Every refund has a recorded reason and cannot be applied twice.',
  ],
  [
    'fan',
    'Voting limits',
    'How should fan predictions be counted?',
    'One vote per account',
    'Anonymous voting',
    'Change until the match starts',
    'Unique votes require a way to identify voters.',
    'Late ballots are rejected and permitted changes replace previous choices.',
  ],
  [
    'slots',
    'Appointment conflicts',
    'Two visitors request the same time. What happens?',
    'Confirm the first reservation',
    'Staff review',
    'Waitlist',
    'Instant confirmation requires reliable availability.',
    'A time slot cannot be confirmed twice.',
  ],
  [
    'search',
    'Search & filters',
    'How will users find items?',
    'Keyword search',
    'Category filters and sorting',
    'Full-text and suggestions',
    'More filters require accurate item metadata.',
    'An empty result offers a way to reset the filters.',
  ],
  [
    'reports',
    'Reporting',
    'What should administrators measure?',
    'Project activity',
    'Aggregate usage',
    'Exportable reports',
    'Detailed reporting adds retention and access decisions.',
    'Only authorised roles can export records.',
  ],
]
export function relevant(p: Project, rows: Technical['rows']) {
  const s =
    interpret(p.request) +
    ' ' +
    p.items
      .filter((i) => i.approval === 'Approved')
      .map((i) => i.answer)
      .join(' ') +
    ' ' +
    (p.skipDesign ? '' : p.design?.pages.flatMap((a) => a.content.map((b) => b.type)).join(' ') || '')
  const chat = chatOnly(p)
  const trial = receptionEmail(p)
  const booking =
    (serviceBooking(intent(p)) || !!chosen(p, 'follow-reserve')) && p.category !== 'E-Commerce'
  const staff =
    (chosen(p, 'booking-path') || chosen(p, 'follow-reserve')) === 'Request a time for staff approval'
  const inPerson = /^(Pay at the visit|No charge)$/.test(chosen(p, 'booking-fee'))
  const external = chat || /enquir(?:y|ies) only|external checkout/i.test(s)
  const shop =
    !external &&
    (/\b(?:store|shop|cart|commerce|ecommerce|checkout)\b/i.test(s) ||
      (!booking && /\bproducts\b/i.test(s)))
  const pay =
    !external &&
    !inPerson &&
    !/(?:without|no) (online )?payments?/i.test(s) &&
    (shop || /payments?|sell tickets/i.test(s) || /online/i.test(chosen(p, 'booking-fee')))
  const fan = /predict/i.test(s) && !/no (fan )?predictions/i.test(s)
  const account = rows.auth?.status === 'Approved' ? rows.auth.answer : ''
  const guestOnly =
    chosen(p, 'account') === 'Guest only' ||
    chosen(p, 'vague-simple').includes('No sign-up') ||
    /\b(?:without|no) (?:an? )?(?:sign[- ]?up|login|account)\b/i.test(s)
  const variants = chosen(p, 'sale-variants')
  const paymentMethods = chosen(p, 'payments')
  const needsForm = /\b(?:form|registration|booking|appointment|submission)s?\b/i.test(s)
  return decisions
    .filter(
      ([id]) =>
        (
          ({
            payments: pay,
            charged:
              pay &&
              rows.payments?.status !== 'Rejected' &&
              !(rows.payments?.status === 'Approved' && rows.payments.answer === 'Cash on delivery'),
            stock: shop,
            refund: pay,
            fan,
            slots: booking
              ? !offsiteBooking(p)
              : /booking|appointment|clinic|hospital|reservation/i.test(s),
            recovery:
              !guestOnly && (account === 'Email and password' || (!account && !chat && !booking)),
            notify: (!chat && !offsiteBooking(p)) || /notifications?/i.test(s) || (chat && needsForm),
            retry: (!chat && !offsiteBooking(p)) || (chat && needsForm),
            search: (!chat && !booking) || /search|filter/i.test(s),
            reports: (!chat && !booking) || /analytics|report/i.test(s),
          }) as Record<string, boolean>
        )[id] ?? true,
    )
    .map((row) => {
      if (guestOnly && booking && row[0] === 'auth')
        return [
          'auth',
          'Authentication',
          'How can customers manage their visit without a password?',
          'Guest access',
          'Guest access with a private link',
          'Guest access with staff assistance',
          'Avoid exposing one customer’s appointment to another.',
          'Request a time without signing in and verify that another visitor cannot view it.',
        ]
      if (staff && row[0] === 'notify' && chosen(p, 'follow-reply')) {
        const channel = chosen(p, 'follow-reply').slice(0, 80)
        return [
          'notify',
          'Booking notifications',
          'You chose ' + channel + '. How should staff know a request needs attention?',
          'Email staff',
          'Show a pending list',
          'Use a calendar alert',
          'Use ' + channel + ' for the customer only after review.',
          'A new request alerts staff. Send the decision via ' + channel + ' after staff review.',
        ]
      }
      if (guestOnly && shop && row[0] === 'auth')
        return [
          'auth',
          'Authentication',
          'How should guests check their order without creating an account?',
          'Guest access with confirmation screen',
          'Guest access with email receipt',
          'Guest access with private order link',
          'Customers should only be able to access their own orders.',
          'Complete a purchase without signing in. A guest cannot see someone else’s order.',
        ]
      if (shop && row[0] === 'stock' && variants && !/no variants/i.test(variants))
        return [
          'stock',
          'Last item race',
          'Two customers choose the last item with the same options. Who gets it?',
          ...row.slice(3, 6),
          'Check stock for each combination of ' + variants.slice(0, 150) + '.',
          'Sell the last item once. Keep other variants available and show the agreed stock status to the other customer.',
        ]
      if (row[0] === 'payments' && paymentMethods && !/cash on delivery/i.test(paymentMethods))
        return [
          'payments',
          'Payments',
          'How should customers pay using ' + paymentMethods.slice(0, 150) + '?',
          'Hosted payment page',
          'Embedded payment form',
          'Secure payment link',
          'A hosted page can take the customer off the site. Verify the result when they return.',
          'Test each selected method, verify success before confirming the order and avoid duplicate charges.',
        ]
      if (staff && row[0] === 'slots')
        return [
          'slots',
          'Appointment conflicts',
          'Two customers ask for the same time. How should staff handle the requests?',
          'Review in order received',
          'Offer a different time',
          'Keep a waiting list',
          'A request is not a confirmed appointment. Staff must approve the chosen time.',
          'Both requests start as pending. Only one can be approved for the same time and staff member.',
        ]
      if (staff && row[0] === 'notify')
        return [
          'notify',
          'Booking notifications',
          'How should staff and customers hear about requests and confirmations?',
          'Email both',
          'Email staff and call the customer',
          'Text both with permission',
          'Tell the customer whether the time is pending or confirmed.',
          'A new request alerts staff. A confirmation goes out only after approval.',
        ]
      if (staff && row[0] === 'integrate')
        return [
          'integrate',
          'Appointment calendar',
          'Where should staff check the available times?',
          'Check manually',
          'Use a shared calendar',
          'Connect an existing booking tool',
          'An external calendar needs access and a plan for downtime.',
          'Staff can check the time before approving it and cannot double-book the same slot.',
        ]
      if (trial && row[0] === 'notify')
        return [
          'notify',
          'Trial notifications',
          'Who should hear about each trial request?',
          'Email reception only',
          'Email reception and send a receipt',
          'Email reception and copy the instructor',
          'A request receipt must not promise a confirmed place.',
          'Reception receives one email per valid trial request. Retrying does not send a duplicate.',
        ]
      if (trial && row[0] === 'integrate')
        return [
          'integrate',
          'Trial email delivery',
          'What if the message to reception cannot be delivered?',
          'Show an error and offer retry',
          'Save privately and retry',
          'Alert a staff member',
          'Keep failed requests visible without promising a place.',
          'Simulate email failure and check that the visitor is not shown a false confirmation.',
        ]
      if (chat && row[0] === 'integrate')
        return [
          'integrate',
          'WhatsApp enquiries',
          'What should the WhatsApp button open?',
          'Chat with a suggested message',
          'Blank chat',
          'Chat with the selected item',
          'The customer should be able to edit the message before sending it.',
          'On a phone, open the correct chat and check that no message is sent automatically.',
        ]
      return row
    })
}
export function plan(p: Project, mode: string, prev: Technical['rows'] = {}): Technical {
  const rows: Technical['rows'] = {}
  for (const [id, title, , suggestion, , , , criteria] of relevant(p, prev)) {
    const r = prev[id]
    if (r && r.title !== title && r.status !== 'Suggested') {
      rows[id] = { ...r, title, status: 'Revisit', criteria }
      continue
    }
    rows[id] =
      r &&
      r.title === title &&
      (r.status !== 'Suggested' || r.origin === 'Client' || (!!r.answer && mode !== 'Manual'))
        ? r
        : {
            title,
            answer: mode === 'Let BR Decide' ? suggestion : '',
            status: 'Suggested',
            origin: 'BR',
            priority: 'Should have',
            criteria: mode === 'Manual' ? '' : criteria,
          }
  }
  for (const [key, r] of Object.entries(prev)) {
    if (!rows[key] && r.status !== 'Suggested')
      rows[key] = { ...r, status: r.status === 'Approved' ? 'Revisit' : r.status }
  }
  return { mode, rows }
}
