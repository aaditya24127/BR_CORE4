// Live Chrome smoke test with synthetic data. Start the local Vite server first.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import process from 'node:process'
import { setTimeout as sleep } from 'node:timers/promises'
import { mkdir } from 'node:fs/promises'
import { log } from 'node:console'
const browser = await chromium.launch({ channel: process.env.BR_BROWSER || 'chrome' })
try {
  await mkdir('.local', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => log(e.message.slice(0, 180)))
  const run = async (locator) => {
    const started = Date.now()
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/assist'), { timeout: 70000 }),
      locator.click(),
    ])
    const data = await response.json()
    const input = response.request().postDataJSON()
    log(input.task, Math.round((Date.now() - started) / 1000) + 's', data)
    assert.ok(response.ok())
    assert.match(data.provider, /local/)
    assert.ok(data.options.length)
    return { input, data }
  }
  await page.goto('http://127.0.0.1:5173/demo')
  await page.getByText('Paste New').click()
  const dialog = page.getByRole('dialog')
  await dialog
    .locator('textarea')
    .fill(
      'A website for Riverbend Cycles, a bike workshop in Pune. Commuters need to book puncture repairs. Guest access only. No online payments.',
    )
  await dialog.getByText('Analyse request').click()
  await page.locator('.question').first().click()
  await run(dialog.getByText('Let BR Select'))
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click()
  await dialog.getByText('Other', { exact: true }).click()
  await dialog
    .getByPlaceholder('Type your own answer…')
    .fill('Prioritise university students and fast puncture repairs')
  await dialog.getByText('Continue', { exact: true }).click()
  await dialog.getByText('Skip All').click()
  await page.getByRole('link', { name: 'Design', exact: true }).first().click()
  const hero = page.locator('.ed-middle .site-Hero').first()
  await hero.locator('h3').click()
  await page.getByLabel('Writing direction').fill('Mention Pune. Make this specific to cyclists.')
  const { input, data } = await run(page.getByRole('button', { name: 'Suggest title with BR' }))
  assert.match(input.context.confirmed, /university students/)
  assert.match(data.options.join(' '), /pune|cycl|riverbend|bike|puncture/i)
  await page.locator('.copy-ideas button').first().waitFor()
  await page.screenshot({ path: '.local/br-live.png' })
  await page.locator('.copy-ideas button').first().click()
  assert.equal(await hero.locator('h3').textContent(), data.options[0])
  await page.getByText('All themes', { exact: false }).click()
  await run(dialog.getByText('Let BR Select', { exact: false }))
  await dialog.getByText('Apply selection', { exact: false }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Technical', exact: true }).click()
  const tech = page.locator('.tech-question')
  await run(tech.getByText('Let BR Select', { exact: false }))
  await tech
    .getByText(/review before approval/i)
    .first()
    .waitFor()
  await tech.getByRole('button', { name: 'Approve', exact: true }).click()
  await run(tech.getByText('Suggest an alternative'))
  await tech.getByText('Use suggestion').click()
  const result = await run(page.getByRole('button', { name: 'Propose full plan' }))
  assert.equal(result.input.topics.length, result.data.options.length)
  assert.ok(
    result.input.topics.every((t) => !['Authentication', 'Roles and permissions'].includes(t.title)),
  )
  await page.getByText(/suggestions ready for review/).waitFor()
  await page.screenshot({ path: '.local/br-plan.png' })
  await page.close()
  log('Live BR smoke test passed')
} finally {
  await Promise.race([browser.close(), sleep(6000)])
}
process.exit(0)
