import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { templates, compose } from '../src/editor/templates'
import { editPlan } from '../src/editor/edits'
import { paletteFrom } from '../src/editor/vision'
import { layout, scene3d } from '../src/editor/schema'
import { brInput, checkOptions, exclusions, inferenceJob, projectContext } from '../src/br'
import { discover } from '../src/discovery'
import { visualRequest } from '../server/studio'
import { previewSignature } from '../src/handover/preview-signature'
import { deliveryDesign } from '../src/handover/document'

describe('Visual editing and BR', () => {
  it('keeps the bundled preview specific to the unchanged sample design', () => {
    const design = deliveryDesign(compose(templates[0]))!
    const sample = readFileSync('public/storefront/visuals.json', 'utf8')
    expect(previewSignature(design)).toBe(sample)
    design.pages[0].content[1].props.title = 'Edited project'
    expect(previewSignature(design)).not.toBe(sample)
  })
  it('targets several sections while preserving the original design', () => {
    const d = compose(templates[0]),
      page = d.pages[0],
      selected = page.content[2]
    const { design, changes, missed } = editPlan(
      'Make the header floating, add a gallery before the footer, and increase the hero heading size',
      selected,
      d,
    )
    const blocks = design.pages[0].content
    expect(missed).toEqual([])
    expect(changes).toHaveLength(3)
    expect(blocks[0].props.layout).toBe('Floating')
    expect(blocks[1].props.lettering?.title?.size).toBe(37)
    expect(blocks.at(-2)?.type).toBe('Gallery')
    expect(page.content[1].props.lettering).toBeUndefined()
    expect(design.pages[1]).toEqual(d.pages[1])
    expect(layout.safeParse(design).success).toBe(true)
  })
  it('respects quoted copy and leaves destructive guesses and exclusions alone', () => {
    const d = compose(templates[0]),
      selected = d.pages[0].content[1]
    for (const cmd of [
      'remove the bad styling',
      'please do not remove the footer',
      'add a login',
      'delete logo',
      'add a checkout',
      'remove everything',
      'remove the footer text',
      'add constructor',
      '<script>remove footer</script>',
    ]) {
      const plan = editPlan(cmd, selected, d, 'section', ['Login', 'Checkout'])
      expect(plan.design, cmd).toEqual(d)
      expect(plan.missed).toHaveLength(1)
    }
    const next = editPlan(
      'Change the hero title to "Blue and gold, add a gallery"; make the hero background dark blue',
      selected,
      d,
    ).design
    expect(next.pages[0].content[1].props.title).toBe('Blue and gold, add a gallery')
    expect(next.pages[0].content[1].props.background).toBe('#142454')
    expect(next.pages[0].content).toHaveLength(d.pages[0].content.length)
    expect(next.theme).toEqual(d.theme)
  })
  it('moves sections, targets one card and supports the original eight examples', () => {
    const d = compose(templates[0]),
      selected = d.pages[0].content[1]
    for (const cmd of [
      'Make the buttons more rounded.',
      'Change the background to dark blue.',
      'Move the image to the left.',
      'Make the header transparent.',
      'Add a product section.',
      'Make the website look more premium.',
      'Increase the heading size.',
      'Remove the footer.',
    ]) {
      const plan = editPlan(cmd, selected, d)
      expect(plan.missed, cmd).toEqual([])
      expect(plan.design).not.toEqual(d)
    }
    const plan = editPlan('Move products before the banner', selected, d)
    expect(plan.design.pages[0].content.map((c) => c.type)).toContain('Products')
    expect(plan.design.pages[0].content[4].type).toBe('Products')
    const card = d.pages[0].content[3]
    const zoom = editPlan('Zoom in on the image', card, d, 'media-1')
    expect(zoom.design.pages[0].content[3].props.mediaSettings).toEqual({ 1: { zoom: 115 } })
  })
  it('allows only validated model edits and enforces the project constraints', () => {
    const context = projectContext(
      discover('A guest only food website, no online payments, no ticketing, no newsletter.'),
    )
    const edit = brInput.parse({
      context,
      demo: true,
      task: 'edit',
      instruction: 'give this page a calmer feel',
      selected: 'Hero',
      theme: 'Modern Clean',
      sections: ['Hero', 'Gallery'],
    })
    expect(exclusions(context)).toMatchObject({ payments: true, tickets: true, newsletter: true })
    expect(checkOptions({ options: ['use Pastel theme'] }, edit)).toEqual(['use Pastel theme'])
    expect(() => checkOptions({ options: ['remove the header'] }, edit)).toThrow()
    expect(() => checkOptions({ options: ['add a newsletter'] }, edit)).toThrow()
    expect(inferenceJob(edit).prompt).not.toContain('add a newsletter')
    const pick = brInput.parse({
      context,
      demo: true,
      task: 'pick',
      question: 'Which feature?',
      multi: true,
      current: '',
      options: ['Ticket booking', 'Newsletter', 'Menu', 'Online payments'],
    })
    expect(checkOptions({ options: ['A', 'B', 'C', 'D'] }, pick)).toEqual(['C'])
  })
  it('uses local attributed photos across the starter catalogue', () => {
    const stock = JSON.parse(readFileSync('public/stock.json', 'utf8'))
    const used = new Set()
    for (const t of templates) {
      const d = compose(t)
      for (const b of d.pages.flatMap((p) => p.content)) {
        for (const key of [b.props.image, ...b.props.media]) {
          if (!key.startsWith('photo:')) continue
          expect(stock[key.slice(6)], t.key + ' · ' + key).toBeDefined()
          used.add(key)
        }
      }
    }
    expect(used.size).toBeGreaterThan(65)
    for (const photo of Object.values(stock) as { url: string; source: string; license: string }[]) {
      expect(existsSync('public' + photo.url)).toBeTruthy()
      expect(photo.source).toMatch(/^https:\/\//)
      expect(photo.license).toContain('publicdomain/zero')
    }
  })
  it('isolates dominant colours, enforces request bounds and rejects external inputs', () => {
    expect(
      paletteFrom(new Uint8ClampedArray([245, 0, 0, 255, 247, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 0])),
    ).toEqual(['#f60000', '#0000ff'])
    const base = { task: 'vision', demo: true }
    expect(visualRequest.safeParse({ ...base, png: 'https://example.org' }).success).toBe(false)
    const bytes = Buffer.alloc(50)
    Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').copy(bytes)
    bytes.writeUInt32BE(400, 16)
    bytes.writeUInt32BE(1024, 20)
    expect(visualRequest.safeParse({ ...base, png: bytes.toString('base64') }).success).toBe(false)
    expect(
      visualRequest.safeParse({
        task: 'generate',
        demo: true,
        prompt: 'a sunset',
        aspect: 'Landscape',
        model: 'override',
      }).success,
    ).toBe(false)
  })
  it('validates editable 3D layers and preserves them in a design', () => {
    const obj = {
      shape: 'Knot',
      color: '#5330ac',
      x: 0,
      y: 0,
      z: 0,
      scale: 75,
      metal: 50,
      rough: 30,
      rotation: [12, 15, 60],
    }
    const scene = scene3d.parse({ objects: [obj], light: 100, backdrop: '#fafafa', transparent: true })
    expect(scene3d.safeParse({ ...scene, objects: [{ ...obj, scale: 5000 }] }).success).toBe(false)
    expect(scene3d.safeParse({ ...scene, objects: Array(9).fill(obj) }).success).toBe(false)
    const d = compose(templates[0])
    d.assets.push({ id: crypto.randomUUID(), name: 'Scene.png', reference: '', include: true, scene })
    expect(layout.parse(d).assets[0].scene).toEqual(scene)
  })
})
