import { chromium } from '@playwright/test'
import process from 'node:process'
/* global console, window */
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({ channel: process.env.BR_BROWSER || 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 900, height: 643 },
    deviceScaleFactor: 0.65,
    reducedMotion: 'reduce',
  })
  await page.goto(process.env.BR_URL || 'http://127.0.0.1:5173/')
  await page.waitForSelector('.landing')
  await mkdir('public/themes', { recursive: true })
  const total = await page.evaluate(async () => {
    const mod = await import('/scripts/theme-site.tsx')
    window.makeExample = mod.renderTheme
    return mod.total
  })
  for (let i = 0; i < total; i++) {
    await page.evaluate((index) => window.makeExample(index), i)
    await page.waitForTimeout(135)
    await page.screenshot({
      path: 'public/themes/' + i + '.jpg',
      type: 'jpeg',
      quality: 91,
      animations: 'disabled',
    })
  }
  console.log(total + ' theme screenshots captured')
} finally {
  await browser.close()
}
