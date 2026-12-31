import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

test('Selling apple clarifies what it means, delivers the editable draft, downloads PDF and designs the shop', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 940 })
  await page.goto('/demo')
  await page.getByText('Paste New').click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('textarea').fill('Create a website for me for selling apple')
  await dialog.getByText('Analyse request').click()
  await page.getByText('Move to questions').click()
  const card = page.locator('.br-current')
  await expect(card).toContainText('When you say')
  for (const answer of [
    'Fresh apples',
    'Several varieties',
    'By weight',
    'Farm pickup',
    'WhatsApp only',
  ]) {
    await card.getByText(answer, { exact: true }).click()
    await card.getByText('Continue', { exact: true }).click()
  }
  await card.getByText('Skip All').click()
  await page.getByText('Get brief', { exact: true }).click()
  await page.getByText('Get brief now').click()
  await expect(dialog.locator('pre')).toContainText('By weight')
  await expect(dialog.locator('pre')).not.toContainText('Payment methods')
  await dialog.getByText('Edit Brief').click()
  const area = dialog.getByLabel('Editable brief')
  await area.fill((await area.inputValue()).replace('APPLE STORE', 'APPLE HARVEST'))
  await dialog.getByText('Save brief').click()
  await page.getByText('Get brief', { exact: true }).click()
  await page.getByText('Get brief now').click()
  await expect(dialog.locator('pre')).toContainText('APPLE HARVEST')
  const event = page.waitForEvent('download')
  await dialog.getByText('Download draft PDF').click()
  const file = await event
  expect(
    readFileSync((await file.path())!)
      .subarray(0, 4)
      .toString(),
  ).toBe('%PDF')
  await page.keyboard.press('Escape')
  await page.locator('a[href$="#design"]').first().click()
  await expect(page.locator('.site-Hero h3')).toHaveText('Fresh apples')
  await expect(page.locator('.site-Hero img')).toHaveAttribute('src', /orchard/)
  await expect(page.locator('.site-Cart,.site-Checkout')).toHaveCount(0)
  await page.getByText('Get brief', { exact: true }).click()
  await page.getByText('Get brief now').click()
  await dialog.getByRole('link', { name: 'Review & approve' }).click()
  await dialog.getByText('Review later').click()
  await expect(page.locator('.br-document')).toContainText('APPLE HARVEST')
})
test('Moving a title affects only that element, persists across preview and undo, and records design intent', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1520, height: 945 })
  await page.goto('/demo#design')
  const title = page.locator('.ed-middle .site-Hero h3')
  const body = page.locator('.ed-middle .site-Hero p')
  const hero = page.locator('.ed-middle .site-Hero')
  await page.locator('.theme-choices button').filter({ hasText: 'Minimal' }).click()
  await expect(hero).toHaveAttribute('data-layout', 'Image left')
  await title.click()
  await expect(title).toHaveAttribute('data-chosen', 'true')
  const box = (await title.boundingBox())!
  const sibling = (await body.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 85, y - 23, { steps: 15 })
  await page.mouse.up()
  await expect(title).toHaveAttribute('data-moved', '')
  expect(Math.abs((await title.boundingBox())!.x - box.x + 85)).toBeLessThan(2)
  expect(Math.abs((await title.boundingBox())!.y - box.y + 23)).toBeLessThan(2)
  expect((await body.boundingBox())!.x).toBeCloseTo(sibling.x, 0)
  await page.getByTitle('Undo', { exact: true }).click()
  await expect(title).not.toHaveAttribute('data-moved', '')
  await page.getByTitle('Redo', { exact: true }).click()
  await page.getByTitle('Preview mode').click()
  await expect(title).toHaveAttribute('data-moved', '')
  await page.getByText('Mobile', { exact: true }).first().click()
  await expect
    .poll(async () =>
      title.evaluate((el) => {
        const site = el.closest('.site')!.getBoundingClientRect(),
          r = el.getBoundingClientRect()
        return r.left >= site.left - 1 && r.right <= site.right + 1
      }),
    )
    .toBeTruthy()
  await page.getByText('Desktop', { exact: true }).first().click()
  await page.getByRole('link', { name: 'Technical' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Minimal')
  await dialog.getByText('Use it as a reference').click()
  await dialog.getByText('Interactive 3D', { exact: true }).click()
  for (const field of (await dialog.locator('fieldset').all()).slice(2))
    await field.locator('button').first().click()
  await dialog.getByText('Confirm answers').click()
  await page.getByText('Generate Brief').click()
  await expect(dialog.locator('pre').last()).toContainText('Design fidelity — Use it as a reference')
  await expect(dialog.locator('pre').last()).toContainText('Interactive 3D')
  await expect(dialog.locator('pre').last()).toContainText('title offset')
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Visual Requirement Studio' }).click()
  await page.locator('.theme-choices button').filter({ hasText: 'Modern Clean' }).click()
  await page.getByRole('link', { name: 'Handover' }).click()
  await expect(dialog).toContainText('Modern Clean')
})

test('selected elements can cross section boundaries and reset without moving their parent', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1460, height: 950 })
  await page.goto('/demo#design')
  const label = page.locator('.ed-middle .site-Hero .site-button').first()
  const hero = page.locator('.ed-middle .site-Hero')
  await label.click()
  // Measure the resting button before and after the drag. Hover effects and
  // late font swaps can change its bounding box without moving the element.
  await page.mouse.move(0, 0)
  await label.evaluate(async (element) => {
    await document.fonts.ready
    await Promise.allSettled(
      element
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished),
    )
  })
  const origin = (await hero.boundingBox())!,
    box = (await label.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 120, origin.y + origin.height + 35, { steps: 15 })
  await page.mouse.up()
  await expect(label).toHaveAttribute('data-outside', '')
  expect((await label.boundingBox())!.y).toBeGreaterThan(origin.y + origin.height)
  expect((await hero.boundingBox())!.y).toBeCloseTo(origin.y, 0)
  await page.getByText('Reset position', { exact: true }).click()
  await expect(label).not.toHaveAttribute('data-moved', '')
  await expect.poll(async () => (await label.boundingBox())!.x).toBeCloseTo(box.x, 0)
  await expect.poll(async () => (await label.boundingBox())!.y).toBeCloseTo(box.y, 0)
})
