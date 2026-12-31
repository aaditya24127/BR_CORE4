import { useState, useRef, useCallback } from 'react'
import { Move, Rotate3d, Download, Plus, Copy, Trash2, RotateCcw } from 'lucide-react'
import { Button } from '../ui'
import { shapes, type Scene3D } from './schema'
import ThreeView, { type View } from './three-view'
import type { CreateProps } from './create-visual'
type Item = Scene3D['objects'][number]
const initial: Scene3D = {
  objects: [
    {
      shape: 'Knot',
      metal: 58,
      rough: 20,
      color: '#7143f4',
      rotation: [22, 29, 18],
      x: 0,
      y: 0,
      z: 0,
      scale: 100,
    },
  ],
  light: 118,
  backdrop: '#f0edff',
  transparent: true,
}
function Slider({
  label,
  value,
  set,
  min = 0,
  max = 100,
}: {
  label: string
  value: number
  set: (v: number) => void
  min?: number
  max?: number
}) {
  return (
    <label className="br-slider">
      <span>{label}</span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
      <output>{value}</output>
    </label>
  )
}
export default function Scene({ save, original, replace, saving }: CreateProps) {
  const [scene, set] = useState(original?.scene || initial),
    [id, select] = useState(0),
    [move, mode] = useState(false)
  const view = useRef<View>(undefined)
  const [error, warn] = useState('')
  const failed = useCallback(
    () => warn('3D preview needs WebGL 2. Enable browser graphics acceleration and reopen the editor.'),
    [],
  )
  const objects = scene.objects,
    item = objects[id]
  const update = (i: number, part: Partial<Item>) => {
    select(i)
    set((s) => ({ ...s, objects: s.objects.map((o, j) => (j === i ? { ...o, ...part } : o)) }))
  }
  const patch = (part: Partial<Item>) => update(id, part)
  function add(duplicate: boolean) {
    select(objects.length)
    set({
      ...scene,
      objects: [
        ...objects,
        duplicate
          ? { ...item, x: item.x > 110 ? item.x - 45 : item.x + 45 }
          : { ...initial.objects[0], shape: 'Orb', scale: 43, x: 72, y: -67, z: 65, color: '#ffbd72' },
      ],
    })
  }
  async function download() {
    try {
      const model = await view.current?.exportModel()
      if (!model) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([model], { type: 'model/gltf-binary' }))
      link.download = 'BriefReady-scene.glb'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    } catch {
      warn('Could not export this scene. Try saving an image.')
    }
  }
  function place(where: string) {
    const canvas = view.current?.canvas
    canvas?.toBlob((blob) => {
      if (blob)
        void save(blob, where, '3D composition · ' + objects.map((o) => o.shape).join(', '), scene)
    }, 'image/png')
  }
  return (
    <>
      <div className="br-maker">
        <div>
          <div className={'br-stage ' + (scene.transparent ? 'checkers' : '')}>
            <ThreeView {...{ scene, view, failed, move }} change={update} active={id} />
          </div>
          <div className="br-actions">
            <button aria-pressed={!move} onClick={() => mode(false)}>
              <Rotate3d /> Rotate
            </button>
            <button aria-pressed={move} onClick={() => mode(true)}>
              <Move /> Move
            </button>
            <button
              onClick={() => {
                set(original?.scene || initial)
                select(0)
              }}
            >
              <RotateCcw /> Reset
            </button>
          </div>
          <small>
            Drag an object to {move ? 'move' : 'rotate'} it. Select a layer to edit an object behind
            another.
          </small>
          <label className="br-actions">
            <input
              type="checkbox"
              checked={scene.interactive !== false}
              onChange={(e) => set({ ...scene, interactive: e.target.checked })}
            />
            Rotate in website preview
          </label>
          <div className="br-actions">
            <label>
              <input
                type="checkbox"
                checked={scene.transparent}
                onChange={(e) => set({ ...scene, transparent: e.target.checked })}
              />{' '}
              Transparent
            </label>
            {!scene.transparent && (
              <input
                aria-label="Backdrop"
                type="color"
                value={scene.backdrop}
                onChange={(e) => set({ ...scene, backdrop: e.target.value })}
              />
            )}
            <button onClick={() => void download()}>
              <Download /> GLB
            </button>
          </div>
        </div>
        <div>
          <div className="br-actions">
            <select aria-label="Object layer" value={id} onChange={(e) => select(+e.target.value)}>
              {objects.map((o, i) => (
                <option value={i} key={i}>
                  {i + 1} · {o.shape}
                </option>
              ))}
            </select>
            <button disabled={objects.length >= 8} title="Add object" onClick={() => add(false)}>
              <Plus />
            </button>
            <button disabled={objects.length >= 8} title="Duplicate object" onClick={() => add(true)}>
              <Copy />
            </button>
            <button
              disabled={objects.length === 1}
              title="Delete object"
              onClick={() => {
                set({ ...scene, objects: objects.filter((_, j) => j !== id) })
                select(Math.max(0, id - 1))
              }}
            >
              <Trash2 />
            </button>
          </div>
          <div className="br-shapes">
            {shapes.map((shape) => (
              <button key={shape} aria-pressed={shape === item.shape} onClick={() => patch({ shape })}>
                {shape}
              </button>
            ))}
          </div>
          <label className="br-tint">
            Material{' '}
            <input type="color" value={item.color} onChange={(e) => patch({ color: e.target.value })} />
            {item.color}
          </label>
          <Slider label="Metallic" value={item.metal} set={(metal) => patch({ metal })} />
          <Slider label="Roughness" value={item.rough} set={(rough) => patch({ rough })} />
          <Slider
            label="Lighting"
            max={200}
            value={scene.light}
            set={(light) => set({ ...scene, light })}
          />
          <Slider
            label="Scale"
            min={10}
            max={200}
            value={item.scale}
            set={(scale) => patch({ scale })}
          />
          {(['x', 'y', 'z'] as const).map((key, i) => (
            <Slider
              key={key}
              label={(move ? 'Move ' : 'Rotate ') + key.toUpperCase()}
              min={move ? -180 : 0}
              max={move ? 180 : 360}
              value={move ? item[key] : item.rotation[i]}
              set={(v) => {
                if (move) patch({ [key]: v })
                else {
                  const rotation: [number, number, number] = [...item.rotation]
                  rotation[i] = v
                  patch({ rotation })
                }
              }}
            />
          ))}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="br-foot">
        <small>Save an editable scene and a transparent or solid PNG.</small>
        <Button variant="outline" disabled={saving || !!error} onClick={() => place('new')}>
          Add to page
        </Button>
        {replace && (
          <Button disabled={saving || !!error} onClick={() => place('replace')}>
            Replace image
          </Button>
        )}
      </div>
    </>
  )
}
