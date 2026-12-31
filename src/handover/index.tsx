import { useState, useEffect, useRef, useEffectEvent } from 'react'
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom'
import { ArrowRight, LockKeyhole, RefreshCw } from 'lucide-react'
import { Button, Brand } from '../ui'
import { me, browserDemo } from '../api'
import { version, type Summary, type RecordView } from './contract'
import { publish, read, releases, post } from './service'
import type { Project, User } from '../model'
import { compile } from './document'
import { Review } from './review'
import { Delivery } from './page'
import './handover.css'

export function Inbox({ owner = false }: { owner?: boolean }) {
  const [all, set] = useState<Summary[]>([]),
    [error, fail] = useState(''),
    [loaded, ready] = useState(false)
  useEffect(() => {
    let active = true
    async function sync() {
      try {
        const list = await releases()
        if (active) {
          set(list)
          fail('')
          ready(true)
        }
      } catch (e) {
        if (active) fail((e as Error).message)
      }
    }
    void sync()
    const t = setInterval(sync, 7000)
    return () => {
      active = false
      clearInterval(t)
    }
  }, [])
  const items = all.filter((a) => a.mine === owner)
  const groups = owner ? ['Approved versions'] : ['New project requests', 'Reviewed handovers']
  return (
    <div className="stack panel">
      {error ? (
        <p role="alert">{error}</p>
      ) : !loaded ? (
        'Loading…'
      ) : items.length ? (
        groups.map((label, i) => {
          const rows = items.filter((a) => owner || (a.status === 'Invited') === (i === 0))
          return rows.length ? (
            <section key={label} className="stack">
              <h2>{label}</h2>
              {rows.map((a) => (
                <Link
                  className="inbox-release"
                  key={a.id}
                  to={owner ? '/projects/' + a.project + '#handover/' + a.id : '/shared/' + a.id}
                >
                  <div>
                    <b>
                      {a.name} · {version(a)}
                    </b>
                    <p>
                      {a.author} · {new Date(a.date).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="tag">{owner ? 'Approved' : a.status}</span>
                  <ArrowRight />
                </Link>
              ))}
            </section>
          ) : null
        })
      ) : (
        <p>
          {owner
            ? 'Open a project and choose Handover to approve the first version.'
            : 'When a project owner invites your account, their approved version will appear here.'}
        </p>
      )}
    </div>
  )
}

const sampleRuns = new Map<string, Promise<string>>()
async function sample(p: Project, save: (a: Project) => void, progress: (s: string) => void) {
  const { compose, templates } = await import('../editor/templates')
  const { bundle } = await import('./bundle')
  const design = compose(templates[0])
  const example = {
    ...p,
    design,
    approvedDesign: design,
    review: {
      notes: {
        'Project overview':
          'Online storefront with product discovery, secure checkout and a mobile-friendly shopping experience.',
      },
      instruction: 'Test product navigation, mobile layout and checkout recovery.',
      includeManual: false,
    },
  }
  const result = await bundle(example, compile(example, 'Demo owner', 1), progress, {
    storefrontDemo: true,
  })
  const id = await publish(result.snapshot, result.zip, true)
  await post(id, { kind: 'Question', text: 'Do the category pages need price and brand filters?' }, true)
  await post(
    id,
    { kind: 'Question', text: 'Will the final product copy be ready before development?' },
    true,
  )
  await post(
    id,
    { kind: 'Asset request', priority: 'High', text: 'Share original product photographs.' },
    true,
  )
  await post(id, { kind: 'Change', priority: 'Medium', text: 'Add a guest checkout option.' }, true)
  await post(
    id,
    { kind: 'Asset request', priority: 'Low', text: 'Provide the final brand icon set.' },
    true,
  )
  save(example)
  return id
}
type Args = { p?: Project; save?: (p: Project) => void; demo?: boolean }
export default function Handover({ p, save, demo = false }: Args) {
  const params = useParams(),
    nav = useNavigate(),
    loc = useLocation()
  const shared = !p
  const selected = shared ? params.id : loc.hash.split('/')[1]
  const review = !!p && loc.hash === '#review'
  const [view, set] = useState<RecordView>(),
    [list, update] = useState<Summary[]>([]),
    [user, identify] = useState<User>(),
    [err, fail] = useState('')
  const [attempt, retry] = useState(0),
    [stage, progress] = useState('Preparing sample handover…')
  const seq = useRef(0)
  const ownerId = p?.id
  const route = (id: string) => (shared ? '/shared/' + id : '#handover/' + id)
  const available = list
    .filter((a) => a.project === (p?.id || view?.snapshot.project))
    .sort((a, b) => b.version - a.version)
  const next = (available[0]?.version || 0) + 1
  const reload = async () => {
    const n = ++seq.current
    const list = await releases(demo)
    if (n !== seq.current) return
    update(list)
    const id = selected || list.find((a) => a.project === ownerId)?.id
    if (review) return
    if (!id) {
      if (
        demo &&
        !browserDemo() &&
        p &&
        save &&
        !p.design &&
        !p.review &&
        p.manual === null &&
        !p.items.some((a) => a.approval === 'Approved')
      ) {
        if (!sampleRuns.has(p.id)) sampleRuns.set(p.id, sample(p, save, progress))
        const sid = await sampleRuns.get(p.id)!
        if (n === seq.current) {
          update(await releases(true))
          set(await read(sid, true))
        }
      } else if (ownerId) nav('#review', { replace: true, state: loc.state })
      return
    }
    const current = await read(id, demo)
    if (n !== seq.current) return
    if (ownerId && current.snapshot.project !== ownerId)
      throw Error('Choose a version belonging to this project.')
    if (shared && current.mine) {
      nav('/projects/' + current.snapshot.project + '#handover/' + id, { replace: true })
      return
    }
    set(current)
    fail('')
  }
  const syncView = useEffectEvent(reload)
  const invalidate = () => {
    seq.current++
  }
  useEffect(() => {
    let active = true
    set(undefined)
    identify(undefined)
    fail('')
    window.scrollTo(0, 0)
    async function open() {
      try {
        const u = demo
          ? { id: 'demo', name: 'Demo owner', email: '', role: 'Client' as const }
          : await me()
        if (!active) return
        if (!u) throw Error('Sign in again.')
        await syncView()
        if (active) identify(u)
      } catch (e) {
        if (active) {
          set(undefined)
          fail((e as Error).message)
        }
      }
    }
    void open()
    const timer =
      review || demo
        ? undefined
        : setInterval(() => {
            if (document.visibilityState === 'visible')
              void syncView().catch((e) => {
                if (active) {
                  set(undefined)
                  fail(e.message)
                }
              })
          }, 6500)
    return () => {
      active = false
      invalidate()
      clearInterval(timer)
    }
  }, [review, ownerId, selected, attempt, demo])
  if (err)
    return (
      <main className="auth">
        <div className="stack">
          <Brand />
          <LockKeyhole />
          <h2>Handover unavailable</h2>
          <p role="alert">{err}</p>
          <Button
            onClick={() => {
              if (ownerId) sampleRuns.delete(ownerId)
              retry(attempt + 1)
            }}
          >
            <RefreshCw />
            Try again
          </Button>
          <Link to={demo ? '#review' : '/workspace'}>Return to workspace</Link>
        </div>
      </main>
    )
  if (user && review && p && save)
    return (
      <Review
        p={p}
        save={save}
        demo={demo}
        author={user.name}
        next={next}
        latest={available[0]?.id}
        approved={(id) => nav(route(id))}
      />
    )
  if (!view || !user || (selected && view.snapshot.id !== selected))
    return (
      <main className="auth">
        <div className="stack">
          <Brand />
          <p role="status">{demo && !review ? stage : 'Loading handover…'}</p>
        </div>
      </main>
    )
  return (
    <Delivery
      key={view.snapshot.id}
      r={view}
      user={user}
      all={list}
      list={available}
      route={route}
      demo={demo}
      reload={reload}
      changed={!!p && p.revision !== view.snapshot.revision}
    />
  )
}
