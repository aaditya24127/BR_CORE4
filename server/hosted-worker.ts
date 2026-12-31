import { inferenceInput, inferenceJob, finishInference } from '../src/br.ts'

type Bindings = {
  BR_WORKER_SECRET: string
  AI: { run(model: string, data: unknown): Promise<{ response: unknown }> }
}

// Vercel authenticates project sessions and limits demo requests. Never accept
// arbitrary model names, prompts, or token budgets from a public caller.
export default {
  async fetch(request: Request, env: Bindings) {
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/assist')
      return new Response(null, { status: 404 })
    if (
      !env.BR_WORKER_SECRET ||
      request.headers.get('Authorization') !== 'Bearer ' + env.BR_WORKER_SECRET
    )
      return new Response(null, { status: 403 })
    const input = inferenceInput.safeParse(await request.json().catch(() => null))
    if (!input.success) return new Response(null, { status: 400 })
    const job = inferenceJob(input.data)
    try {
      const result = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        messages: [
          { role: 'system', content: job.system },
          { role: 'user', content: job.prompt },
          ...('task' in input.data && input.data.task === 'edit'
            ? [
                {
                  role: 'user',
                  content:
                    'Translate only the instruction field. For example, round buttons and a FAQ means {"options":["make buttons rounded","add a FAQ"]}. Include all matching edits.',
                },
              ]
            : []),
        ],
        response_format: { type: 'json_schema', json_schema: job.schema },
        max_tokens: job.maxTokens,
        temperature: 0.2,
      })
      return Response.json(finishInference(result.response, input.data, 'Workers AI'), {
        headers: { 'Cache-Control': 'no-store' },
      })
    } catch {
      return new Response(null, { status: 503 })
    }
  },
}
