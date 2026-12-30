import { test, expect } from '@playwright/test'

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
