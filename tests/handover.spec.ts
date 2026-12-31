import { test, expect, type Page } from '@playwright/test'
import JSZip from 'jszip'
import { readFileSync } from 'node:fs'
import { discover } from '../src/discovery'
import { rank, compose } from '../src/editor/templates'
import { plan } from '../src/editor/plan'

import { type Summary, type RecordView } from '../src/handover/contract'
const password = 'Development-only-99'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const cmd = (p: Page, data: object) => p.request.post('/api/handover', { data })
const list = async (p: Page): Promise<Summary[]> => (await cmd(p, { action: 'list' })).json()
const signup = async (page: Page, name: string, role = 'Client') => {
  const email = name.toLowerCase() + '-' + crypto.randomUUID() + '@example.test'
  expect((await page.request.post('/api/signup', { data: { email, name, role, password } })).ok()).toBe(
    true,
  )
  return email
}
const approve = async (page: Page, num: number) => {
  await button(page, 'Approve current version').click()
  await button(page, 'Approve v' + num + '.0').click()
  await expect(page.locator('.hv-head, .review-shell [role=alert]')).toBeVisible({ timeout: 48000 })
  expect(await page.locator('.review-shell [role=alert]').allTextContents()).toEqual([])
  await expect(page.locator('.hv-cards')).toContainText('Approved Brief (v' + num + '.0)')
  return (await list(page))[0].id
}
test('approve MFN, share only v1, collaborate, compare v2 and revoke one release', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(160000)
  page.setDefaultTimeout(14000)
  const dev = await browser.newPage({ baseURL })
  try {
    dev.setDefaultTimeout(14000)
    const email = await signup(dev, 'Builder', 'Developer')
    await signup(page, 'Client')
    const p = discover('A WWE website for MFN Night. Show fan predictions. No login. No ticketing.')
    p.name = 'MFN Night'
    const d = compose(rank(p)[0], p)
    const id = crypto.randomUUID(),
      poster = readFileSync('public/arena.png')
    d.assets.push(
      { id, name: 'poster.png', include: true, reference: 'Keep the stage', region: [15, 20, 30, 40] },
      { id: crypto.randomUUID(), name: 'excluded.png', include: false, reference: '' },
    )
    d.pages[0].content[1].props.image = 'upload:' + id
    p.design = d
    p.approvedDesign = d
    p.technical = plan(p, 'Let BR Decide')
    p.technical.rows.fan.status = 'Deferred'
    p.tasks.push({ id: crypto.randomUUID(), title: 'Publish the event page', link: '', done: false })
    expect((await page.request.put('/api/projects', { data: p })).ok()).toBe(true)
    await page.goto('/projects/' + p.id + '#review')
    await expect(page.locator('.br-document section')).toHaveCount(37)
    await page.getByTitle('Edit Target launch').click()
    await page.getByLabel('Client details').fill('Next month')
    await button(page, 'Save details').click()
    await button(page, 'Approve current version').click()
    await button(page, 'Approve v1.0').click()
    await expect(page.locator('.review-shell [role=alert]')).toContainText('Cannot read poster.png', {
      timeout: 20000,
    })
    expect(await list(page)).toEqual([])
    expect(
      (await page.request.put('/api/media/' + id, { data: { bytes: poster.toString('base64') } })).ok(),
    ).toBe(true)
    const first = await approve(page, 1)
    expect((await cmd(dev, { action: 'read', id: first })).status()).toBe(404)
    const share = async () => {
      await button(page, 'Share Handover').click()
      await page.getByLabel('Developer email').fill(email)
      await button(page, 'Invite developer').click()
      await expect(button(page, 'Revoke')).toBeVisible()
      await page.keyboard.press('Escape')
    }
    await share()
    await dev.goto('/workspace')
    await dev.getByRole('link', { name: /MFN Night · v1.0/ }).click()
    await button(dev, 'Accept Project').click()
    await expect(button(dev, 'Mark as In Progress')).toBeVisible()
    await button(dev, 'Mark as In Progress').click()
    await expect(dev.locator('.hv-ready')).toContainText('In Progress')
    await dev.locator('.hv-side').getByText('Ask BR').click()
    const modal = dev.getByRole('dialog')
    await modal.getByRole('textbox').fill('What are the voting limits?')
    await modal.getByRole('button', { name: 'Ask BR' }).click()
    await expect(modal).toContainText('Clarification required')
    await dev.keyboard.press('Escape')
    await dev.locator('.hv-side').getByText('Questions').click()
    await dev.getByLabel('Your message').fill('Please confirm voting rules')
    await button(dev, 'Send question').click()
    await expect(modal).toContainText('Please confirm voting rules')
    await dev.keyboard.press('Escape')
    await dev.locator('.hv-side').getByText('Requests').click()
    await dev.getByLabel('Your message').fill('Please provide the logo')
    await button(dev, 'Send request').click()
    await expect(modal).toContainText('Please provide the logo')
    await dev.keyboard.press('Escape')
    await dev.locator('.hv-title').getByText('Update Progress').click()
    await dev.getByLabel('Publish the event page').click()
    await expect(dev.getByLabel('Publish the event page')).toBeChecked()
    await dev.getByLabel('Estimated delivery').fill('In two weeks')
    await button(dev, 'Save estimate').click()
    await expect(dev.locator('.hv-bottom')).toContainText('In two weeks')
    await dev.keyboard.press('Escape')
    const release: RecordView = await (await cmd(dev, { action: 'read', id: first })).json()
    expect(release.grants).toEqual([])
    expect(release.entries.map((a) => a.kind)).toEqual([
      'Accept',
      'Progress',
      'Question',
      'Asset request',
      'Complete',
      'Estimate',
    ])
    const frozen = await (await dev.request.get('/api/handover/' + first)).body()
    const zip = await JSZip.loadAsync(frozen)
    const config = JSON.parse(await zip.file('project.json')!.async('string'))
    expect(config.id).toBe(first)
    expect(config.technical.rows.fan.status).toBe('Deferred')
    expect(config.design.theme).toEqual(d.theme)
    expect(JSON.stringify(config)).not.toContain('excluded.png')
    expect((await zip.file('references/1-poster.png')!.async('nodebuffer')).equals(poster)).toBe(true)
    const prompt = await zip.file('development-prompt.txt')!.async('string')
    expect(prompt).toContain('Voting limits — To be confirmed (Deferred)')
    expect(prompt).toContain('poster.png')
    expect(prompt).toContain(d.theme.primary)
    expect((await zip.file('brief.pdf')!.async('nodebuffer')).subarray(0, 4).toString()).toBe('%PDF')
    expect((await zip.file('previews/01-desktop.jpg')!.async('nodebuffer')).length).toBeGreaterThan(
      10000,
    )
    await dev.locator('.hv-cover').click()
    await expect(modal.getByRole('img')).toBeVisible()
    await dev.keyboard.press('Escape')
    expect((await dev.request.get('/api/media/' + id)).status()).toBe(404)
    expect(await (await dev.request.get('/api/projects')).json()).toEqual([])
    await page.goto('/projects/' + p.id + '#design')
    await page.locator('.choices button').filter({ hasText: 'Modern Clean' }).click()
    await button(page, 'Get brief').click()
    await button(page, 'Get brief now').click()
    await page.getByRole('link', { name: 'Review & approve' }).click()
    await page.getByRole('button', { name: 'Review later' }).click()
    await dev.locator('.hv-side').getByText('Ask BR').click()
    await modal.getByRole('textbox').fill('What theme is approved?')
    await modal.getByRole('button', { name: 'Ask BR' }).click()
    await expect(modal.locator('.hv-answer')).toContainText(d.theme.theme)
    await expect(modal.locator('.hv-answer')).not.toContainText('Modern Clean')
    await dev.keyboard.press('Escape')
    const second = await approve(page, 2)
    expect((await list(dev)).map((v) => v.id)).toEqual([first])
    expect((await dev.request.get('/api/handover/' + second)).status()).toBe(404)
    expect((await cmd(dev, { action: 'read', id: second })).status()).toBe(404)
    await share()
    await dev.goto('/shared/' + second)
    await dev.getByText('Compare', { exact: true }).click()
    await expect(modal).toContainText('Modern Clean')
    await expect(modal).toContainText(d.theme.primary)
    await dev.keyboard.press('Escape')
    expect((await (await dev.request.get('/api/handover/' + first)).body()).equals(frozen)).toBe(true)
    await button(page, 'Share Handover').click()
    page.once('dialog', (d) => d.accept())
    await button(page, 'Revoke').click()
    await expect(button(page, 'Revoke')).toHaveCount(0)
    expect((await dev.request.get('/api/handover/' + second)).status()).toBe(404)
    expect((await cmd(dev, { action: 'read', id: second })).status()).toBe(404)
    expect(
      (
        await cmd(dev, {
          action: 'post',
          id: second,
          entry: { id: crypto.randomUUID(), kind: 'Message', text: 'Revoked' },
        })
      ).status(),
    ).toBe(404)
    await dev.reload()
    await expect(dev.getByRole('alert')).toContainText('revoked')
    expect((await list(dev)).map((v) => v.id)).toEqual([first])
  } finally {
    await dev.close()
  }
})
test('a phone user can download an approved demo PDF and edit a personal prompt without sharing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 840 })
  await page.goto('/demo#handover')
  await expect(page.locator('.hv-head')).toBeVisible({ timeout: 39000 })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
  const file = page.waitForEvent('download')
  await button(page, 'Download PDF').click()
  expect((await file).suggestedFilename()).toMatch(/v1\.0.pdf$/)
  await button(page, 'View & Copy Prompt').click()
  await page.getByLabel('Development prompt', { exact: true }).fill('My version')
  await button(page, 'Restore approved text').click()
  await expect(page.getByLabel('Development prompt', { exact: true })).toHaveValue(/BriefReady v1.0/)
  await page.keyboard.press('Escape')
  await page.getByTitle('Menu').click()
  await page.getByText('Review draft').click()
  await expect(page.locator('.review-grid')).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
})

