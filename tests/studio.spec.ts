import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
const clickSection = async (page: Page, s: string) => {
  const el = page.locator('.ed-middle .site-' + s).first()
  await el.scrollIntoViewIfNeeded()
  const r = (await el.boundingBox())!
  await page.mouse.click(r.x + r.width * 0.35, r.y + r.height * 0.5)
  await expect(page.locator('.selected-name')).toContainText(s)
}
test('from MFN discovery to an approved poster, private media and deferred voting on mobile', async ({
  page,
  browser,
}) => {
  await page.goto('/signup')
  await page.getByLabel('Full name').fill('Local Tester')
  await page.getByLabel('Email').fill('studio@example.test')
  await page.getByLabel('Password').fill('Development-only-68')
  await page.getByRole('button', { name: 'Create Account' }).click()
  await page.getByLabel('Assistance mode').selectOption('Manual')
  await page.getByLabel('Project request').fill('I want a WWE website for MFN Night.')
  let calls = 0
  page.on('request', (r) => {
    if (r.url().includes('/api/assist')) calls++
  })
  await page.getByText('Start Discovery').click()
  await page.getByText('Full workspace').click()
  await page.locator('.question').first().click()
  const modal = page.getByRole('dialog')
  await modal.getByText('Skip', { exact: true }).click()
  await modal.getByText('Explore matches').click()
  await modal.getByText('Continue').click()
  await modal.getByText('No ticketing').click()
  await modal.getByText('Continue').click()
  await modal.getByText('Skip All').click()
  await page.locator('a[href$="#design"]').first().click()
  await expect(page.locator('.site-Hero')).toContainText('MFN NIGHT')
  await page.locator('.choices button').filter({ hasText: 'Modern Clean' }).click()
  await expect(page.locator('.site-Hero')).toHaveAttribute('data-layout', 'Split screen')
  await page.getByLabel('Style', { exact: true }).selectOption('Image left')
  await expect(page.locator('.site-Hero')).toHaveAttribute('data-layout', 'Image left')
  const post = page.waitForResponse(
    (r) => r.url().includes('/api/media/') && r.request().method() === 'PUT',
  )
  await page.getByLabel('Upload files').setInputFiles({
    name: 'poster.png',
    mimeType: 'image/png',
    buffer: readFileSync('public/arena.png'),
  })
  const result = await post
  expect(result.ok()).toBeTruthy()
  await page.locator('.asset-tray button').filter({ hasText: 'poster.png' }).click()
  await modal.locator('textarea').fill('Use the arena lighting')
  await modal.getByText('Place on selection').click()
  await expect(page.locator('.site-Hero img')).toHaveAttribute('src', /api\/media/)
  const copy = await page.request.get(result.url())
  expect(await copy.body()).toEqual(readFileSync('public/arena.png'))
  const second = await browser.newContext()
  expect((await second.request.get(result.url())).status()).toBe(401)
  await second.close()
  await page.getByTitle('Layers and order').click()
  await modal.getByText(/Roster ·/).click()
  await page.getByTitle('Up', { exact: true }).click()
  const sections = page.locator('.ed-middle .site-section')
  await expect(sections.nth(3)).toHaveAttribute('data-kind', 'Roster')
  await page.getByTitle('Add component').click()
  await modal.getByPlaceholder('Search components').fill('fan predictions')
  await modal.locator('.apply-entry').first().click()
  await expect(page.locator('.site-Predictions')).toHaveCount(1)
  await page.getByText('Approve design', { exact: true }).click()
  await expect(modal.getByText('Confirm your design')).toBeVisible()
  await page.getByRole('button', { name: 'Review later' }).click()
  await expect(page).toHaveURL(/#technical$/)
  await page.getByText('All technical topics').click()
  await page
    .locator('.tech-layout>aside:first-child button')
    .filter({ hasText: 'Voting limits' })
    .click()
  await page.getByText('Defer', { exact: true }).click()
  await expect(page.locator('.ed-save button')).toHaveText('Saved')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.locator('.tech-layout>aside:first-child')).toContainText('Deferred')
  await page.getByRole('link', { name: 'Visual Requirement Studio' }).click()
  await expect(page.locator('.site-Hero img')).toHaveAttribute('src', /api\/media/)
  await expect(sections.nth(3)).toHaveAttribute('data-kind', 'Roster')
  await page.getByText('Get brief', { exact: true }).click()
  await page.getByText('Get brief now').click()
  const text = modal.locator('pre').last()
  for (const phrase of [
    'Client approved',
    'Modern Clean',
    'Use the arena lighting',
    'poster.png',
    'No ticketing',
    'Voting limits [Deferred',
    'Image left',
  ])
    await expect(text).toContainText(phrase)
  await expect(text).not.toContainText('Ticket options')
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
  expect(calls).toBe(0)
})
test('Puck selection, native drag, undo, redo, form builder and storefront scenarios', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1448, height: 1086 })
  await page.goto('/demo#design')
  await expect(page.locator('.site-Banner')).toBeVisible()
  await clickSection(page, 'Hero')
  const hero = (await page.locator('.site-Hero').boundingBox())!
  await page.mouse.move(hero.x + 125, hero.y + 30)
  await page.mouse.down()
  await page.mouse.move(hero.x + 125, hero.y + hero.height + 130, { steps: 25 })
  await page.waitForTimeout(350)
  await page.mouse.up()
  const second = page.locator('.ed-middle .site-section').nth(1)
  await expect(second).toHaveAttribute('data-kind', 'Benefits')
  await page.getByTitle('Undo', { exact: true }).click()
  await expect(second).toHaveAttribute('data-kind', 'Hero')
  await page.getByTitle('Redo', { exact: true }).click()
  await expect(second).toHaveAttribute('data-kind', 'Benefits')
  await expect(page.locator('.selected-name')).toContainText('Hero')
  await page.getByTitle('Add component').click()
  const modal = page.getByRole('dialog')
  await modal.getByLabel('Filter type').selectOption('Form')
  await expect(modal.getByText('40 results')).toBeVisible()
  await modal.locator('.ed-inspect').first().click()
  await modal.getByText('Apply selection').click()
  await expect(page.locator('.selected-name')).toContainText('Form')
  page.once('dialog', async (d) => d.accept())
  await page.getByLabel('Form type', { exact: true }).selectOption('Multi-step')
  await expect(page.locator('.edit-field')).toHaveCount(4)
  await page.getByTitle('Preview mode').click()
  const form = page.locator('.site-Form form')
  await form.locator('input[type="text"]').fill('Tester')
  await form.locator('input[type="email"]').fill('tester@example.test')
  await form.getByText('Next', { exact: true }).click()
  await form.getByText('Continue', { exact: true }).click()
  await expect(form).toContainText('Preview complete')
  await page.getByRole('link', { name: 'Technical' }).click()
  await page.getByRole('button', { name: 'Review later' }).click()
  await page
    .locator('.tech-layout>aside:first-child button')
    .filter({ hasText: 'Payment succeeded' })
    .click()
  await expect(page.locator('.tech-layout h3')).toContainText('payment cleared')
  await page
    .locator('.tech-layout>aside:first-child button')
    .filter({ hasText: 'Last item race' })
    .click()
  await expect(page.locator('.tech-layout h3')).toContainText('final item')
})
test('template previews, BR changes, additional pages and restoring approvals', async ({ page }) => {
  await page.goto('/demo#design')
  await page.getByText('Templates', { exact: true }).click()
  const modal = page.getByRole('dialog')
  await modal.getByLabel('Filter type').selectOption('Sports')
  await modal.getByPlaceholder('Search templates').fill('Wrestling')
  await modal.locator('.ed-inspect').click()
  await expect(modal.locator('.site-Matches')).toBeVisible()
  page.once('dialog', async (d) => d.accept())
  await modal.getByText('Apply selection').click()
  await expect(page.locator('.site-Matches')).toBeVisible()
  await page.getByText('Approve design', { exact: true }).click()
  await modal.getByText('Review later').click()
  await page.getByRole('link', { name: 'Visual Requirement Studio' }).click()
  await page.getByText('Ask BR', { exact: true }).click()
  await modal.locator('input').fill('make buttons rounded')
  await modal.getByText('Preview change').click()
  await modal.getByText('Accept change').click()
  await expect(page.locator('.site-Hero .site-button').first()).toHaveAttribute('data-style', 'Pill')
  await page.getByTitle('Manage pages').click()
  await modal.getByPlaceholder('New page name').fill('Sponsors')
  await modal.getByText('Add page').click()
  await expect(page.locator('.site-Hero')).toContainText('Sponsors')
  await page.locator('.approve-inline').click()
  await modal.getByText('Restore approved design').click()
  await expect(page.locator('.site-Matches')).toBeVisible()
  await expect(page.getByLabel('Select page')).not.toContainText('Sponsors')
})

