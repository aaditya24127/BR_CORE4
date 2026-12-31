import { test, expect } from '@playwright/test'

test('BR copy uses the latest direction, stays a preview and cannot overwrite later edits', async ({
  page,
}) => {
  await page.goto('/demo#design')
  let calls = 0
  const requests: Record<string, unknown>[] = []
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/assist', async (route) => {
    requests.push(route.request().postDataJSON())
    calls++
    if (calls === 2) await gate
    await route.fulfill({
      json: {
        provider: 'Qwen · local',
        options: ['Find your next favourite', 'Explore the collection', 'Fresh arrivals'],
      },
    })
  })
  const title = page.locator('.ed-middle .site-Hero h3').first()
  const previous = await title.textContent()
  await title.click()
  await page.getByLabel('Writing direction').fill('Make it lively')
  await page.getByRole('button', { name: 'Suggest title with BR' }).click()
  const choices = page.locator('.copy-ideas')
  await expect(choices).toContainText('Qwen · local')
  expect(requests[0]).toMatchObject({
    task: 'copy',
    field: 'Title',
    section: 'Hero',
    direction: 'Make it lively',
    current: previous,
  })
  expect(JSON.stringify(requests[0])).not.toContain('assets')
  expect(await title.textContent()).toBe(previous)
  await choices.getByText('Fresh arrivals').click()
  await expect(title).toHaveText('Fresh arrivals')
  await page.getByRole('button', { name: 'Suggest title with BR' }).click()
  await expect.poll(() => calls).toBe(2)
  await page.getByLabel('Title content').fill('My final title')
  release()
  await expect(choices).toHaveCount(0)
  await expect(title).toHaveText('My final title')
  await page.getByText('All themes', { exact: false }).click()
  const dialog = page.getByRole('dialog')
  await page.unroute('**/api/assist')
  await page.route('**/api/assist', (route) =>
    route.fulfill({ json: { provider: 'Qwen · local', options: ['B'] } }),
  )
  await dialog.getByText('Let BR Select', { exact: false }).click()
  await expect(dialog.getByText('Preview this suggestion', { exact: false })).toBeVisible()
  await expect(dialog.locator('.site')).toHaveAttribute('data-theme', 'Minimal')
  await page.keyboard.press('Escape')
  await expect(page.locator('.ed-middle .site')).not.toHaveAttribute('data-theme', 'Minimal')
})

test('BR technical suggestions respect approved and manually edited decisions', async ({ page }) => {
  await page.goto('/demo#technical')
  const question = page.locator('.tech-question')
  const topics = page.locator('.tech-layout>aside').first()
  let planned: string[] = []
  await page.route('**/api/assist', (route) => {
    const input = route.request().postDataJSON()
    if (input.task === 'plan') planned = input.topics.map((v: { title: string }) => v.title)
    return route.fulfill({
      json: {
        provider: 'Qwen · local',
        options: input.task === 'plan' ? planned.map(() => 'A') : ['B'],
      },
    })
  })
  await question.getByText('Let BR Select', { exact: false }).click()
  await expect(question.locator('textarea').first()).toHaveValue('Email and password')
  await expect(topics.getByText('Authentication', { exact: false }).first()).toContainText('Suggested')
  await question.getByRole('button', { name: 'Approve', exact: true }).click()
  await question.locator('textarea').first().fill('Editors can review product listings')
  await page.getByRole('button', { name: 'Propose full plan' }).click()
  await expect(page.getByText(/suggestions ready for review/)).toBeVisible()
  expect(planned.length).toBeGreaterThan(2)
  expect(planned).not.toContain('Authentication')
  expect(planned).not.toContain('Roles and permissions')
  await expect(question.locator('textarea').first()).toHaveValue('Editors can review product listings')
  await topics.getByText('Authentication', { exact: false }).first().click()
  await expect(question.locator('textarea').first()).toHaveValue('Email and password')
  await expect(topics.getByText('Authentication', { exact: false }).first()).toContainText('Approved')
  await page.getByText('Generate Brief', { exact: true }).click()
  await expect(page.getByRole('dialog').locator('pre').last()).toContainText(
    'Email and password · BR suggested',
  )
})