test('saved drafts survive interrupted approvals and expired access, with safe request retries', async ({
  page,
}) => {
  await signup(page, 'Resilience')
  const p = discover('An internal website. Confirm sign-in later.')
  p.name = 'Test <img src=x onerror=alert(1)>'
  const invalid = await page.request.put('/api/media/' + crypto.randomUUID(), {
    data: { bytes: Buffer.from('<script>doBadStuff()</script>').toString('base64') },
  })
  expect(invalid.status()).toBe(400)
  expect((await page.request.put('/api/projects', { data: p })).ok()).toBe(true)
  await page.goto('/projects/' + p.id + '#review')
  const url = '**/api/handover'
  await page.route(url, (route) =>
    route.request().method() === 'PUT' ? route.abort() : route.continue(),
  )
  await button(page, 'Approve current version').click()
  await button(page, 'Approve v1.0').click()
  await expect(page.locator('.review-shell [role=alert]')).toBeVisible({ timeout: 20000 })
  expect(await list(page)).toEqual([])
  await page.unroute(url)
  // Drop a response after the write. The UI must recover the existing release.
  await page.evaluate(() => {
    const send = window.fetch.bind(window)
    window.fetch = async (input, init) => {
      const response = await send(input, init)
      if (input === '/api/handover' && init?.method === 'PUT' && response.ok) {
        window.fetch = send
        throw new TypeError('Connection lost after saving')
      }
      return response
    }
  })
  const id = await approve(page, 1)
  await page.unroute(url)
  await expect(page.locator('.hv-about h2')).toHaveText(p.name)
  expect(await page.locator('.hv-about img').count()).toBe(0)
  // Chrome omits file parts from the recorded request. Rebuild the original wire frame from the frozen record.
  const stored = await (await cmd(page, { action: 'read', id })).json()
  const metadata = Buffer.from(JSON.stringify(stored.snapshot))
  const prefix = Buffer.alloc(4)
  prefix.writeUInt32BE(metadata.length)
  const data = Buffer.concat([
    prefix,
    metadata,
    await (await page.request.get('/api/handover/' + id)).body(),
  ])
  const retry = await page.request.put('/api/handover', {
    data,
    headers: { 'content-type': 'application/octet-stream' },
  })
  expect(await retry.json()).toBe(id)
  expect(await list(page)).toHaveLength(1)
  const message = {
    action: 'post',
    id,
    entry: { id: crypto.randomUUID(), kind: 'Message', text: 'One update' },
  }
  await cmd(page, message)
  await cmd(page, message)
  expect((await (await cmd(page, { action: 'read', id })).json()).entries).toHaveLength(1)
  await page.context().clearCookies()
  expect((await page.request.get('/api/handover/' + id)).status()).toBe(401)
  expect((await cmd(page, message)).status()).toBe(401)
})
