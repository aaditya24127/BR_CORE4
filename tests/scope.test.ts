import { describe, it, expect } from 'vitest'
import { discover } from '../src/discovery'
import {
  brief,
  confirmedBrief,
  draftText,
  draftOutdated,
  questions,
  checklist,
  projectSchema,
  item,
} from '../src/model'
import { agreed, addAgreed, kindOf, scopeKinds } from '../src/scope'
import { decide, skip } from '../src/decisions'
import { compile } from '../src/handover/document'
import { section, snapshot } from '../src/handover/contract'

const example =
  'Build a five-page bakery website with a menu, photo gallery, a delivery area checker and a contact form. Budget capped at Rs. 50,000. Client will provide photos by 15 March 2027. The developer will handle deployment. Launch by 30 April 2027. Maybe add a blog. No paid plugins.'
describe('Part 5 | requirement evidence and portable scope', () => {
  it('cites each fact and separates deliverables, features, limits, milestones and owners', () => {
    const p = projectSchema.parse(discover(example))
    const facts = p.items.filter(agreed)
    expect(scopeKinds.every((k) => facts.some((i) => kindOf(i) === k))).toBe(true)
    for (const i of p.items.filter((i) => i.source === 'Request')) {
      expect(i.quote).toBeTruthy()
      expect(p.request).toContain(i.quote)
    }
    expect(facts.filter((i) => i.kind === 'Deliverables').map((i) => i.quote)).toEqual(
      expect.arrayContaining(['website', 'menu']),
    )
    expect(facts.filter((i) => i.kind === 'Features').map((i) => i.quote)).toEqual(
      expect.arrayContaining(['contact form', 'delivery area checker']),
    )
    expect(facts.filter((i) => i.kind === 'Constraints').map((i) => i.quote)).toEqual(
      expect.arrayContaining(['five-page', 'capped at Rs. 50,000', 'No paid plugins']),
    )
    expect(facts.filter((i) => i.kind === 'Dates').map((i) => i.quote)).toEqual([
      '15 March 2027',
      '30 April 2027',
    ])
    expect(facts.filter((i) => i.kind === 'Responsibilities').map((i) => i.owner)).toEqual([
      'Client',
      'Developer',
    ])
    expect(checklist(p)).not.toMatch(/blog|paid plugins/i)
    expect(p.tasks.every((t) => facts.some((i) => i.id === t.link))).toBe(true)
    const record = snapshot.parse(compile(p, 'Tester', 1))
    expect(section(record, 'Budget')).toBe('capped at Rs. 50,000')
    expect(section(record, 'Target launch')).toBe('30 April 2027')
    expect(section(record, 'Client responsibilities')).toContain('Client will provide photos')
    expect(section(record, 'Developer responsibilities')).toContain('developer will handle deployment')
    expect(section(record, 'Features')).toContain('delivery area checker')
    expect(section(record, 'Features')).not.toMatch(/50,000|April|deployment/)
  })
  it('preserves custom lists and avoids a price or event becoming a project budget or deadline', () => {
    const p = discover(
      'Deliverables:\n- Branded PDF\n- Kiosk screens\nFeatures: loyalty wallet, reward calculator\nConstraints: Android only, work offline\nThe concert is on 2027-10-15. Tickets cost $300. Sarah will review the copy. Hosting is handled by the agency.',
    )
    const text = confirmedBrief(p)
    expect(text).toContain('Branded PDF')
    expect(text).toContain('reward calculator')
    expect(text).toContain('Android only')
    expect(text).toContain('Sarah will review the copy')
    expect(text).not.toContain('$300')
    expect(checklist(p)).not.toContain('2027-10-15')
    const record = compile(p, 'Owner', 1)
    expect(section(record, 'Budget')).toBe('To be confirmed')
    expect(section(record, 'Target launch')).toBe('To be confirmed')
    expect(section(record, 'Developer responsibilities')).toBe('Hosting is handled by the agency')
  })
  it.each(['2027-02-30', 'February 29, 2027', '04/05/2027', 'next Monday'])(
    'requests clarification for %s',
    (date) => {
      const p = discover('A portfolio. Launch by ' + date + '.')
      expect(p.items.some((i) => i.kind === 'Dates' && i.status === 'Unclear' && i.quote === date)).toBe(
        true,
      )
      expect(checklist(p)).not.toContain(date)
      expect(confirmedBrief(p)).not.toContain(date)
    },
  )
  it('keeps alternatives, conflicts, approximate amounts and skipped suggestions out of agreed work', () => {
    const p = skip(
      discover(
        'Create a website. Login required. No login. Budget about $9,500. Maybe add a blog. Launch by 12 May or 18 May.',
      ),
    )
    const clean = confirmedBrief(p)
    expect(clean).toContain('Blog — To be confirmed')
    expect(clean).not.toMatch(/9,500|18 May|12 May|Hero banner|Maybe add/)
    expect(checklist(p)).not.toMatch(/login|9,500|blog|May|hero/i)
    expect(brief(p)).toContain('Hero banner')
    expect(questions(p).some((i) => i.title === 'Login')).toBe(true)
  })
  it('keeps linked tasks current across approval and excludes unconfirmed suggestions', () => {
    let p = discover('Build a website. Maybe add live chat.')
    const q = p.items.find((i) => i.title === 'Messaging')!
    expect(checklist(p)).not.toContain('live chat')
    p = decide(p, q, 'Enable live chat', true)
    expect(confirmedBrief(p)).toContain('BR suggested')
    const t = p.tasks.find((t) => t.link === q.id)!
    t.done = true
    p = decide(
      p,
      p.items.find((i) => i.id === q.id)!,
      'Use email support',
    )
    expect(checklist(p)).toContain('[ ] Use email support')
    expect(p.tasks.find((i) => i.id === t.id)?.done).toBe(false)
    p = decide(
      p,
      p.items.find((i) => i.id === q.id)!,
      'No messaging',
    )
    expect(p.tasks.some((t) => t.link === q.id)).toBe(false)
    const sections = p.items.find((i) => i.id === 'sections')!
    p = decide(p, sections, 'Hero banner, About, Contact', true)
    const subset = p.tasks.filter((t) => t.title !== 'About')
    expect(
      addAgreed(subset, p.items)
        .map((t) => t.title)
        .sort(),
    ).toEqual(p.tasks.map((t) => t.title).sort())
    expect(addAgreed(p.tasks, p.items)).toEqual(p.tasks)
  })
  it('keeps a hand-edited paragraph, refreshes untouched checklist blocks and preserves checklist prose', () => {
    const p = discover('A site with a contact form.')
    p.base = brief(p)
    p.manual = p.base.replace('Planning progress', 'Reviewed with the client')
    p.tasks[0].done = true
    p.tasks.push({ id: 'task-1', title: 'Final review', done: false, link: '' })
    expect(draftText(p)).toContain('Reviewed with the client')
    expect(draftText(p)).toContain('[x] site')
    expect(draftText(p)).toContain('[ ] Final review')
    expect(draftOutdated(p)).toBe(false)
    p.manual = p.manual.replace('[ ] site', '[ ] Custom site label')
    expect(draftText(p)).toContain('[ ] Custom site label')
    expect(draftOutdated(p)).toBe(true)
    expect(section(compile(p, 'Tester', 1), 'Deliverables checklist')).toEqual(checklist(p))
  })
  it('loads pre-Part 5 projects and limits extracted data to the project schema', () => {
    const p = discover('A website with payments')
    for (const i of p.items) delete i.kind
    expect(confirmedBrief(projectSchema.parse(p))).toContain('Features\n• Online payments')
    expect(kindOf(item('Developer responsibilities'))).toBe('Responsibilities')
    expect(() =>
      projectSchema.parse(
        discover('Features: ' + Array.from({ length: 650 }, (_, i) => 'Choice ' + i).join(', ')),
      ),
    ).not.toThrow()
  })
})

