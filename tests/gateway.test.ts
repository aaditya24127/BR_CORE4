import { afterEach, expect, it, vi } from 'vitest'
import { handleAssist, routeBR } from '../api/assist.ts'

function send(demo = true) {
  return handleAssist(
    new Request('https://test.invalid/api/assist', {
      method: 'POST',
      headers: { origin: 'https://test.invalid', 'Content-Type': 'application/json' },
      body: JSON.stringify({ request: 'A bakery website', demo, answers: '', focus: '' }),
    }),
  )
}

function gateway() {
  vi.stubEnv('BR_WORKER_SECRET', 'test-only')
  vi.stubEnv('GROQ_API_KEY', 'test-only')
  vi.stubEnv('GEMINI_API_KEY', 'test-only')
  const mock = vi.fn()
  vi.stubGlobal('fetch', mock)
  return mock
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})
const context = {
  name: 'Salon',
  category: 'Salon',
  request: 'A salon for haircuts. No login.',
  confirmed: '',
  excluded: '',
  followUps: '',
  technical: '',
}
const pick = {
  task: 'pick' as const,
  demo: true,
  question: 'What is the goal?',
  options: ['Log in', 'Book a haircut', 'Sell products'],
  multi: false,
  current: '',
  context,
}
it('requires a session for a saved project', async () => {
  const mock = gateway()
  expect((await send(false)).status).toBe(401)
  expect(mock).not.toHaveBeenCalled()
})
it('uses the worker after Groq runs out of quota, filtering unverified evidence', async () => {
  const mock = gateway()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(
      Response.json({
        provider: 'Workers AI',
        topic: 'Pickup',
        quote: 'Invented text',
        question: 'Can customers collect orders?',
        suggestion: 'Offer pickup',
        evidence: ['bakery', 'not supplied'],
      }),
    )
  expect(await (await send()).json()).toMatchObject({
    quote: '',
    evidence: ['bakery'],
    provider: 'Workers AI',
  })
  expect(mock).toHaveBeenCalledTimes(2)
  expect(mock.mock.calls[1][0]).toContain('workers.dev')
})
it('uses Groq first without consuming Cloudflare quota on success', async () => {
  const mock = gateway().mockResolvedValueOnce(
    Response.json({ choices: [{ message: { content: '{"options":["B"]}' } }] }),
  )
  expect(await routeBR(pick)).toEqual({ provider: 'Groq', options: ['B'] })
  expect(mock).toHaveBeenCalledTimes(1)
  expect(mock.mock.calls[0][0]).toContain('api.groq.com')
})
it('uses BR before Gemini for a matching booking question', async () => {
  const mock = gateway().mockResolvedValue(new Response(null, { status: 429 }))
  expect(await routeBR(pick)).toEqual({ provider: 'BR built-in rules', options: ['B'] })
  expect(mock).toHaveBeenCalledTimes(2)
})
it('calls Gemini for an open writing task when other options fail', async () => {
  const mock = gateway()
    .mockRejectedValueOnce(Error())
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce(
      Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: '{"recommendation":"Add a contact number for the salon.","reason":"Visitors can reach the stylist directly."}',
                },
              ],
            },
          },
        ],
      }),
    )
  expect(
    await routeBR({
      task: 'answer',
      context,
      demo: true,
      question: 'How to contact staff?',
      current: '',
    }),
  ).toMatchObject({ provider: 'Gemini' })
  expect(mock.mock.calls[2][0]).toContain('generativelanguage.googleapis.com')
})
it('keeps a demo useful without any external credentials', async () => {
  const mock = gateway()
  for (const name of ['GEMINI_API_KEY', 'GROQ_API_KEY', 'BR_WORKER_SECRET']) vi.stubEnv(name, undefined)
  expect(await routeBR(pick)).toEqual({ provider: 'BR built-in rules', options: ['B'] })
  expect(await (await send()).json()).toMatchObject({
    provider: 'BR built-in rules',
    topic: 'Order availability',
  })
  expect(mock).not.toHaveBeenCalled()
})
