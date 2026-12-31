import { test, expect, type Page } from '@playwright/test'
import { discover } from '../src/discovery'
import { compile } from '../src/handover/document'
import { section } from '../src/handover/contract'
import { projectSchema } from '../src/model'
const request = 'I need a simple website for my salon where people can book a haircut.'
const click = (page: Page, text: string) => page.getByText(text, { exact: true }).first().click()
async function start(page: Page) {
  await page.goto('/login')
  await click(page, 'Log in to demo account')
  await page.getByLabel('Assistance mode').selectOption('Manual')
  await page.getByLabel('Project request').fill(request)
  await click(page, 'Start Discovery')
}
test('mobile discovery keeps the scroll position and reaches design only after every question', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 590 })
  await start(page)
  await click(page, 'Move to questions')
  const card = page.locator('.br-current')
  await click(page, 'No sign-up')
  await card.getByText('Continue', { exact: true }).scrollIntoViewIfNeeded()
  const y = await page.evaluate(() => window.scrollY)
  expect(y).toBeGreaterThan(0)
  await click(page, 'Continue')
  await expect(card).toContainText('Call to book')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await click(page, 'Call to book')
  await click(page, 'Continue')
  await expect(card).toContainText('When should people call')
  let seen = 2
  while (await card.isVisible()) {
    expect(++seen).toBeLessThan(40)
    await click(page, 'Skip')
  }
  expect(seen).toBeGreaterThan(7)
  await expect(page.getByRole('button', { name: /Skip design/ })).toBeVisible()
  await expect(page.getByText(/Answer more questions \(/)).toHaveCount(0)
})
test('review, 3D question deck, early draft, full skip with visual preferences and reload', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await start(page)
  await expect(page.getByRole('heading', { name: 'Processing your request' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your request', exact: true })).toBeVisible({
    timeout: 10000,
  })
  await expect(page.locator('blockquote')).toHaveText(request)
  await expect(page.locator('.br-groups')).toContainText('Confirmed')
  await click(page, 'Get brief')
  await click(page, 'Get brief now')
  await expect(page.locator('pre').first()).toContainText(request)
  await page.keyboard.press('Escape')
  await click(page, 'Move to questions')
  await expect(page.locator('.br-wing')).toHaveCount(2)
  await click(page, 'No sign-up')
  await click(page, 'Get brief')
  await click(page, 'Answer more questions')
  await expect(page.getByRole('checkbox', { name: 'No sign-up' })).toBeChecked()
  await click(page, 'Continue')
  await click(page, 'Request a time for staff approval')
  await expect(page.locator('.br-right strong')).toHaveText('Working hours')
  await click(page, 'Continue')
  await expect(page.locator('.br-current h3')).toContainText('days and times')
  await page.getByRole('button', { name: 'Previous card' }).click()
  await expect(page.getByRole('radio', { name: 'Request a time for staff approval' })).toBeChecked()
  await click(page, 'Call to book')
  await expect(page.locator('.br-right strong')).toHaveText('Booking calls')
  await click(page, 'Continue')
  await expect(page.locator('.br-current h3')).toContainText('When should people call')
  await click(page, 'Skip All')
  await page.getByRole('button', { name: /Skip design/ }).click()
  await expect(page.locator('.br-current')).toContainText('Authentication')
  await click(page, 'Guest access')
  await click(page, 'Approve & continue')
  await expect(page.locator('.br-current')).toContainText('Roles and permissions')
  await click(page, 'Skip Technical')
  await click(page, 'Interactive 3D')
  await click(page, 'Continue')
  await click(page, 'Sliding elements')
  await click(page, 'Continue')
  await click(page, 'Compact grid')
  await click(page, 'View my brief')
  const brief = page.locator('pre').first()
  for (const rule of [
    'Design — Skipped by client',
    'Technical questions — Skipped by client',
    'Interactive 3D',
    'Sliding elements',
    'Compact grid',
    'Call to book',
  ])
    await expect(brief).toContainText(rule)
  await expect(brief).not.toContainText('Which days and times should be available')
  const download = page.waitForEvent('download')
  await click(page, 'Download draft PDF')
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/i)
  await expect
    .poll(
      async () => (await (await page.request.get('/api/projects')).json())[0].uiPreferences?.priority,
    )
    .toBe('Compact grid')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Interactive 3D' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const project = projectSchema.parse((await (await page.request.get('/api/projects')).json())[0])
  expect(section(compile(project, 'Tester', 1), 'Design style')).toContain('Interactive 3D')
  expect(errors).toEqual([])
})
test('a visitor can finish a design and answer technical cards to reach the brief', async ({ page }) => {
  const p = discover(request, 'Manual')
  await page.request.post('/api/demo-login', { data: {} })
  await page.request.put('/api/projects', { data: p })
  await page.goto('/projects/' + p.id)
  await click(page, 'Get brief')
  await click(page, 'Design your website')
  await click(page, 'Approve design')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Confirm your design')
  await dialog.getByText('Interactive 3D', { exact: true }).click()
  await dialog.getByRole('button', { name: 'Get brief', exact: true }).click()
  await click(page, 'Get brief now')
  await expect(page.locator('pre').first()).toContainText('Interactive 3D (pending review)')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Approved', exact: true }).click()
  await expect(dialog.getByText('Interactive 3D', { exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  for (const set of await dialog.locator('fieldset').all()) await set.getByRole('button').first().click()
  await click(page, 'Confirm & continue to Technical')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.tech-picks')).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
  await click(page, 'Get brief')
  await click(page, 'Get brief now')
  await expect(page.locator('pre').first()).toContainText('Design confirmation — Confirmed')
  await page.keyboard.press('Escape')
  for (let i = 0; i < 22 && page.url().endsWith('#technical'); i++) {
    await page.locator('.tech-picks label').first().click()
    await click(page, 'Approve & continue')
  }
  await expect(page).toHaveURL(/#finish$/)
  await click(page, 'View my brief')
  await expect(page.locator('pre').first()).toContainText('Technical questions — Reviewed')
})
