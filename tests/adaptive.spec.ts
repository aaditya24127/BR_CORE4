import { test, expect } from '@playwright/test'
test('a beginner can continue a round, review a model follow-up and approve it separately', async ({
  page,
}) => {
  let calls = 0
  const follow = 'What if staff have not replied by the requested time?'
  const example = 'Show a number to call if the request is still pending.'
  await page.route('**/api/assist', async (route) => {
    const input = route.request().postDataJSON()
    expect(JSON.parse(input.answers).decisions).toContain('staff approval')
    calls++
    await route.fulfill({
      json: {
        evidence: [],
        quote: '',
        provider: 'Qwen · local',
        question: follow,
        topic: 'Pending request',
        suggestion: example,
      },
    })
  })
  await page.goto('/demo')
  const dlg = page.getByRole('dialog')
  const click = async (s: string) => dlg.getByText(s, { exact: true }).click()
  await page.getByText('Paste New').click()
  await dlg
    .locator('textarea')
    .fill('I need a simple website for my salon where people can book a haircut.')
  await click('Analyse request')
  await page.getByText('Full workspace').click()
  await page.getByLabel('Question guidance').selectOption('Simple')
  await page.locator('.questions .question').first().click()
  await click('No sign-up')
  await click('Continue')
  await expect(dlg).toContainText('A request waits for your reply')
  await click('Request a time for staff approval')
  await click('Continue')
  await expect(dlg.locator('h3')).toContainText('days and times')
  await dlg.getByLabel('Your answer').fill('Monday to Friday, 10 am to 6 pm')
  await click('Continue')
  for (let n = 0; n < 35 && (await dlg.getByText('Skip', { exact: true }).isVisible()); n++)
    await click('Skip')
  await expect(dlg.locator('.model-check')).toContainText(follow)
  await expect(dlg.locator('pre')).not.toContainText(example)
  await dlg.getByRole('button', { name: 'Answer this question' }).click()
  await click('Let BR Select')
  await expect(dlg.getByLabel('Your answer')).toHaveValue(example)
  await click('Approve')
  await expect(dlg).toHaveAccessibleName('Draft brief')
  await expect(dlg.locator('pre')).toContainText(example)
  await expect(dlg.locator('pre')).toContainText(example + ' [BR suggested · Client approved]')
  expect(calls).toBe(1)
})
test('phone bookings stay usable with the model offline on a phone-sized screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/assist', (route) => route.abort())
  await page.goto('/demo')
  const dlg = page.getByRole('dialog')
  await page.getByText('Paste New').click()
  await dlg
    .locator('textarea')
    .fill('I need a simple website for my salon where people can book a haircut.')
  await dlg.getByText('Analyse request').click()
  await page.getByText('Full workspace').click()
  await page.locator('.questions .question').first().click()
  await dlg.getByText('Skip', { exact: true }).click()
  await dlg.getByText('Call to book', { exact: true }).click()
  await dlg.getByText('Continue', { exact: true }).click()
  await expect(dlg.locator('h3')).toContainText('When should people call')
  for (let n = 0; n < 35 && (await dlg.getByText('Skip', { exact: true }).isVisible()); n++) {
    await expect(dlg.locator('h3')).not.toContainText('Who can take an appointment')
    await dlg.getByText('Skip', { exact: true }).click()
  }
  await expect(dlg.locator('.model-check')).toContainText('Guided questions are available')
  await dlg
    .getByRole('button', { name: /· Skipped/ })
    .first()
    .click()
  await expect(dlg.locator('h3')).toBeVisible()
  await expect(dlg.locator('h3')).not.toContainText('Who can take an appointment')
})
