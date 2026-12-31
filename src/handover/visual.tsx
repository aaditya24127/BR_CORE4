import { useState } from 'react'
import { Canvas } from '../editor/canvas'
import { fontCSS } from '../editor/library'
import type { Design } from '../editor/schema'
export default function VisualPreview({ d }: { d: Design }) {
  const [index, set] = useState(0)
  return (
    <>
      <style>{fontCSS}</style>
      <select aria-label="Preview page" value={index} onChange={(e) => set(+e.target.value)}>
        {d.pages.map((page, i) => (
          <option key={page.id} value={i}>
            {page.name}
          </option>
        ))}
      </select>
      <div className="release-visual">
        <Canvas
          preview
          d={d}
          page={d.pages[index]}
          selected={0}
          select={() => {}}
          go={(dest) => {
            const i = d.pages.findIndex((a) => a.name === dest)
            if (i >= 0) set(i)
          }}
          reorder={() => {}}
        />
      </div>
    </>
  )
}
