// Quantise a small sample. Keep the actual average in each bucket for the swatch.
export function paletteFrom(pixels: Uint8ClampedArray) {
  const buckets = new Map<number, number[]>()
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]]
    const id = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)
    const bucket = buckets.get(id) || [0, 0, 0, 0]
    bucket[0] += r
    bucket[1] += g
    bucket[2] += b
    bucket[3]++
    buckets.set(id, bucket)
  }
  const selected: number[][] = []
  for (const a of [...buckets.values()].sort((a, b) => b[3] - a[3])) {
    const rgb = a.slice(0, 3).map((n) => Math.round(n / a[3]))
    if (selected.every((c) => Math.hypot(...c.map((v, i) => v - rgb[i])) > 56)) selected.push(rgb)
    if (selected.length === 6) break
  }
  return selected.map((rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join(''))
}
export function captureReference(image: HTMLImageElement, region?: number[]) {
  const w = image.naturalWidth,
    h = image.naturalHeight
  const [x, y, rw, rh] = region && region[2] > 0 && region[3] > 0 ? region : [0, 0, 100, 100]
  const sw = (w * rw) / 100,
    sh = (h * rh) / 100
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const paint = (limit: number) => {
    const scale = Math.min(1, limit / Math.max(sw, sh))
    canvas.width = Math.max(1, Math.round(sw * scale))
    canvas.height = Math.max(1, Math.round(sh * scale))
    ctx.drawImage(image, (x * w) / 100, (y * h) / 100, sw, sh, 0, 0, canvas.width, canvas.height)
  }
  paint(112)
  const colors = paletteFrom(ctx.getImageData(0, 0, canvas.width, canvas.height).data)
  paint(736)
  let png = canvas.toDataURL().split(',')[1]
  if (png.length > 1750000) {
    paint(544)
    png = canvas.toDataURL().split(',')[1]
  }
  return { colors, png }
}
