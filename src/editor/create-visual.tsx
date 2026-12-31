import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { Sparkles, ImagePlus, Box } from 'lucide-react'
import { cloud, request } from '../api'
import { Button, Modal } from '../ui'
import type { Project } from '../model'
import type { Design, Scene3D } from './schema'
const Scene = lazy(() => import('./scene'))
type Asset = Design['assets'][number]
export type CreateProps = {
  original?: Asset
  replace: boolean
  saving: boolean
  save: (blob: Blob, where: string, reference: string, scene?: Scene3D) => Promise<void>
}
const styleOptions = [
  'Studio photography',
  'Editorial illustration',
  '3D product render',
  'Watercolour',
  'Homepage concept',
  'Dashboard concept',
  'Product page concept',
  'Login screen concept',
]
function ImageMaker({
  save,
  replace,
  saving,
  project,
  design,
  demo,
}: CreateProps & { project: Project; design: Design; demo: boolean }) {
  const [prompt, write] = useState(project.request.replace(/\s+/g, ' ').slice(0, 320))
  const [aspect, shape] = useState('Landscape'),
    [style, look] = useState(styleOptions[0]),
    [colour, tint] = useState('')
  const [error, warn] = useState(''),
    [busy, wait] = useState(false)
  const [result, show] = useState<{ png: string; seed: number }>()
  const controller = useRef<AbortController>(undefined)
  useEffect(() => () => controller.current?.abort(), [])
  async function generate() {
    const signal = (controller.current = new AbortController()).signal
    const description = [
      style,
      prompt.trim().replace(/\s+/g, ' '),
      colour.trim().replace(/\s+/g, ' '),
      'balanced composition, detailed, soft natural lighting',
    ]
      .filter(Boolean)
      .join(', ')
    wait(true)
    warn('')
    show(undefined)
    try {
      const data = await request<{ png: string; seed: number }>(
        'studio',
        { demo, task: 'generate', aspect, prompt: description },
        'POST',
        undefined,
        signal,
      )
      if (!signal.aborted) show(data)
    } catch (e) {
      if (!signal.aborted) warn(e instanceof Error ? e.message : 'Could not create this image.')
    } finally {
      if (controller.current?.signal === signal) wait(false)
    }
  }
  function place(where: string) {
    if (!result) return
    const bytes = Uint8Array.from(atob(result.png), (s) => s.charCodeAt(0))
    void save(
      new Blob([bytes], { type: 'image/png' }),
      where,
      'BR · Stable Diffusion 1.5 · seed ' + result.seed,
    )
  }
  return (
    <>
      <div className="br-maker">
        <div className="br-stage">
          {result ? (
            <img alt="Generated concept" src={'data:image/png;base64,' + result.png} />
          ) : (
            <div className="br-empty" role="status">
              <Sparkles size={38} />
              <b>{busy ? 'Creating on your GPU…' : 'Imagine a visual'}</b>
              <small>
                {busy
                  ? 'Keep this window open while BR renders your image.'
                  : 'Describe a subject, setting and lighting. Short, visual prompts work best.'}
              </small>
            </div>
          )}
        </div>
        <div className="br-prompt">
          <label>
            Describe the image
            <textarea value={prompt} maxLength={320} onChange={(e) => write(e.target.value)} />
          </label>
          <button
            className="link"
            onClick={() =>
              write(
                design.template.split(' / ').at(-1) +
                  ' for ' +
                  project.name.slice(0, 120) +
                  ', ' +
                  design.theme.theme +
                  ' style, uncluttered background',
              )
            }
          >
            Use template and brand
          </button>
          <label>
            Visual style
            <select value={style} onChange={(e) => look(e.target.value)}>
              {styleOptions.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Colour direction
            <input
              placeholder="Warm amber and cream"
              maxLength={60}
              value={colour}
              onChange={(e) => tint(e.target.value)}
            />
          </label>
          <div className="br-shapes">
            {['Landscape', 'Square', 'Portrait'].map((s) => (
              <button key={s} aria-pressed={s === aspect} onClick={() => shape(s)}>
                {s}
              </button>
            ))}
          </div>
          {cloud ? (
            <small>Open the local workspace to generate images.</small>
          ) : busy ? (
            <Button variant="outline" onClick={() => controller.current?.abort()}>
              Cancel generation
            </Button>
          ) : (
            <Button disabled={saving || prompt.trim().length < 3} onClick={() => void generate()}>
              <Sparkles />
              {result ? 'Generate another' : 'Generate image'}
            </Button>
          )}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {result ? (
        <div className="br-foot">
          <Button variant="outline" disabled={saving} onClick={() => place('asset')}>
            Save as reference
          </Button>
          <Button variant="outline" disabled={saving} onClick={() => place('new')}>
            Add to page
          </Button>
          {replace && (
            <Button disabled={saving} onClick={() => place('replace')}>
              Replace image
            </Button>
          )}
        </div>
      ) : (
        <small>
          Local Stable Diffusion 1.5 · This creates a reference image. Text and controls in it are part
          of the image.
        </small>
      )}
    </>
  )
}
export default function CreateVisual({
  initial,
  close,
  place,
  project,
  design,
  demo,
  original,
  replace,
}: {
  initial: string
  close: () => void
  place: CreateProps['save']
  project: Project
  design: Design
  demo: boolean
  original?: Asset
  replace: boolean
}) {
  const [mode, choose] = useState(initial)
  const [error, warn] = useState(''),
    [saving, wait] = useState(false)
  const save: CreateProps['save'] = async (...args) => {
    wait(true)
    try {
      await place(...args)
      close()
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const props = { save, replace, saving, original }
  return (
    <Modal
      wide
      title={mode === 'scene' ? '3D studio' : 'BR image studio'}
      close={() => {
        if (!saving) close()
      }}
    >
      <div className="br-actions">
        <button aria-pressed={mode === 'generate'} onClick={() => choose('generate')}>
          <ImagePlus /> AI image
        </button>
        <button aria-pressed={mode === 'scene'} onClick={() => choose('scene')}>
          <Box /> 3D scene
        </button>
      </div>
      {mode === 'scene' ? (
        <Suspense fallback={<p>Preparing studio…</p>}>
          <Scene {...props} />
        </Suspense>
      ) : (
        <ImageMaker {...props} {...{ project, design, demo }} />
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  )
}
