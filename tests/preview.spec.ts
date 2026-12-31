import { test, expect } from '@playwright/test'
import { discover } from '../src/discovery'
import { compose, templates } from '../src/editor/templates'

test('approve, answer the design questions and proceed automatically', async ({ page }) => {
  await page.goto('/demo#design')
  await page.getByText('Approve design', { exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Confirm your design')).toBeVisible()
  const fields = dialog.locator('fieldset')
  expect(await fields.count()).toBeGreaterThan(2)
  for (const field of await fields.all()) await field.getByRole('button').first().click()
  await dialog.getByRole('button', { name: 'Confirm & continue to Technical' }).click()
  await expect(page).toHaveURL(/#technical$/)
  await expect(page.locator('.tech-layout')).toBeVisible()
  await page.getByText('Generate Brief', { exact: true }).click()
  await expect(dialog.locator('pre').last()).toContainText('Design confirmation — Confirmed')
})
test('skips flow directly into review without adding design assets', async ({ page }) => {
  await page.goto('/demo#design')
  await page.locator('.stage-skip').click()
  await expect(page).toHaveURL(/#technical$/)
  await expect(page.locator('.tech-layout')).toBeVisible()
  await page.locator('.stage-skip').click()
  await expect(page).toHaveURL(/#review$/)
  await expect(page.getByText(/Design — Skipped by client/).first()).toBeVisible()
  await expect(page.getByText(/Technical questions — Skipped by client/).first()).toBeVisible()
})
test('an older tab can save independent edits and rescue competing designs', async ({ page }) => {
  const auth = await page.request.post('/api/signup', {
    data: { email: crypto.randomUUID() + '@example.test', name: 'Owner', password: 'Studio-test-4835' },
  })
  expect(auth.ok()).toBeTruthy()
  const p = discover('A one page bakery website with a menu.')
  p.design = compose(
    templates.find((t) => t.name === 'Bakery')!,
    p,
  )
  const first = await (await page.request.put('/api/projects', { data: p })).json()
  await page.goto('/projects/' + p.id + '#design')
  const title = page.locator('.ed-middle .site-Hero h3').first()
  await title.click()
  expect(
    (await page.request.put('/api/projects', { data: { ...first, name: 'Other tab' } })).ok(),
  ).toBeTruthy()
  const field = page.getByLabel('Title content')
  await field.fill('Local first edit')
  await expect(page.locator('.ed-sub')).toContainText('Other tab')
  await expect(page.locator('.ed-save button')).toHaveText('Saved')
  const [updated] = await (await page.request.get('/api/projects')).json()
  const hero = updated.design.pages[0].content.find((c: { type: string }) => c.type === 'Hero')
  expect(hero.props.title).toBe('Local first edit')
  hero.props.title = 'Remote title'
  expect((await page.request.put('/api/projects', { data: updated })).ok()).toBeTruthy()
  await field.fill('Local second edit')
  await page.getByRole('button', { name: 'Keep both versions' }).click()
  await expect(page).not.toHaveURL(new RegExp(p.id))
  await expect(title).toHaveText('Local second edit')
  const all = await (await page.request.get('/api/projects')).json()
  expect(all).toHaveLength(2)
  expect(JSON.stringify(all.find((r: { id: string }) => r.id === p.id))).toContain('Remote title')
})
test('the homepage demo respects reduced motion and pause', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const hero = page.locator('.art')
  await expect(hero).toHaveAttribute('data-paused', 'true')
  await page.getByLabel('Play homepage demo').click()
  await expect(hero).toHaveAttribute('data-paused', 'false')
  await page.getByLabel('Pause homepage demo').click()
  await expect(hero).toHaveAttribute('data-paused', 'true')
})
