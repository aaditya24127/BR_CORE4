import { it, expect, vi, afterEach } from 'vitest'
import { onRequestPost } from '../functions/api/assist'
afterEach(() => vi.unstubAllGlobals())
it('requires a session and rate limit before remote inference', async () => {
  const run = vi.fn(),
    limit = vi.fn()
  const env = {
    AI: { run },
    BR_MODEL: 'fixture',
    SUPABASE_URL: 'https://example.invalid',
    SUPABASE_PUBLISHABLE_KEY: 'fixture',
    BR_LIMIT: { limit },
  }
  function invoke(token = '') {
    return onRequestPost({
      request: new Request('https://example.invalid/api/assist', {
        method: 'POST',
        headers: { authorization: token },
        body: JSON.stringify({ request: 'Create a booking site', answers: '', focus: 'calendar' }),
      }),
      env,
    })
  }
  expect((await invoke()).status).toBe(401)
  vi.stubGlobal('fetch', async () => Response.json({ id: 'one' }))
  limit.mockResolvedValue({ success: false })
  expect((await invoke('fake')).status).toBe(429)
  expect(run).not.toHaveBeenCalled()
  limit.mockResolvedValue({ success: true })
  run.mockResolvedValue({ response: 'not json' })
  expect((await invoke('fake')).status).toBe(503)
  run.mockResolvedValue({
    response: {
      topic: 'Bookings',
      question: 'What can be reserved?',
      suggestion: 'Tables',
      quote: 'invented',
      evidence: ['booking site', 'hallucination'],
    },
  })
  const data = await (await invoke('fake')).json()
  expect(data.quote).toBe('')
  expect(data.evidence).toEqual(['booking site'])
})
