import { describe, it, expect } from 'vitest'
import { discover } from '../src/discovery'
import { decide, skip } from '../src/decisions'
import { brief, checklist, projectSchema, questionList, questions } from '../src/model'
import { checkAdvice } from '../src/assist'

describe('evidence and editable discovery', () => {
  it.each([
    'site',
    'I want a modern e-commerce website with online payments ASAP.',
    'We want a website with no login but also personal order history.',
    'Build a hospital website with doctor profiles and appointment booking. Budget $1,000. Launch 2027-03-01. We will provide photos.',
    'Build a professional portfolio site for clients.',
    'Create an event website with no ticketing.',
  ])('validates all quotes for %s', (s) => {
    const p = projectSchema.parse(discover(s))
    for (const i of p.items.filter((i) => i.status !== 'Missing')) {
      expect(i.quote).toBeTruthy()
      expect(s).toContain(i.quote)
    }
  })
  it('keeps vague terms open and evidence exact', () => {
    const p = discover('A modern e-commerce website with online payments ASAP.')
    expect(p.items.filter((i) => i.status === 'Unclear').map((i) => i.quote)).toEqual(['modern', 'ASAP'])
    expect(checklist(p)).toContain('online payments')
    expect(brief(p)).toContain('To be confirmed')
    p.items[0].quote = 'nonexistent feature'
    expect(projectSchema.safeParse(p).success).toBe(false)
  })
  it('keeps contradictions and exclusions out of deliverables', () => {
    const p = discover('We want no login but also personal order history.')
    expect(p.items.find((i) => i.title === 'Login')?.status).toBe('Unclear')
    expect(checklist(p)).not.toContain('login')
    expect(checklist(discover('An event website without ticketing'))).not.toContain('ticketing')
  })
  it('keeps suggestions separate through Skip All', () => {
    const p = skip(discover('WWE website for MFN Night'))
    expect(questions(p).every((i) => i.skipped)).toBe(true)
    expect(p.items.find((i) => i.id === 'meaning')?.status).toBe('Unclear')
    expect(p.items.filter((i) => i.suggestion).every((i) => i.status !== 'Confirmed')).toBe(true)
    expect(brief(p)).toContain('Cinematic arena')
    expect(checklist(p)).not.toContain('Match cards')
  })
  it('changes relevant follow-ups when answers change', () => {
    let p = discover('Event website')
    p = decide(
      p,
      p.items.find((i) => i.id === 'tickets')!,
      'Sell tickets',
    )
    expect(questionList(p)).toContain('ticket categories')
    p = decide(
      p,
      p.items.find((i) => i.id === 'tickets')!,
      'No ticketing',
    )
    expect(questionList(p)).not.toContain('ticket categories')
    const hospital = discover('Hospital website')
    expect(
      questionList(
        decide(
          hospital,
          hospital.items.find((i) => i.id === 'goal')!,
          'Book appointments',
        ),
      ),
    ).toContain('confirmed?')
    expect(questionList(discover('portfolio website'))).not.toContain('patients')
  })
  it('extracts date, amount and ownership', () => {
    const p = discover(
      'Build a clinic website. Budget $1,000. Launch 2027-03-01. We will provide photos.',
    )
    expect(p.items.filter((i) => i.status === 'Confirmed').map((i) => i.quote)).toEqual(
      expect.arrayContaining(['$1,000', '2027-03-01', 'We will provide photos']),
    )
  })
  it('rejects malformed responses, false quotes and rejected topics', () => {
    const input = { request: 'I want a website.', focus: '', answers: 'No ticketing' }
    const proposed = {
      topic: 'Header',
      quote: 'false claim',
      question: 'What is the title?',
      suggestion: 'Your company',
    }
    expect(checkAdvice(proposed, input).quote).toBe('')
    expect(() => checkAdvice({}, input)).toThrow()
    expect(() => checkAdvice({ ...proposed, question: 'What about tickets?' }, input)).toThrow()
  })
})
it('does not read About Us as tentative wording', () => {
  const p = discover('Website with a homepage, About Us and a contact form.')
  expect(checklist(p)).toContain('contact form')
})
it('does not mistake prices or event dates for project constraints', () => {
  const p = discover('An event site. Tickets cost $25. The concert is on 2027-08-31.')
  expect(
    p.items.filter((i) => ['Timeline', 'Budget'].includes(i.title)).every((i) => i.status === 'Missing'),
  ).toBe(true)
})