test('annotate a static image, manage excluded files and keep responsive design notes', async ({
  page,
}) => {
  await page.goto('/demo#design')
  const file = page.getByLabel('Upload files')
  await file.setInputFiles({
    name: 'mark.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="150" height="150"><circle cx="12" cy="12" r="10" fill="purple"/></svg>',
    ),
  })
  await page.locator('.asset-tray').getByText('mark.svg').click()
  const dialog = page.getByRole('dialog')
  const canvas = dialog.locator('canvas').first()
  await canvas.waitFor()
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + 35, box.y + 25)
  await page.mouse.down()
  await page.mouse.move(box.x + 120, box.y + 120, { steps: 8 })
  await page.mouse.up()
  await dialog.getByText('What do you like', { exact: false }).click()
  await dialog.getByRole('button', { name: 'Typography' }).click()
  await dialog.getByText('Save reference').click()
  await page.getByText('Generate Brief').click()
  await expect(dialog.locator('pre').last()).toContainText(/mark.svg · Typography · selected area/)
  await page.keyboard.press('Escape')
  await page.locator('.asset-tray').getByText('mark.svg').click()
  await dialog.getByLabel('Include file in brief').uncheck()
  await dialog.getByText('Place on selection').click()
  await page.getByTitle('Mobile', { exact: true }).click()
  await expect(page.locator('.site-Banner img')).toHaveCount(1)
  await page.getByText('Generate Brief').click()
  await expect(dialog.locator('pre').last()).not.toContainText('mark.svg')
})
