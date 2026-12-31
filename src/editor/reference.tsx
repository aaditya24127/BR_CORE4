import { useEffect, useState } from 'react'
import { Stage, Layer, Image as Picture, Rect } from 'react-konva'
import { source } from './media'
import { Scan } from './scan'
import { Button, Modal } from '../ui'
import type { Design } from './schema'
type Asset = Design['assets'][number]
export default function Reference({
  asset: a,
  demo,
  editScene,
  save,
  remove,
  close,
}: {
  asset: Asset
  demo: boolean
  editScene?: () => void
  save: (next: Asset, place?: boolean, primary?: string) => void
  remove: () => void
  close: () => void
}) {
  const [img, load] = useState<HTMLImageElement>(),
    [reference, note] = useState(a.reference),
    [include, mark] = useState(a.include)
  const [preferences, prefer] = useState(a.preferences || [])
  const [primary, choose] = useState<string>()
  const [region, draw] = useState(a.region),
    [start, drag] = useState<number[]>()
  const width = Math.min(440, innerWidth * 0.8, img ? (330 * img.width) / img.height : 440),
    height = img ? (width * img.height) / img.width : 200
  useEffect(() => {
    if (!a.name.toLowerCase().endsWith('.mp4'))
      void source('upload:' + a.id).then((url) => {
        const image = new Image()
        image.crossOrigin = 'anonymous'
        image.onload = () => load(image)
        image.src = url
      })
  }, [a])
  return (
    <Modal title="Asset and reference" close={close}>
      <b>{a.name}</b>
      {editScene && <Button onClick={editScene}>Edit 3D scene</Button>}
      {img && (
        <>
          <small>Drag across the image to identify an area. The original stays unchanged.</small>
          <Stage
            width={width}
            height={height}
            onPointerDown={(e) => {
              const v = e.target.getStage()?.getPointerPosition()
              if (v) drag([v.x, v.y])
            }}
            onPointerUp={() => {
              drag(undefined)
              if (region && (region[2] < 1 || region[3] < 1)) draw(undefined)
            }}
            onPointerMove={(e) => {
              const v = e.target.getStage()?.getPointerPosition()
              if (start && v) {
                const x = Math.min(width, Math.max(0, v.x)),
                  y = Math.min(height, Math.max(0, v.y))
                draw([
                  (Math.min(start[0], x) * 100) / width,
                  (Math.min(start[1], y) * 100) / height,
                  (Math.abs(x - start[0]) * 100) / width,
                  (Math.abs(y - start[1]) * 100) / height,
                ])
              }
            }}
          >
            <Layer>
              <Picture image={img} width={width} height={height} />
              {region && (
                <Rect
                  x={(region[0] * width) / 100}
                  y={(region[1] * height) / 100}
                  width={(region[2] * width) / 100}
                  height={(region[3] * height) / 100}
                  stroke="#6438f5"
                  strokeWidth={3}
                  fill="#6728ff25"
                />
              )}
            </Layer>
          </Stage>
          {region && (
            <button className="link" onClick={() => draw(undefined)}>
              Clear selection
            </button>
          )}
        </>
      )}
      {img && (
        <>
          {!start && !/\.svg$/i.test(a.name) && !editScene && (
            <Scan
              key={JSON.stringify(region)}
              img={img}
              region={region}
              demo={demo}
              choose={choose}
              add={(s) =>
                note((previous) =>
                  previous.includes(s)
                    ? previous
                    : [previous, s].filter(Boolean).join('\n').slice(0, 1500),
                )
              }
            />
          )}
          {primary && (
            <button className="link" onClick={() => choose(undefined)}>
              Use {primary} as primary on save · Cancel
            </button>
          )}
          <small>
            {img.naturalWidth} × {img.naturalHeight} px ·{' '}
            {img.naturalWidth < 600
              ? 'This may appear soft on a large display.'
              : 'Check the crop at each device width.'}
          </small>
          <details>
            <summary>What do you like about this reference?</summary>
            <div className="ed-tabs">
              {[
                'Colour palette',
                'Typography',
                'Button style',
                'Header',
                'Footer',
                'Layout',
                'Background',
                '3D appearance',
                'Images',
                'Cards',
                'Spacing',
                'Navigation',
                'Overall style',
              ].map((s) => (
                <button
                  key={s}
                  className={preferences.includes(s) ? 'on' : ''}
                  onClick={() =>
                    prefer(
                      preferences.includes(s) ? preferences.filter((a) => a !== s) : [...preferences, s],
                    )
                  }
                >
                  {s}
                </button>
              ))}
            </div>
          </details>
        </>
      )}
      <label>
        What should this reference guide?
        <textarea
          value={reference}
          maxLength={1500}
          onChange={(e) => note(e.target.value)}
          placeholder="e.g. Rounded buttons and colours only"
        />
      </label>
      <label className="row">
        <input type="checkbox" checked={include} onChange={(e) => mark(e.target.checked)} />
        Include file in brief
      </label>
      <div className="row">
        <Button onClick={() => save({ ...a, reference, include, region, preferences }, true, primary)}>
          Place on selection
        </Button>
        <Button
          variant="outline"
          onClick={() => save({ ...a, reference, include, region, preferences }, false, primary)}
        >
          Save reference
        </Button>
      </div>
      <button className="link" onClick={remove}>
        Remove from this draft
      </button>
    </Modal>
  )
}
