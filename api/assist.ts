import {
  inferenceInput,
  inferenceJob,
  finishInference,
  checkOptions,
  type InferenceInput,
} from '../src/br.ts'
import { checkAdvice } from '../src/assist.ts'
import { builtIn } from '../src/br-rules.ts'

const worker = 'https://briefready-core4-ai.briefready-core4.workers.dev/assist'

async function generate(input: InferenceInput, provider: 'Workers AI' | 'Groq' | 'Gemini', key: string) {
  const signal = AbortSignal.timeout(provider === 'Workers AI' ? 14000 : 10000)
  if (provider === 'Workers AI') {
    const res = await fetch(worker, {
      method: 'POST',
      signal,
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!res.ok) throw Error()
    const result = await res.json()
    if (result.provider !== provider) throw Error()
    return 'task' in input
      ? { provider, options: checkOptions({ options: result.options }, input) }
      : { provider, ...checkAdvice(result, input) }
  }
  const job = inferenceJob(input)
  const groq = provider === 'Groq'
  const url = groq
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent'
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...(groq ? { Authorization: 'Bearer ' + key } : { 'x-goog-api-key': key }),
    },
    body: JSON.stringify(
      groq
        ? {
            model: 'openai/gpt-oss-20b',
            reasoning_effort: 'low',
            max_completion_tokens: job.maxTokens + 1000,
            messages: [
              { role: 'system', content: job.system },
              { role: 'user', content: job.prompt },
            ],
            response_format: {
              type: 'json_schema',
              json_schema: { name: 'briefready', schema: job.schema, strict: false },
            },
          }
        : {
            systemInstruction: { parts: [{ text: job.system }] },
            contents: [{ role: 'user', parts: [{ text: job.prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              responseJsonSchema: job.schema,
              maxOutputTokens: job.maxTokens + 1000,
            },
          },
    ),
  })
  if (!res.ok) throw Error()
  const body = await res.json()
  const value = groq
    ? body.choices[0].message.content
    : body.candidates[0].content.parts.find((part: { thought?: boolean }) => !part.thought).text
  return finishInference(value, input, provider)
}

export async function routeBR(input: InferenceInput) {
  // Configure only server-side credentials from accounts with billing disabled.
  // Never send an earlier provider's result to the next one.
  for (const provider of ['Workers AI', 'Groq', 'BR built-in rules', 'Gemini'] as const) {
    try {
      if (provider === 'BR built-in rules') {
        const proposal = builtIn(input)
        if (proposal) return proposal
        continue
      }
      const key = (
        provider === 'Workers AI'
          ? process.env.BR_WORKER_SECRET
          : provider === 'Groq'
            ? process.env.GROQ_API_KEY
            : process.env.GEMINI_API_KEY
      )?.trim()
      if (key) {
        const result = await generate(input, provider, key)
        if (
          'task' in input &&
          input.task === 'edit' &&
          'options' in result &&
          result.options?.[0] === 'No change'
        )
          continue
        return result
      }
    } catch {
      console.warn('BR skipped unavailable or invalid result from', provider)
    }
  }
  return builtIn(input, true)
}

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
    const result = await routeBR(input)
    return result ? json(result) : offline()
  } catch {
    return offline()
  }
}
export default { fetch: handleAssist }
