import { chromium } from '@playwright/test'
/* global console, document, requestAnimationFrame, performance */
import process from 'node:process'
const browser = await chromium.launch({ channel: process.env.BR_BROWSER || 'chrome' })
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.log(e.message.slice(0, 180)))
  await page.goto('http://127.0.0.1:5173/demo#design')
  await page.waitForSelector('.site-Hero')
  const result = await page.evaluate(async () => {
    const modules = performance.getEntriesByType('resource').map((a) => a.name)
    const dep = (n) => import(modules.find((r) => r.includes('/deps/' + n + '.js')))
    const react = (await dep('react')).default,
      { createRoot } = (await dep('react-dom_client')).default
    const { Canvas } = await import('/src/editor/canvas.tsx')
    const { templates, compose } = await import('/src/editor/templates.ts')
    const font = await import('/src/editor/library.ts')
    const { applyTheme } = await import('/src/editor/themes.ts')
    const examples = [...templates, ...font.themes.map((theme) => ({ theme }))]
    const style = document.createElement('style')
    style.textContent = font.fontCSS
    document.head.append(style)
    const el = document.createElement('div')
    el.style.cssText =
      'position:fixed;top:0;left:0;z-index:99999;background:white;overflow:auto;height:100vh'
    document.body.append(el)
    const root = createRoot(el)
    const errors = [],
      measurements = []
    const show = async (nodes) => {
      root.render(nodes)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      await document.fonts.ready
    }
    for (const width of [360, 680]) {
      el.style.width = width + 'px'
      for (let i = 0; i < examples.length; i += 10) {
        const designs = examples
          .slice(i, i + 10)
          .map((t) => (t.theme ? applyTheme(compose(templates[0]), t.theme) : compose(t)))
        await show(
          designs.flatMap((d) =>
            d.pages.map((p) =>
              react.createElement(Canvas, {
                key: p.id,
                d,
                page: p,
                thumbnail: true,
                preview: true,
                selected: 0,
              }),
            ),
          ),
        )
        const names = designs.flatMap((d) =>
          d.pages.map((p) => d.template + ' - ' + d.theme.theme + ' - ' + p.name),
        )
        const sites = [...el.querySelectorAll('.site')]
        if (sites.length !== names.length) throw Error('render incomplete')
        sites.forEach((site, index) => {
          measurements.push(site.clientWidth)
          if (site.scrollWidth > site.clientWidth + 1)
            errors.push([
              width,
              names[index],
              site.scrollWidth,
              [...site.querySelectorAll('.site-section')]
                .filter((b) => b.scrollWidth > b.clientWidth + 1)
                .map((b) => b.dataset.kind),
            ])
        })
      }
    }
    return { measurements: measurements.length, errors }
  })
  console.log(result.measurements + ' page widths checked, ' + result.errors.length + ' overflows')
  if (result.errors.length) throw Error(JSON.stringify(result.errors.slice(0, 20)))
} finally {
  await browser.close()
}
