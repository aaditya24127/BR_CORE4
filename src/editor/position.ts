import type { PointerEvent as ReactPointerEvent } from 'react'
import type { Props } from './schema'
type Offset = { x: number; y: number }
export const movable = (key: string) =>
  /^[a-z]+(?:-(?:\d+|search|cart|login|hamburger))?$/.test(key) &&
  !['navigation', 'section'].includes(key)

export function positions(p: Props, key: string, point?: Offset) {
  const positions = { ...p.positions }
  if (point && (point.x || point.y)) positions[key] = point
  else delete positions[key]
  return { positions }
}

function translate(node: HTMLElement, offset?: Offset) {
  node.style.translate = offset ? offset.x + 'cqw ' + offset.y + 'cqw' : ''
  node.toggleAttribute('data-moved', !!offset)
  if (!offset) node.removeAttribute('data-outside')
  else {
    const frame = node.closest('[data-block]')?.getBoundingClientRect()
    const box = node.getBoundingClientRect()
    node.toggleAttribute(
      'data-outside',
      !!frame &&
        (box.top < frame.top ||
          box.bottom > frame.bottom ||
          box.left < frame.left ||
          box.right > frame.right),
    )
  }
}

// Some parts have nested artwork or an entire card sharing a text key.
// Move the artwork wrapper once, and only the caption when editing card text.
export function positionParts(section: HTMLElement, p: Props, active?: string) {
  const parts = new Map<string, HTMLElement>()
  for (const node of section.querySelectorAll<HTMLElement>('[data-edit]')) {
    const key = node.dataset.edit!
    if (movable(key) && (!parts.has(key) || parts.get(key)?.classList.contains('site-card')))
      parts.set(key, node)
  }
  for (const [key, node] of parts) {
    if (node.hasAttribute('data-dragging')) continue
    const chosen = key === active
    if (chosen) node.dataset.chosen = 'true'
    else node.removeAttribute('data-chosen')
    if (!p.positions?.[key] && node.hasAttribute('data-moved')) translate(node)
  }
  const site = section.closest<HTMLElement>('.site')
  if (!site || !p.positions || !Object.keys(p.positions).length) return
  // Reflow can put a desktop offset outside a narrower canvas. Only constrain the rendered position.
  function fit() {
    const frame = site!.getBoundingClientRect()
    if (!frame.width) return
    for (const [key, node] of parts) {
      const saved = p.positions?.[key]
      if (!saved || node.hasAttribute('data-dragging')) continue
      translate(node, saved)
      const box = node.getBoundingClientRect()
      const scale = 100 / frame.width
      const dx = Math.max(frame.left - box.left, Math.min(0, frame.right - box.right))
      const dy = Math.max(frame.top - box.top, Math.min(0, frame.bottom - box.bottom))
      if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1)
        translate(node, { x: saved.x + dx * scale, y: saved.y + dy * scale })
    }
  }
  fit()
  const observer = new ResizeObserver(fit)
  observer.observe(site)
  observer.observe(section)
  return () => observer.disconnect()
}

export function dragPart(
  e: ReactPointerEvent<HTMLDivElement>,
  p: Props | undefined,
  commit: (patch: Partial<Props>) => void,
) {
  const el = (e.target as Element).closest<HTMLElement>('[data-chosen="true"]')
  const key = el?.dataset.edit
  if (
    !p ||
    !el ||
    !key ||
    !movable(key) ||
    e.button !== 0 ||
    !e.isPrimary ||
    el.closest<HTMLElement>('[data-block]')?.dataset.block !== p.id
  )
    return
  e.preventDefault()
  e.stopPropagation()
  const site = e.currentTarget,
    id = e.pointerId
  const start = { x: e.clientX, y: e.clientY }
  const scroll = site.closest('.ed-scroll')
  const box = el.getBoundingClientRect(),
    bounds = site.getBoundingClientRect()
  const stored = p.positions?.[key]
  const [left, top] = el.style.translate.split(' ').map(parseFloat)
  const initial = stored && Number.isFinite(left) ? { x: left, y: top || 0 } : stored
  const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max))
  const round = (n: number) => Math.round(n * 100) / 100
  let point: Offset | undefined
  function move(event: PointerEvent) {
    if (event.pointerId !== id) return
    const current = site.getBoundingClientRect()
    const dx = event.clientX - start.x + bounds.left - current.left,
      dy = event.clientY - start.y + bounds.top - current.top
    if (!point && Math.hypot(dx, dy) < 3) return
    const scale = 100 / bounds.width
    point = {
      x: round((initial?.x || 0) + clamp(dx, bounds.left - box.left, bounds.right - box.right) * scale),
      y: round((initial?.y || 0) + clamp(dy, bounds.top - box.top, bounds.bottom - box.bottom) * scale),
    }
    translate(el!, point)
    if (scroll) {
      const frame = scroll.getBoundingClientRect()
      if (event.clientY > frame.bottom - 18) scroll.scrollTop += 10
      if (event.clientY < frame.top + 18) scroll.scrollTop -= 10
    }
  }
  function finish(event: PointerEvent | KeyboardEvent) {
    if ('pointerId' in event ? event.pointerId !== id : event.key !== 'Escape') return
    window.removeEventListener('pointermove', move, true)
    window.removeEventListener('pointerup', finish, true)
    window.removeEventListener('pointercancel', finish, true)
    window.removeEventListener('keydown', finish, true)
    el!.removeEventListener('lostpointercapture', finish)
    el!.removeAttribute('data-dragging')
    if (el!.hasPointerCapture(id)) el!.releasePointerCapture(id)
    if (point && event.type === 'pointerup') commit(positions(p!, key!, point))
    else translate(el!, initial)
  }
  el.setPointerCapture(id)
  el.setAttribute('data-dragging', '')
  el.addEventListener('lostpointercapture', finish)
  window.addEventListener('pointermove', move, true)
  window.addEventListener('pointerup', finish, true)
  window.addEventListener('pointercancel', finish, true)
  window.addEventListener('keydown', finish, true)
}