it('keeps lists of prohibited features out of the work even when a stale linked task exists', () => {
  const p = discover(
    'Build an event site. No online payments, login or booking. Add a gallery. Maybe add a blog.',
  )
  const q = p.items.find((i) => i.title === 'Blog')!
  p.tasks.push({ id: 'legacy', title: 'Publish a weekly blog', link: q.id, done: false })
  expect(checklist(p)).toContain('gallery')
  expect(checklist(p)).not.toMatch(/login|booking|payments|blog/i)
  expect(confirmedBrief(p)).not.toContain('Publish a weekly blog')
  expect(compile(p, 'Owner', 1).tasks.some((t) => t.id === 'legacy')).toBe(false)
})

it('keeps explicit ranges, distinct project milestones, technology and owners together', () => {
  const p = discover(
    'Budget between $4,000 and $6,000. The app must use React and Node.js, run on AWS and have 99.9% uptime. Start by 1 April, beta by May 2 and launch on May 30, 2027. I will send all images and you handle hosting.',
  )
  const s = compile(p, 'Owner', 1)
  expect(section(s, 'Target launch')).toEqual('May 30, 2027')
  expect(section(s, 'Budget')).toEqual('between $4,000 and $6,000')
  expect(section(s, 'Client responsibilities')).toBe('I will send all images')
  expect(section(s, 'Developer responsibilities')).toBe('you handle hosting')
  for (const phrase of ['99.9% uptime', 'React and Node.js', 'run on AWS'])
    expect(section(s, 'Project scope')).toContain(phrase)
})
