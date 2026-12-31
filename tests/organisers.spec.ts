import { expect, test } from '@playwright/test'

test('a short client round stays editable, with the complete list and original request available', async ({
  page,
}) => {
  await page.goto('/demo')
  const modal = page.getByRole('dialog')
  const request = 'Build a modern website quickly'
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText())
  await page.getByText('Paste New').click()
  await modal.locator('textarea').fill(request)
  await modal.getByText('Analyse request').click()
  await page.getByText('Full workspace').click()
  const panel = page.locator('.questions')
  await expect(panel.locator('.question')).toHaveCount(7)
  await panel.getByRole('button', { name: 'Copy questions' }).click()
  const shortlist = await clipboard()
  expect(shortlist.split('\n')).toHaveLength(7)
  expect(shortlist).toContain('“modern”')
  expect(shortlist).toContain('“quickly”')
  expect(shortlist).not.toContain('budget')
  await panel.getByText('View all', { exact: false }).click()
  await expect(modal.getByText('Additional questions', { exact: false })).toBeVisible()
  await modal.getByRole('button', { name: /Copy all/ }).click()
  expect(await clipboard()).toContain('budget')
  await modal.getByLabel('Edit Required pages').click()
  await modal.getByLabel('Client question').fill('Which pages and how many do we need?')
  await modal.getByText('Save changes').click()
  await panel.getByRole('button', { name: 'Copy questions' }).click()
  expect(await clipboard()).toContain('Which pages and how many')
  await panel.locator('.question').first().click()
  let reviewed = 0
  while (await modal.getByText('Skip', { exact: true }).isVisible()) {
    expect(++reviewed).toBeLessThan(40)
    const title = await modal.locator('h3').first().innerText()
    if (title.includes('launch date')) {
      await modal.getByLabel('Your answer').fill('1 May 2027')
      await modal.getByText('Continue', { exact: true }).click()
    } else if (title.includes('Which pages and how many')) {
      await modal.getByLabel('Your answer').fill('Home, Services, Contact')
      await modal.getByText('Continue', { exact: true }).click()
    } else {
      await modal.getByText('Skip', { exact: true }).click()
    }
  }
  expect(reviewed).toBeGreaterThan(7)
  const draft = modal.locator('pre').last()
  await expect(draft).toContainText(request)
  await expect(draft).toContainText('Timeline — 1 May 2027')
  await expect(draft).toContainText('Home, Services, Contact')
  await expect(draft).toContainText('What budget')
  await modal.getByText('Copy brief').click()
  expect(await clipboard()).toContain('1 May 2027')
  await page.keyboard.press('Escape')
  await page.getByText('Copy checklist').click()
  expect(await clipboard()).toContain('Home, Services, Contact')
  await page.setViewportSize({ width: 375, height: 810 })
  await panel.getByText('View all', { exact: false }).click()
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
})
