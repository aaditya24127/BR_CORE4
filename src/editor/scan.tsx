import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { cloud, request } from '../api'
import { captureReference } from './vision'

export function Scan({
  img,
  region,
  demo,
  add,
  choose,
}: {
  img: HTMLImageElement
  region?: number[]
  demo: boolean
  add: (text: string) => void
  choose: (hex: string) => void
}) {
  const [colors, setColors] = useState<string[]>([])
  const [summary, setSummary] = useState(''),
    [error, setError] = useState('')
  const [retry, again] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const { colors, png } = captureReference(img, region)
        setColors(colors)
        if (cloud) {
          setError('This workspace supports colour sampling. Open the local app for BR vision.')
          return
        }
        const result = await request<{ description: string }>(
          'studio',
          { demo, task: 'vision', png },
          'POST',
          undefined,
          controller.signal,
        )
        if (!controller.signal.aborted) setSummary(result.description)
      } catch (e) {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : 'Could not read this image.')
      }
    }, 440)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [img, region, demo, retry])
  return (
    <section className="br-scan">
      <strong>
        <Sparkles size={16} /> BR vision · {region ? 'Selected area' : 'Full image'}
      </strong>
      <div role="status">{summary || error || 'Reading this image on your computer…'}</div>
      {colors.length > 0 && (
        <>
          <small>Choose a swatch to try it as the primary colour on save.</small>
          <div className="visual-swatches">
            {colors.map((hex) => (
              <button key={hex} title={'Use ' + hex} onClick={() => choose(hex)}>
                <span style={{ background: hex }} />
                {hex}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="row">
        {summary && (
          <button className="link" onClick={() => add(summary)}>
            Add BR notes
          </button>
        )}
        {colors.length > 0 && (
          <button className="link" onClick={() => add('Palette · ' + colors.join(', '))}>
            Add palette to notes
          </button>
        )}
        {error && !cloud && (
          <button
            className="link"
            onClick={() => {
              setError('')
              again(retry + 1)
            }}
          >
            Retry analysis
          </button>
        )}
      </div>
    </section>
  )
}
