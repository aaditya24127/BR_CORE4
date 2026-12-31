import { getVercelOidcToken } from '@vercel/oidc'
import { inferenceInput, inferenceJob, finishInference } from '../src/br.ts'

const model = 'nvidia/nemotron-3.5-lightning-free'
const gateway = 'https://ai-gateway.vercel.sh/v1'
const limits = new Map<string, { count: number; until: number }>()
function allowed(key: string) {
  const now = Date.now()
  if (limits.size >= 1000) for (const [k, v] of limits) if (v.until <= now) limits.delete(k)
  const prev = limits.get(key)
  if (prev && prev.until > now) return ++prev.count <= 12
  if (limits.size >= 1000) return false
  limits.set(key, { count: 1, until: now + 60000 })
  return true
}

function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
}
const offline = () =>
  json(
    {
      error:
        'Online AI is unavailable. You can still answer the guided questions and export your brief.',
    },
    503,
  )

export async function handleAssist(request: Request) {
  if (request.method !== 'POST') return json({ error: 'POST required' }, 405)
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return json({ error: 'Invalid origin' }, 403)
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return json({ error: 'JSON required' }, 415)
  const ip =
    request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-real-ip') || 'unknown'
  if (!allowed(ip)) return json({ error: 'Try again in one minute.' }, 429)
  const raw = await request.text()
  if (raw.length > 30000) return json({ error: 'Shorten your request.' }, 413)
  const parsed = inferenceInput.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(raw))
      .catch(() => null),
  )
  if (!parsed.success) return json({ error: 'Invalid BR request.' }, 400)
  const input = parsed.data
  let stage = 'authentication'
  const signal = AbortSignal.timeout(48000)
  try {
    if (!input.demo) {
      const authorization = request.headers.get('authorization')
      if (!authorization?.startsWith('Bearer ')) return json({ error: 'Please sign in again.' }, 401)
      const auth = await fetch(process.env.VITE_SUPABASE_URL + '/auth/v1/user', {
        headers: { authorization, apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY! },
        signal,
      })
      if (!auth.ok) return json({ error: 'Please sign in again.' }, 401)
    }
    stage = 'runtime identity'
    const token = process.env.VERCEL_OIDC_TOKEN || (await getVercelOidcToken())
    if (!token) throw new Error()
    stage = 'catalog'
    // Only this named free model is allowed. Fail closed if pricing changes.
    const catalog = await fetch(gateway + '/models', { signal, cache: 'no-store' })
    if (!catalog.ok) {
      console.warn('BR catalog status', catalog.status)
      return offline()
    }
    const pricing = (await catalog.json()).data.find((m: { id: string }) => m.id === model)?.pricing
    if (
      pricing?.input !== '0' ||
      pricing?.output !== '0' ||
      Object.values(pricing).some((v) => Number(v) !== 0)
    ) {
      console.warn('BR free pricing unavailable')
      return offline()
    }
    stage = 'prompt'
    const job = inferenceJob(input)
    stage = 'gateway'
    const result = await fetch(gateway + '/chat/completions', {
      method: 'POST',
      signal,
      headers: { authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        reasoning_effort: 'none',
        max_tokens: job.maxTokens,
        messages: [
          { role: 'system', content: job.system },
          { role: 'user', content: job.prompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'briefready', schema: job.schema },
        },
      }),
    })
    if (!result.ok) {
      console.warn('BR gateway status', result.status)
      if (result.status === 403)
        return json(
          { error: 'Online AI access is not enabled. Guided questions and PDF export are available.' },
          503,
        )
      return offline()
    }
    stage = 'response validation'
    const value = (await result.json()).choices[0].message.content
    return json(finishInference(value, input, 'Nemotron · Vercel AI Gateway'))
  } catch {
    console.warn('BR unavailable during', stage)
    return offline()
  }
}
export default { fetch: handleAssist }
