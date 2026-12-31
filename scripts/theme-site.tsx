import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { applyTheme } from '../src/editor/themes'
import { Canvas } from '../src/editor/canvas'
import { block, themes, fontCSS } from '../src/editor/library'
import type { Design } from '../src/editor/schema'

// Original example sites for the picker, rendered with the same sections and theme tokens as the editor.
const examples = [
  ['Soundlab', 'Listen in colour', 'Wireless headphones for the everyday.', '0', 'headphones'],
  ['Forma', 'Space to live', 'Furniture for a slower, simpler home.', '3', 'armchair'],
  ['PUSH', 'MAKE IT COUNT', 'Strength essentials for your next workout.', '5', 'barbell'],
  ['Westwood', 'The bag edit', 'Discover the new collection of everyday bags.', '8', 'shopping-bag'],
  ['Aural', 'A clearer sound', 'Meet our wireless audio collection.', '0', 'wave-sine'],
  ['Halo', 'Find your focus', 'Tune into your next listening session.', '2', 'headphones'],
  ['Leaf', 'A little green', 'Bring the outdoors home with indoor plants.', '7', 'plant'],
  ['Station', 'Your daily kit', 'Useful pieces for a life on the move.', '1', 'shopping-cart'],
  ['Press', 'Wear your ideas', 'A new collection of everyday tees.', '4', 'shirt'],
  ['Summit', 'Room to grow', 'Design a better place to work.', '3', 'building'],
  ['Maison', 'The signature', 'A collection of enduring silhouettes.', '8', 'diamond'],
  ['BOLD', 'NO LIMITS', 'Essential gear for the training floor.', '5', 'bolt'],
  ['Offset', 'Loud & clear', 'Independent audio for discerning ears.', '2', 'headphones'],
  ['Midnight', 'Turn it up', 'Discover a world of immersive audio.', '0', 'moon'],
  ['Naturals', 'Care made easy', 'Find a new favourite for your daily routine.', '6', 'droplet'],
  ['Muse', 'Find your tone', 'A fresh approach to personal sound.', '0', 'sparkles'],
  ['Studio 34', 'New objects', 'Explore the latest additions to the studio.', '3', 'layout-grid'],
  ['Sundays', 'Easy does it', 'A collection for long weekends.', '4', 'sun'],
  ['Pulse', 'Full spectrum', 'Listen to your favourite music in detail.', '2', 'wave-sine'],
  ['Edition', 'The living room', 'An edit of pieces for a considered home.', '3', 'book'],
  ['Blossom', 'A softer touch', 'Skincare for your morning rituals.', '6', 'flower'],
  ['Mono', 'Less noise', 'A quiet space to listen.', '2', 'circle-half-2'],
  ['Petal', 'Little joys', 'A little something for yourself.', '1', 'heart'],
  ['Parcel', 'Orders in sync', 'One place to organise your storefront.', '1', 'box'],
  ['Orbit', 'Ready to play', 'Meet the new generation of audio gear.', '0', 'cube'],
  ['Signal', 'Next frequency', 'Wireless sound for the night shift.', '2', 'antenna'],
  ['Ledger', 'Sales overview', 'Review the latest movement in your store.', '1', 'chart-bar'],
  ['Atelier', 'Studio work', 'Selected work in product and interior design.', '8', 'pencil'],
  ['Ringside', 'Fight night', 'Meet the contenders before the main event.', 'arena', 'trophy'],
]
const host = document.createElement('div')
host.id = 'theme-example'
document.body.prepend(host)
host.style.width = '900px'
const root = createRoot(host)
export const total = themes.length
export async function renderTheme(i: number) {
  const theme = themes[i]
  const [brand, title, body, photo, icon] = examples[i]
  const arena = photo === 'arena'
  const left = [1, 5, 9, 15, 19, 21, 27].includes(i)
  const header = block(
    'Header',
    {
      icon,
      title: brand,
      items: arena ? ['Home', 'Matches', 'Roster'] : ['Home', 'Shop', 'Journal', 'About'],
      features: ['Search', 'Cart'],
      vertical: 15,
      radius: theme.radius,
    },
    [4, 15, 20, 24].includes(i) ? 4 : i % 4 === 3 ? 1 : 0,
  )
  const hero = block(
    'Hero',
    {
      title,
      body,
      secondary: '',
      image: arena ? 'arena' : 'product:' + photo,
      fit: arena ? 'cover' : 'contain',
      radius: theme.radius,
      vertical: 35,
      padding: 44,
      label: arena ? 'View matches' : [23, 26].includes(i) ? 'Get started' : 'Explore now',
      height: 385,
    },
    arena ? 2 : left ? 1 : 0,
  )
  const section = block(i === 16 ? 'Gallery' : 'Benefits', {
    items:
      i === 16
        ? ['Essentials', 'Home', 'Design']
        : [
            'New collection|Explore the latest',
            'Secure shopping|Checkout with confidence',
            'Get help|Contact our team',
          ],
    media: i === 16 ? ['product:7', 'product:6', 'product:8'] : [],
  })
  const page = {
    id: crypto.randomUUID(),
    name: 'Home',
    content: [header, hero, section, block('Footer')],
  }
  const d: Design = applyTheme({ template: brand, pages: [page], theme, assets: [] }, theme)
  flushSync(() =>
    root.render(
      <>
        <style>{fontCSS}</style>
        <Canvas
          key={i}
          d={d}
          page={d.pages[0]}
          preview
          thumbnail
          selected={-1}
          select={() => {}}
          reorder={() => {}}
          go={() => {}}
        />
      </>,
    ),
  )
  await document.fonts.ready
  await Promise.all([...host.querySelectorAll('img')].map((el) => el.decode()))
}
