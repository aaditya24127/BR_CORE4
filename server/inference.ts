import { statSync } from 'node:fs'
import type { GbnfJsonSchema } from 'node-llama-cpp'
import { resolve } from 'node:path'
import { finishInference, inferenceJob, type InferenceInput } from '../src/br.ts'

async function load() {
  const { getLlama, LlamaChatSession } = await import('node-llama-cpp')
  const llama = await getLlama({ build: 'never', gpu: false })
  const model = await llama.loadModel({ modelPath: resolve('.local/qwen.gguf') })
  return { model, llama, LlamaChatSession }
}
// Vite reloads the server module on edits. Retain only the shared model weights.
const runtime = globalThis as typeof globalThis & { briefReadyModel?: ReturnType<typeof load> }
async function infer(job: ReturnType<typeof inferenceJob>, signal: AbortSignal, creative: boolean) {
  runtime.briefReadyModel ??= load().catch((e) => {
    runtime.briefReadyModel = undefined
    throw e
  })
  const { model, llama, LlamaChatSession } = await runtime.briefReadyModel
  signal.throwIfAborted()
  const grammar = await llama.createGrammarForJsonSchema<GbnfJsonSchema>(job.schema)
  const context = await model.createContext({ contextSize: 4096 })
  try {
    const session = new LlamaChatSession({
      contextSequence: context.getSequence(),
      systemPrompt: job.system,
    })
    return await session.prompt(job.prompt + ' /no_think', {
      grammar,
      temperature: creative ? 0.72 : 0.15,
      maxTokens: job.maxTokens,
      signal,
    })
  } finally {
    await context.dispose()
  }
}
let queue = Promise.resolve()
let pending = 0
export async function localAdvice(input: InferenceInput, cancel?: AbortSignal) {
  if (pending >= 3) throw Error('Busy')
  const signal = AbortSignal.any([AbortSignal.timeout(60000), ...(cancel ? [cancel] : [])])
  const job = inferenceJob(input)
  const previous = queue
  let release!: () => void
  queue = new Promise<void>((done) => {
    release = done
  })
  pending++
  try {
    await previous
    signal.throwIfAborted()
    if (process.env.OLLAMA_MODEL) {
      const response = await fetch('http://127.0.0.1:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL,
          stream: false,
          format: job.schema,
          messages: [
            { role: 'system', content: job.system },
            { role: 'user', content: job.prompt },
          ],
          options: { num_predict: job.maxTokens },
        }),
        signal,
      })
      if (!response.ok) throw Error('Ollama unavailable')
      return finishInference((await response.json()).message.content, input, 'Ollama · local')
    }
    if (statSync('.local/qwen.gguf').size !== 1834426016) throw Error('Model unavailable')
    return finishInference(
      await infer(job, signal, 'task' in input && input.task === 'copy'),
      input,
      'Qwen · local',
    )
  } finally {
    pending--
    release()
  }
}
