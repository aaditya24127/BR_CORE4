import { useEffect, useRef, useState } from 'react'
import { cloud, suggest, remoteAI } from './api'
import type { SuggestionInput } from './br'

// Keep generations tied to the exact draft and selection that started them.
export function useBR(scope: string) {
  const current = useRef<AbortController | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Awaited<ReturnType<typeof suggest>>>()
  function clear() {
    current.current?.abort()
    current.current = null
    setLoading(false)
    setResult(undefined)
    setError('')
  }
  useEffect(() => {
    clear()
    return () => current.current?.abort()
  }, [scope])
  async function run(input: SuggestionInput) {
    if (
      cloud &&
      !window.confirm(
        'Send the request, project decisions, follow-ups and selected content for suggestions? This uses ' +
          remoteAI +
          '.',
      )
    )
      return
    clear()
    const controller = new AbortController()
    current.current = controller
    setLoading(true)
    try {
      const data = await suggest(input, controller.signal)
      if (controller.signal.aborted) return
      setResult(data)
      return data
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error && /one minute|sign in|Online AI/i.test(e.message)
            ? e.message
            : 'BR couldn’t generate a usable suggestion. Retry or continue manually.',
        )
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }
  return { loading, error, result, run, clear }
}
