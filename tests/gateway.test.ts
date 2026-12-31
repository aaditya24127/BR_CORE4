import { afterEach, expect, it, vi } from 'vitest'
import { handleAssist } from '../api/assist.ts'

function send(demo = true) {
  return handleAssist(
    new Request('https://test.invalid/api/assist', {
      method: 'POST',
      headers: { origin: 'https://test.invalid', 'Content-Type': 'application/json' },
      body: JSON.stringify({ request: 'A bakery website', demo, answers: '', focus: '' }),
    }),
  )
}
function gateway(price: string) {
  vi.stubEnv('VERCEL_OIDC_TOKEN', 'test-only')
  const mock = vi.fn().mockResolvedValueOnce(
    Response.json({
      data: [
        {
          id: 'nvidia/nemotron-3.5-lightning-free',
          pricing: { input: price, output: '0' },
        },
      ],
    }),
  )
  vi.stubGlobal('fetch', mock)
  return mock
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})
it('requires a session for a saved project', async () => {
  const mock = gateway('0')
  expect((await send(false)).status).toBe(401)
  expect(mock).not.toHaveBeenCalled()
})
it('does not send prompts if prices change', async () => {
  const mock = gateway('0.00001')
  expect((await send()).status).toBe(503)
  expect(mock).toHaveBeenCalledTimes(1)
})
it('returns a clear error when free model access is blocked', async () => {
  gateway('0').mockResolvedValueOnce(new Response(null, { status: 403 }))
  const response = await send()
  expect(response.status).toBe(503)
  expect((await response.json()).error).toMatch(/Online AI access/)
})
it('checks the returned quotes before sending suggestions to the demo', async () => {
  const content = JSON.stringify({
    topic: 'Pickup',
    quote: 'Invented text',
    question: 'Can customers collect orders?',
    suggestion: 'Offer pickup',
    evidence: ['bakery', 'not supplied'],
  })
  gateway('0').mockResolvedValueOnce(Response.json({ choices: [{ message: { content } }] }))
  const response = await send()
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ quote: '', evidence: ['bakery'] })
})
