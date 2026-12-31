import { describe, expect, it, vi } from 'vitest'
import { discover } from '../src/discovery'
import { item } from '../src/model'
import { plan } from '../src/editor/plan'
import {
  projectContext,
  inferenceInput,
  inferenceJob,
  checkOptions,
  finishInference,
  type SuggestionInput,
} from '../src/br'
import { onRequestPost } from '../functions/api/assist'

function sample() {
  const p = discover('Build a wrestling fan site for MFN Night. No ticketing. No online payments.')
  p.items.push(item('Audience', { approval: 'Approved', answer: 'First-time wrestling fans' }))
  p.items.push(item('Excluded promotion', { approval: 'Rejected', suggestion: 'Paid raffle' }))
  p.items.push(item('Pending', { suggestion: 'Unverified name' }))
  p.technical = plan(p, 'BR Assisted')
  Object.assign(p.technical.rows.auth, { status: 'Approved', answer: 'Guest access' })
  p.notes = ['Use a friendly tone']
  p.manual = 'Private working document'
  return p
}
const copy: SuggestionInput = {
  context: projectContext(sample()),
  task: 'copy',
  demo: false,
  field: 'Title',
  brand: 'MFN',
  page: 'Matches',
  section: 'Hero',
  style: 'Bold',
  current: 'Old title',
  nearby: 'Meet the contenders',
  direction: 'Make it welcoming',
  avoid: [],
}

describe('BR suggestions', () => {
  it('separates confirmed decisions, rejected suggestions and follow-ups and limits the prompt', () => {
    const job = inferenceJob(inferenceInput.parse(copy))
    const data = JSON.parse(job.prompt)
    expect(data.context.confirmed).toContain('First-time wrestling fans')
    expect(data.context.excluded).toContain('Paid raffle')
    expect(data.context.technical).toContain('Guest access')
    expect(data.context.followUps).toContain('friendly')
    expect(data.direction).toBe(copy.direction)
    expect(job.prompt).not.toMatch(/Unverified name|Private working document/)
    expect(inferenceInput.safeParse({ ...copy, project: sample() }).success).toBe(false)
    const p = sample()
    p.request = 'x'.repeat(7990) + 'no tickets'
    expect(projectContext(p).request).toHaveLength(1800)
    expect(projectContext(p).request.endsWith('no tickets')).toBe(true)
  })
  it('discards repeated, invented or excluded website text', () => {
    expect(
      checkOptions({ options: ['Free repairs', 'An official event', 'Meet the wrestlers'] }, copy),
    ).toEqual(['Meet the wrestlers'])
    expect(
      checkOptions({ options: ['Buy tickets now', 'Meet the wrestlers', 'Meet the wrestlers'] }, copy),
    ).toEqual(['Meet the wrestlers'])
    expect(checkOptions({ options: ['No online payments required', 'Pay online now'] }, copy)).toEqual([
      'No online payments required',
    ])
    expect(() =>
      checkOptions({ options: ['Old title', 'Save 65%', '<script>run()</script>'] }, copy),
    ).toThrow()
  })
  it('keeps guest and payment exclusions while allowing explicit negative wording', () => {
    const task: SuggestionInput = {
      task: 'answer',
      context: { ...copy.context, confirmed: 'Guest access only' },
      demo: true,
      current: '',
      question: 'Who can use the site?',
    }
    expect(() => checkOptions({ options: ['Only registered users may book a visit.'] }, task)).toThrow()
    expect(() => checkOptions({ options: ['Access is through a secure login.'] }, task)).toThrow()
    const ok = 'Guests can book without registration. Online payments are not offered.'
    expect(checkOptions({ options: [ok] }, task)).toEqual([ok])
    const refusal = 'Guests cannot make online payments. The website will not support online payments.'
    expect(checkOptions({ options: [refusal] }, task)).toEqual([refusal])
    const planInput: SuggestionInput = {
      task: 'plan',
      context: task.context,
      demo: true,
      topics: [
        { title: 'Auth', options: ['Guest access', 'Email and password', 'Social sign-in'] },
        { title: 'Design', options: ['One', 'Two', 'Three'] },
      ],
    }
    expect(finishInference({ q2_design: 'C', q1_auth: 'A' }, planInput, 'Qwen · local')).toEqual({
      provider: 'Qwen · local',
      options: ['A', 'C'],
    })
    expect(() => finishInference({ q1_auth: 'B', q2_design: 'A' }, planInput, 'Qwen · local')).toThrow()
  })
  it('enforces exact choices and complete plans', () => {
    const decision: SuggestionInput = {
      task: 'pick',
      demo: true,
      context: copy.context,
      options: ['One', 'Two'],
      question: 'Which?',
      current: '',
      multi: false,
    }
    expect(() => checkOptions({ options: ['C'] }, decision)).toThrow()
    expect(() => checkOptions({ options: ['A', 'B'] }, decision)).toThrow()
    expect(checkOptions({ options: ['A', 'B', 'A'] }, { ...decision, multi: true })).toEqual(['A', 'B'])
    expect(() =>
      checkOptions(
        { options: ['A', 'B'] },
        {
          task: 'plan',
          demo: true,
          context: copy.context,
          topics: [{ title: 'Auth', options: ['One', 'Two', 'Three'] }],
        },
      ),
    ).toThrow()
    const task: SuggestionInput = {
      task: 'answer',
      context: copy.context,
      demo: true,
      current: '',
      question: 'How to vote?',
    }
    expect(() =>
      finishInference({ recommendation: 'no', reason: 'unclear' }, task, 'Qwen · local'),
    ).toThrow()
    const result = finishInference(
      { recommendation: 'Allow one vote per visitor.', reason: 'Fans can vote as guests.' },
      task,
      'Qwen · local',
    )
    expect(result).toEqual({
      provider: 'Qwen · local',
      options: ['Allow one vote per visitor. Fans can vote as guests.'],
    })
  })
  it('uses the same schema on the authenticated Workers adapter and rate limits before generation', async () => {
    const run = vi.fn(async () => ({
      response: { options: ['Inside the ring', 'Match night', 'Cheer your favourite'] },
    }))
    const limit = vi.fn(async () => ({ success: true }))
    const env = {
      AI: { run },
      BR_LIMIT: { limit },
      BR_MODEL: 'test-model',
      SUPABASE_URL: 'https://example.invalid',
      SUPABASE_PUBLISHABLE_KEY: 'test',
    }
    const post = (jwt = true) =>
      onRequestPost({
        request: new Request('https://example.invalid/api/assist', {
          method: 'POST',
          body: JSON.stringify(copy),
          headers: jwt ? { authorization: 'Bearer sample' } : {},
        }),
        env,
      })
    expect((await post(false)).status).toBe(401)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ id: 'owner' })),
    )
    try {
      limit.mockResolvedValueOnce({ success: false })
      expect((await post()).status).toBe(429)
      expect(run).not.toHaveBeenCalled()
      const response = await post()
      expect((await response.json()).provider).toBe('Workers AI')
      expect(run).toHaveBeenCalledWith(
        'test-model',
        expect.objectContaining({
          response_format: { type: 'json_schema', json_schema: inferenceJob(copy).schema },
        }),
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
