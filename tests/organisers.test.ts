import { describe, it, expect } from 'vitest'
import { discover } from '../src/discovery'
import { decide, skip } from '../src/decisions'
import { agreed } from '../src/scope'
import {
  brief,
  checklist,
  clientQuestions,
  confirmedBrief,
  projectSchema,
  questionList,
  questions,
} from '../src/model'
import { compile } from '../src/handover/document'
import { section } from '../src/handover/contract'

const example = 'Build a modern website quickly'
const read = (request: string) => projectSchema.parse(discover(request))
const launch = (request: string) =>
  questions(read(request)).filter((q) => q.kind === 'Dates' && q.title === 'Timeline')

describe('Organisers’ request through to handover', () => {
  it('asks for remaining details when the client gives a number or only one asset', () => {
    let p = read(example)
    const answer = (id: string, text: string) => {
      p = projectSchema.parse(
        decide(
          p,
          questions(p).find((q) => q.id === id)!,
          text,
        ),
      )
    }
    answer('pages', 'five pages')
    expect(questionList(p)).toContain('Which 5 pages')
    answer('page-names', 'Home, About, Services, News and Contact')
    expect(section(compile(p, 'Tester', 1), 'Required pages')).toContain('Services')
    expect(checklist(p)).toContain('Page count — five pages')
    answer('content', 'I will supply the logo')
    const first = questions(p).find((q) => q.id.startsWith('content-more-'))!
    expect(first.question).toContain('text and images')
    answer(first.id, 'I will provide the text')
    const next = questions(p).find((q) => q.id.startsWith('content-more-'))!
    expect(next.question).toBe('Who will supply the images?')
    answer(next.id, 'The developer will supply the photos')
    expect(questions(p).some((q) => q.id.startsWith('content-more-'))).toBe(false)
    expect(section(compile(p, 'Tester', 1), 'Developer responsibilities')).toContain('photos')
  })
  it('keeps the exact request, asks once about each gap and sends a short first round', () => {
    const p = read(example)
    expect(brief(p)).toContain('Original request\n' + example)
    expect(p.items.filter(agreed).map((i) => i.quote)).toEqual(['website'])
    expect(p.items.filter((i) => i.status === 'Unclear').map((i) => i.quote)).toEqual([
      'modern',
      'quickly',
    ])
    const first = clientQuestions(p)
    expect(first).toHaveLength(7)
    const send = questionList(p, first)
    for (const phrase of [
      'main goal',
      'How many pages',
      'their names',
      'visitors',
      'text, images and branding',
      'accept the project',
      '“modern”',
      '“quickly”',
    ])
      expect(send).toContain(phrase)
    expect(questionList(p).match(/launch date/g)).toHaveLength(1)
    expect(questions(p).length).toBeGreaterThan(first.length)
    expect(checklist(p)).toBe('[ ] website')
    expect(confirmedBrief(p)).toContain('Definition of completion — To be confirmed')
    expect(clientQuestions(skip(p, first[0].id))).not.toContainEqual(first[0])
    expect(clientQuestions(skip(p))).toHaveLength(7)
  })

  it.each([
    'Pages: Home, About, Contact',
    'with pages Home, About and Contact',
    'with 3 pages (Home, About, Contact)',
    'with three pages: Home, About and Contact',
    'Pages:\n- Home\n- About\n- Contact',
  ])('recognises an explicit page list in %s', (pages) => {
    const p = read('Build a website ' + pages + '.')
    expect(questions(p).some((q) => q.id === 'pages')).toBe(false)
    expect(section(compile(p, 'Reviewer', 1), 'Required pages').split('\n')).toEqual([
      'Home',
      'About',
      'Contact',
    ])
    for (const i of p.items.filter(agreed)) expect(p.request).toContain(i.quote)
  })
  it('asks for missing names only when the count is known', () => {
    const p = read('Build a five-page website. Pages: Home, Contact.')
    const q = questions(p).find((q) => q.id === 'pages')!
    expect(q.question).toContain('5 pages')
    expect(q.question).not.toContain('How many')
    const updated = decide(p, q, 'News, Events and Shop')
    const names = section(compile(updated, 'Reviewer', 1), 'Required pages')
    expect(names).toContain('News, Events and Shop')
    expect(names).toContain('Home')
  })
  it.each([
    'A successful form submission must email the sales team',
    'When someone submits the form, the sales team receives an email',
    'The form should redirect visitors to a thank-you page',
    'After submission, email the customer',
    'It should send a confirmation email',
  ])('preserves a feature outcome and its quote: %s', (rule) => {
    const p = read('Build a website with a contact form. ' + rule + '.')
    expect(questions(p).some((q) => q.id === 'behaviour')).toBe(false)
    expect(p.items.find((i) => i.quote === rule)).toMatchObject({
      kind: 'Features',
      approval: 'Evidence',
    })
    expect(checklist(p)).toContain(rule)
    const snapshot = compile(p, 'Reviewer', 1)
    for (const heading of ['Features', 'Expected behaviour', 'Development prompt'] as const)
      expect(section(snapshot, heading)).toContain(rule)
  })
  it('asks for the outcome if only the form is specified and keeps tentative outcomes unconfirmed', () => {
    const p = read('Build a website with a contact form.')
    const q = questions(p).find((i) => i.id === 'behaviour')!
    expect(q.question).toContain('submits')
    const next = decide(p, q, 'Email the team')
    expect(section(compile(next, 'Reviewer', 1), 'Expected behaviour')).toContain('Email the team')
    expect(checklist(read('Build a website. Maybe the form should email sales.'))).not.toContain(
      'email sales',
    )
  })
  it('keeps text and photo ownership open after a logo commitment', () => {
    const p = read('Build a website. We will provide the logo.')
    const q = questions(p).find((i) => i.id === 'content')!
    expect(q.question).toContain('text and images')
    expect(q.question).not.toMatch(/logo|branding/)
    const updated = decide(p, q, q.options[1])
    const snapshot = compile(updated, 'Reviewer', 1)
    expect(section(snapshot, 'Client responsibilities')).toContain('provide the logo')
    expect(section(snapshot, 'Developer responsibilities')).toContain('supply the text and images')
    expect(checklist(updated)).toContain('supply the text and images')
  })
  it.each([
    'We will provide all content',
    'Content will be provided by the client',
    'We will provide the photos. The developer will write copy and supply branding',
  ])('does not ask for resolved ownership: %s', (line) => {
    expect(questions(read('Build a site. ' + line + '.')).some((q) => q.id === 'content')).toBe(false)
  })
  it('merges vague launch timing, preserves competing dates, and ignores unrelated milestones', () => {
    expect(launch('Build a site quickly, ASAP.')).toHaveLength(1)
    expect(launch('A website ASAP. Launch by 1 May 2027.')).toHaveLength(0)
    expect(launch('A website quickly. We will supply the logo by 1 May 2027.')).toHaveLength(1)
    const p = read('A site. Launch quickly by 2 May 2027 or 3 May 2027.')
    const q = questions(p).filter((i) => i.title === 'Timeline')
    expect(q).toHaveLength(1)
    expect(q[0].question).toContain('2 May 2027')
    expect(q[0].question).toContain('3 May 2027')
    expect(checklist(p)).not.toContain('May')
    const next = decide(p, q[0], '3 May 2027')
    expect(section(compile(next, 'Reviewer', 1), 'Target launch')).toBe('3 May 2027')
    expect(questionList(next)).not.toContain('launch date')
  })
  it.each([
    ['Done when', 'every booking sends a confirmation email'],
    ['The project is complete when', 'it passes mobile testing'],
    ['Definition of done:', 'all pages are tested and deployed'],
    ['Acceptance criteria:', 'Forms send email and the site works on mobile'],
  ])('carries %s into the approved scope, checklist and acceptance criteria', (label, rule) => {
    const p = read('Create a website. ' + label + ' ' + rule + '.')
    expect(questions(p).some((q) => q.title === 'Definition of completion')).toBe(false)
    for (const text of [
      brief(p),
      confirmedBrief(p),
      checklist(p),
      section(compile(p, 'Reviewer', 1), 'Acceptance criteria'),
    ])
      expect(text).toContain(rule)
  })
  it('asks when acceptance is uncertain and saves the agreed answer', () => {
    const p = read('Website. Acceptance criteria: TBD.')
    const q = questions(p).find((q) => q.title === 'Definition of completion')!
    expect(q.status).toBe('Unclear')
    expect(checklist(p)).not.toContain('TBD')
    expect(
      section(compile(decide(p, q, 'Client signs off'), 'Reviewer', 1), 'Acceptance criteria'),
    ).toBe('Client signs off')
  })
})
