import type { Project } from '../model'
import type { Technical } from './schema'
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
    p.request +
    ' ' +
    p.items.map((i) => i.answer).join(' ') +
    ' ' +
    (p.skipDesign ? '' : p.design?.pages.flatMap((a) => a.content.map((b) => b.type)).join(' ') || '')
  const external = /whatsapp only|enquir(?:y|ies) only|external checkout/i.test(s)
  const shop = !external && /\b(?:store|shop|cart|commerce|ecommerce|products|checkout)\b/i.test(s)
  const pay =
    !external &&
    !/(?:without|no) (online )?payments?/i.test(s) &&
    (shop || /payments?|sell tickets/i.test(s))
  const fan = /predict/i.test(s) && !/no (fan )?predictions/i.test(s)
  const account = rows.auth?.status === 'Approved' ? rows.auth.answer : ''
  return decisions.filter(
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
          slots: /booking|appointment|clinic|hospital|reservation/i.test(s),
          recovery: !account || account === 'Email and password',
        }) as Record<string, boolean>
      )[id] ?? true,
  )
}
export function plan(p: Project, mode: string, prev: Technical['rows'] = {}): Technical {
  const rows: Technical['rows'] = {}
  for (const [id, title, , suggestion, , , , criteria] of relevant(p, prev)) {
    const r = prev[id]
    rows[id] =
      r && (r.status !== 'Suggested' || r.origin === 'Client' || (!!r.answer && mode !== 'Manual'))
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
