import { inferenceInput, inferenceJob, finishInference } from '../../src/br'
type Env = {
  AI: { run: (model: string, input: unknown) => Promise<{ response: unknown }> }
  BR_MODEL: string
  SUPABASE_URL: string
  SUPABASE_PUBLISHABLE_KEY: string
  BR_LIMIT: { limit: (value: { key: string }) => Promise<{ success: boolean }> }
}
export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const error = (status: number) =>
    Response.json({ error: 'BR is unavailable. Continue with guided questions.' }, { status })
  try {
    const authorization = request.headers.get('authorization')
    if (!authorization) return error(401)
    const auth = await fetch(env.SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, authorization },
    })
    if (!auth.ok) return error(401)
    const user = (await auth.json()) as { id: string }
    if (!(await env.BR_LIMIT.limit({ key: user.id })).success) return error(429)
    const input = inferenceInput.parse(await request.json())
    const job = inferenceJob(input)
    const result = await env.AI.run(env.BR_MODEL, {
      messages: [
        { role: 'system', content: job.system },
        { role: 'user', content: job.prompt },
      ],
      response_format: { type: 'json_schema', json_schema: job.schema },
      max_tokens: job.maxTokens,
    })
    return Response.json(finishInference(result.response, input, 'Workers AI'), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return error(503)
  }
}
