// Only simple, static vector artwork. The studio never inserts uploaded markup into the page.
const elements = new Set(
  'svg defs title desc g path rect circle ellipse line polyline polygon linearGradient radialGradient stop clipPath mask text tspan'.split(
    ' ',
  ),
)
export function staticVector(source: string) {
  const text = source
    .replace(/^\uFEFF/, '')
    .trim()
    .replace(/^<\?xml\s+[^?<>]*\?>\s*/, '')
  if (!/^<svg[\s>]/.test(text) || !text.endsWith('</svg>') || text.length > 1048576) return false
  if (/[&\\]|<!|<\?|\bon[a-z]+\s*=|href|style\s*=|\burl\s*\((?!#[a-z0-9_-]+\))/i.test(text)) return false
  for (const match of text.matchAll(/<\/?([^\s/>]+)/g)) if (!elements.has(match[1])) return false
  return true
}
