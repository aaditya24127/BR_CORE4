import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { discover } from '../src/discovery'
import { compose, templates } from '../src/editor/templates'
test('save, reopen, rotate and hand over an editable scene with local photography', async ({ page }) => {
  test.setTimeout(130000)
  page.setDefaultTimeout(18000)
  const auth = await page.request.post('/api/signup', {
    data: {
      email: crypto.randomUUID() + '@example.test',
      name: 'Designer',
      password: 'Studio-test-4835',
    },
  })
  expect(auth.ok()).toBeTruthy()
  const p = discover('A one page bakery website with a gallery and menu.')
  p.design = compose(
    templates.find((t) => t.name === 'Bakery')!,
    p,
  )
  expect((await page.request.put('/api/projects', { data: p })).ok()).toBeTruthy()
  await page.goto('/projects/' + p.id + '#design')
  const modal = page.getByRole('dialog')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.getByTitle('Open 3D studio').click()
  await modal.locator('canvas').waitFor()
  await modal.getByTitle('Add object').click()
  await button('Gem').click()
  await button('Move').click()
  await modal.getByLabel('Move Y', { exact: true }).fill('64')
  await button('Add to page').click()
  await page.locator('.ed-middle .site-Image img').waitFor()
  await button('Edit 3D scene').click()
  await expect(modal.getByLabel('Object layer').locator('option')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await page.getByTitle('Preview mode').click()
  const turntable = page.locator('.ed-middle canvas.br-turntable')
  await turntable.scrollIntoViewIfNeeded()
  await expect(turntable).toBeVisible()
  const picture = () => turntable.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL())
  const before = await picture()
  await turntable.press('ArrowRight')
  expect(await picture()).not.toBe(before)
  await page.getByTitle('Back to editor').click()
  await button('Approve design').click()
  await button('Review later').click()
  await expect(page).toHaveURL(/#technical$/)
  await page
    .getByRole('navigation', { name: 'Project steps' })
    .getByRole('link', { name: 'Design' })
    .click()
  await expect(button('Approved')).toBeVisible()
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  await page.goto('/projects/' + p.id + '#review')
  await button('Approve current version').click()
  await button('Approve v1.0').click()
  await expect(page.locator('.hv-head')).toBeVisible({ timeout: 55000 })
  const releases = await (await page.request.post('/api/handover', { data: { action: 'list' } })).json()
  const zip = await JSZip.loadAsync(
    await (await page.request.get('/api/handover/' + releases[0].id)).body(),
  )
  const details = JSON.parse(await zip.file('asset-index.json')!.async('string'))
  expect(details.assets[0].scene.objects[1].y).toBe(64)
  const model = await zip.file('models/' + details.assets[0].id + '.glb')!.async('nodebuffer')
  expect(model.toString('ascii', 0, 4)).toBe('glTF')
  expect(
    (await zip.file('library/croissants.jpg')!.async('nodebuffer')).equals(
      readFileSync('public/stock/croissants.jpg'),
    ),
  ).toBe(true)
  expect(await zip.file('attribution.txt')!.async('string')).toContain('CC0')
})
test('screenshot selection, BR notes, generation, safe previews and mobile layout', async ({ page }) => {
  let calls = 0
  await page.route('**/api/studio', (r) => {
    const request = r.request().postDataJSON()
    if (request.task === 'vision') {
      calls++
      return r.fulfill({
        json: { description: calls === 1 ? 'Dark stadium photo' : 'Selected corner of stadium' },
      })
    }
    return r.fulfill({ json: { png: readFileSync('public/arena.png').toString('base64'), seed: 200 } })
  })
  await page.goto('/demo#design')
  const modal = page.getByRole('dialog')
  await page.getByLabel('Analyse screenshot').setInputFiles('public/arena.png')
  await expect(modal.locator('.br-scan')).toContainText('Dark stadium photo')
  const canvas = modal.locator('canvas').first()
  const rect = (await canvas.boundingBox())!
  await page.mouse.move(rect.x + 15, rect.y + 15)
  await page.mouse.down()
  await page.mouse.move(rect.x + 95, rect.y + 80, { steps: 5 })
  await page.mouse.up()
  await expect(modal.locator('.br-scan')).toContainText('Selected corner')
  await modal.getByText('Add BR notes').click()
  await expect(modal.locator('textarea')).toHaveValue('Selected corner of stadium')
  await modal.getByText('Save reference').click()
  await page.getByTitle('Generate with BR').click()
  await modal.getByText('Generate image', { exact: true }).click()
  await modal.getByText('Add to page', { exact: true }).click()
  await expect(page.locator('.ed-middle .site-Image img')).toBeVisible()
  await page.getByText('Ask BR', { exact: true }).click()
  await modal.locator('input').fill('Remove the extra decoration')
  await modal.getByText('Preview change', { exact: true }).click()
  await expect(modal).toContainText('Couldn’t safely apply')
  await expect(modal.getByText('Accept change')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 840 })
  await page.getByTitle('Open 3D studio').click()
  await modal.locator('canvas').waitFor()
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
})
