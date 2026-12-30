import { useEffect, useRef } from 'react'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Scene3D } from './schema'

type Object3D = Scene3D['objects'][number]
function geometry(kind: Object3D['shape']) {
  switch (kind) {
    case 'Knot':
      return new T.TorusKnotGeometry(0.72, 0.255, 192, 36)
    case 'Ring':
      return new T.TorusGeometry(0.8, 0.245, 48, 112)
    case 'Gem':
      return new T.IcosahedronGeometry(1.05, 0)
    case 'Capsule':
      return new T.CapsuleGeometry(0.54, 1.1, 32, 64)
    case 'Cone':
      return new T.ConeGeometry(0.9, 1.95, 64)
    case 'Cylinder':
      return new T.CylinderGeometry(0.65, 0.65, 1.85, 64)
    case 'Cube':
      return new RoundedBoxGeometry(1.52, 1.52, 1.52, 6, 0.2)
    case 'Wave':
      return new T.TorusKnotGeometry(0.64, 0.19, 288, 32, 3, 5)
    default:
      return new T.SphereGeometry(0.97, 80, 56)
  }
}
function makeGroup() {
  const group = new T.Group()
  const meshes: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = []
  function remove() {
    const mesh = meshes.pop()!
    mesh.geometry.dispose()
    mesh.material.dispose()
    group.remove(mesh)
  }
  function draw(sceneData: Scene3D) {
    const { objects } = sceneData
    while (meshes.length > objects.length) remove()
    objects.forEach((s, i) => {
      let m = meshes[i]
      if (!m) {
        m = new T.Mesh(geometry(s.shape), new T.MeshStandardMaterial())
        meshes.push(m)
        group.add(m)
      } else if (m.name !== s.shape) {
        m.geometry.dispose()
        m.geometry = geometry(s.shape)
      }
      m.name = s.shape
      m.material.color.set(s.color)
      m.material.metalness = s.metal / 100
      m.material.roughness = Math.max(0.03, s.rough / 100)
      m.rotation.set(...(s.rotation.map(T.MathUtils.degToRad) as [number, number, number]))
      m.scale.setScalar(s.scale / 100)
      m.position.set(s.x / 100, s.y / 100, s.z / 100)
    })
  }
  return {
    group,
    draw,
    exportModel: async () => {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
      return new GLTFExporter().parseAsync(group, { binary: true }) as Promise<ArrayBuffer>
    },
    dispose: () => {
      while (meshes.length) remove()
    },
  }
}
export async function sceneFile(data: Scene3D) {
  const model = makeGroup()
  try {
    model.draw(data)
    return new Blob([await model.exportModel()], { type: 'model/gltf-binary' })
  } finally {
    model.dispose()
  }
}
function createView(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  })
  renderer.setSize(900, 900, false)
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 1, 0.1, 30)
  camera.position.z = 5.45
  const lighting = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment()
  const env = lighting.fromScene(room, 0.04)
  scene.environment = env.texture
  room.dispose()
  lighting.dispose()
  const key = new T.DirectionalLight(0xfff8ea, 2.3),
    rim = new T.DirectionalLight(0xb6bcff, 3.2)
  key.position.set(3, 4, 3)
  rim.position.set(-2, 3, -3)
  const model = makeGroup()
  const { group } = model
  scene.add(key, rim, group)
  function draw(sceneData: Scene3D) {
    const { light, backdrop, transparent } = sceneData
    model.draw(sceneData)
    renderer.setClearColor(transparent ? 0 : backdrop, transparent ? 0 : 1)
    renderer.toneMappingExposure = light / 100
    renderer.render(scene, camera)
  }
  return {
    draw,
    pick: (x: number, y: number) => {
      const ray = new T.Raycaster()
      ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), camera)
      const hit = ray.intersectObjects(group.children, false)[0]
      return hit ? group.children.findIndex((m) => m === hit.object) : -1
    },
    exportModel: model.exportModel,
    canvas,
    spin: (x: number, y: number) => {
      group.rotation.set(x, y, 0)
      renderer.render(scene, camera)
    },
    dispose: () => {
      model.dispose()
      env.dispose()
      renderer.dispose()
    },
  }
}
export type View = ReturnType<typeof createView>
export default function ThreeView({
  scene,
  view,
  failed,
  change,
  active,
  move,
}: {
  scene: Scene3D
  view: React.RefObject<View | undefined>
  failed: () => void
  change: (id: number, obj: Partial<Object3D>) => void
  active: number
  move: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number; id: number; original: Object3D }>(undefined)
  useEffect(() => {
    try {
      view.current = createView(ref.current!)
    } catch {
      failed()
    }
    return () => {
      view.current?.dispose()
      view.current = undefined
    }
  }, [view, failed])
  useEffect(() => {
    view.current?.draw(scene)
  }, [scene, view])
  return (
    <canvas
      aria-label="3D preview"
      ref={ref}
      onPointerDown={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const hit =
          view.current?.pick(
            (e.clientX - rect.left) / rect.width,
            (e.clientY - rect.top) / rect.height,
          ) ?? -1
        const id = hit < 0 ? active : hit
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { id, x: e.clientX, y: e.clientY, original: scene.objects[id] }
        change(id, {})
      }}
      onPointerMove={(e) => {
        const start = drag.current
        if (!start) return
        const dx = e.clientX - start.x,
          dy = e.clientY - start.y
        const { rotation, x, y } = start.original
        const wrap = (n: number) => ((Math.round(n) % 360) + 360) % 360
        const bound = (n: number) => Math.round(Math.max(-180, Math.min(180, n)))
        const factor = 343 / e.currentTarget.clientWidth
        change(
          start.id,
          move
            ? { x: bound(x + dx * factor), y: bound(y - dy * factor) }
            : { rotation: [wrap(rotation[0] + dy * 0.7), wrap(rotation[1] + dx * 0.7), rotation[2]] },
        )
      }}
      onLostPointerCapture={() => {
        drag.current = undefined
      }}
    />
  )
}
export function Turntable({
  data,
  style,
  fallback,
}: {
  data: Scene3D
  style: React.CSSProperties
  fallback: React.ReactNode
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    view = useRef<View>(undefined)
  const angle = useRef([0, 0]),
    pointer = useRef<number[]>([])
  useEffect(() => {
    const el = ref.current!
    const visible = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting) {
        view.current?.dispose()
        view.current = undefined
        el.hidden = true
        return
      }
      try {
        view.current ??= createView(el)
        view.current.draw(data)
        view.current.spin(angle.current[0], angle.current[1])
        el.hidden = false
      } catch {
        el.hidden = true
      }
    })
    visible.observe(el.parentElement!)
    return () => {
      visible.disconnect()
      view.current?.dispose()
      view.current = undefined
    }
  }, [data])
  function spin(dx: number, dy: number) {
    const [x, y] = (angle.current = [angle.current[0] + dy, angle.current[1] + dx])
    view.current?.spin(x, y)
  }
  return (
    <>
      <canvas
        hidden
        ref={ref}
        style={style}
        tabIndex={0}
        className="br-turntable"
        aria-label="Rotate 3D scene by dragging or using arrow keys"
        title="Drag to rotate"
        onPointerDown={(e) => {
          e.stopPropagation()
          e.currentTarget.setPointerCapture(e.pointerId)
          pointer.current = [e.clientX, e.clientY]
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
          spin((e.clientX - pointer.current[0]) * 0.013, (e.clientY - pointer.current[1]) * 0.013)
          pointer.current = [e.clientX, e.clientY]
        }}
        onKeyDown={(e) => {
          if (e.key.startsWith('Arrow')) {
            e.preventDefault()
            spin(
              e.key === 'ArrowLeft' ? -0.2 : e.key === 'ArrowRight' ? 0.2 : 0,
              e.key === 'ArrowUp' ? -0.2 : e.key === 'ArrowDown' ? 0.2 : 0,
            )
          }
        }}
      />
      {fallback}
    </>
  )
}
