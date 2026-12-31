import { useState, useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Home,
  Folder,
  FileText,
  CodeXml,
  Image as Picture,
  MessageCircle,
  Inbox,
  Users,
  Settings,
  Search,
  Bell,
  CircleHelp,
  ChevronDown,
  ChevronRight,
  Check,
  CheckCircle2,
  Share,
  Play,
  Target,
  Calendar,
  Download,
  Copy,
  Sparkles,
  ArrowRight,
  Layers,
  Info,
  MoreHorizontal,
  Menu,
  X,
  Clock,
  Plus,
  Eye,
  Send,
  FileDown,
  MessageSquare,
  ArrowLeftRight,
  ShieldCheck,
} from 'lucide-react'
import { Brand, Button, Modal, CopyAction } from '../ui'
import type { User } from '../model'
import {
  version,
  section,
  plain,
  resolved,
  completed,
  priorities,
  lastStatus,
  type Entry,
  type Summary,
  type Snapshot,
  type RecordView,
} from './contract'
import { read, invite, revoke, packageBlob, download, extract, post } from './service'
import { compare, answer } from './document'
import { DocumentView } from './review'
import { ask, cloud, remoteAI } from '../api'
const size = (n: number) =>
  n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'
const when = (date: number) =>
  new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const info = (e: Entry) => when(e.time) + ' · ' + e.author
type Args = {
  r: RecordView
  user: User
  demo: boolean
  all: Summary[]
  list: Summary[]
  route: (id: string) => string
  reload: () => Promise<void>
  changed: boolean
}
function Popup({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  return (
    <Modal
      title={title}
      wide={!['Help', 'Share Handover', 'Project status', 'Team & access', 'Account'].includes(title)}
      close={close}
    >
      <div className="handover-dialog stack">{children}</div>
    </Modal>
  )
}
function TaskPanel({
  s,
  entries,
  mark,
}: {
  s: Snapshot
  entries: Entry[]
  mark: (id: string, title: string, done: boolean) => void
}) {
  return (
    <section className="stack">
      <h3>Build progress</h3>
      {s.tasks.map((t) => {
        const done = completed(entries, t.id)
        return (
          <label key={t.id} className="row">
            <input type="checkbox" checked={done} onChange={() => mark(t.id, t.title, !done)} />
            {t.title}
          </label>
        )
      })}
      {!s.tasks.length && <p>No deliverables were approved in this version.</p>}
    </section>
  )
}
export function Delivery({ r, user, demo, all, list, route, reload, changed }: Args) {
  const { snapshot: s, entries, mine } = r
  const [dialog, open] = useState(''),
    [menu, toggle] = useState(false),
    [busy, wait] = useState(''),
    [error, fail] = useState(''),
    [toast, say] = useState('')
  const [query, search] = useState(''),
    [email, address] = useState(''),
    [text, write] = useState(''),
    [kind, choose] = useState<Entry['kind']>('Question')
  const [priority, rank] = useState<Entry['priority']>('Medium'),
    [due, date] = useState(''),
    [thread, view] = useState(''),
    [subject, askFor] = useState(''),
    [response, reply] = useState('')
  const [prompt, editPrompt] = useState(section(s, 'Development prompt')),
    [prev, compareTo] = useState<Snapshot>(),
    [src, setSrc] = useState(''),
    [path, select] = useState('')
  const title = s.name + '-' + version(s)
  const status = lastStatus(entries),
    build = entries.filter((e) => e.kind === 'Progress').at(-1)?.text || 'Ready for Development'
  const estimate = entries.filter((e) => e.kind === 'Estimate').at(-1)?.text
  const done = s.tasks.filter((t) => completed(entries, t.id)).length
  const questions = entries.filter((e) => e.kind === 'Question'),
    requests = entries.filter((e) => e.kind === 'Asset request' || e.kind === 'Change')
  const pending = (a: Entry) => !resolved(entries, a.id)
  const item = entries.find((e) => e.id === thread)
  const shared = location.origin + '/shared/' + s.id
  const briefFile = s.files.find((f) => f.path === 'brief.pdf')!
  const previews = s.files.filter((f) => f.path.startsWith('previews/'))
  const others = list.filter((a) => a.id !== s.id)
  const initials = user.name
    .split(' ')
    .map((a) => a[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  const show = (name: string) => {
    fail('')
    toggle(false)
    open(name)
    write('')
    view('')
    rank('Medium')
    date('')
    if (name === 'Questions') choose('Question')
    if (name === 'Developer Requests') choose('Asset request')
    if (name === 'Messages') choose('Message')
  }
  const close = () => {
    open('')
    fail('')
    search('')
    setSrc('')
  }
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => say(''), 3400)
      return () => clearTimeout(t)
    }
  }, [toast])
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src)
    },
    [src],
  )
  async function run(label: string, fn: () => Promise<void>) {
    if (busy) return
    wait(label)
    fail('')
    try {
      await fn()
    } catch (e) {
      fail((e as Error).message || 'Please retry.')
    } finally {
      wait('')
    }
  }
  const send = (type: Entry['kind'], body: string, target = '', end = false) =>
    run('Saving…', async () => {
      await post(s.id, { kind: type, text: body, target, priority, due }, demo)
      await reload()
      write('')
      if (end) close()
      say('Saved to ' + version(s))
    })
  const getFile = (file?: Snapshot['files'][number]) =>
    run('Preparing download…', async () => {
      const blob = file ? await extract(r, demo, file.path) : await packageBlob(r, demo)
      download(
        blob,
        !file
          ? title + '.zip'
          : file.path === 'brief.pdf'
            ? title + '.pdf'
            : /^(references|assets)\//.test(file.path)
              ? file.name
              : file.path.split('/').pop()!,
      )
    })
  const preview = (file = previews[0]) => {
    if (!file) {
      show('Approved Brief')
      return
    }
    show('Approved Preview')
    select(file.path)
    setSrc('')
    void run('Loading preview…', async () => {
      const blob = await extract(r, demo, file.path)
      setSrc(URL.createObjectURL(new Blob([blob], { type: 'image/jpeg' })))
    })
  }
  const comparison = (id: string) =>
    run('Comparing…', async () => {
      const previous = await read(id, demo)
      if (previous.snapshot.project !== s.project) throw Error('Choose another release of this project.')
      compareTo(previous.snapshot)
      show('Compare versions')
    })
  const share = () => show('Share Handover')
  const threadView = (a: Entry) => {
    show(a.kind)
    view(a.id)
  }
  const start = () => send('Progress', 'In Progress', '', true)
  const history = (full = false) => (
    <div className="hv-history">
      {list.slice(0, full ? undefined : 4).map((v) => (
        <div key={v.id} className={v.id === s.id ? 'selected' : ''}>
          <Link to={route(v.id)} onClick={close}>
            <b>{version(v)}</b>
            <span>
              {v.id === s.id ? 'Approved — Final handover version' : 'Approved handover'}
              <small>
                {when(v.date)},{' '}
                {new Date(v.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} ·
                by {v.author}
              </small>
            </span>
          </Link>
          {v.id === s.id ? (
            <span className="hv-badge">Viewing</span>
          ) : (
            <button className="hv-link" onClick={() => comparison(v.id)}>
              Compare
            </button>
          )}
        </div>
      ))}
    </div>
  )
  const taskList = (
    <TaskPanel
      s={s}
      entries={entries}
      mark={(id, title, done) => send(done ? 'Complete' : 'Undo completion', title, id)}
    />
  )
  const rows = (data: Entry[], full = false, req = false) => (
    <div className="hv-rows">
      {data
        .filter((a) => full || pending(a))
        .slice(0, full ? undefined : req ? 3 : 2)
        .map((a) => (
          <div key={a.id}>
            {req ? (
              <input
                aria-label={'Resolve ' + a.text}
                type="checkbox"
                checked={!pending(a)}
                onChange={() => send(pending(a) ? 'Resolve' : 'Reopen', a.text, a.id)}
              />
            ) : (
              <span className="hv-badge blue">{a.kind === 'Question' ? 'Scope' : a.kind}</span>
            )}
            <button onClick={() => threadView(a)}>
              {a.text}
              {(!req || full) && (
                <small>
                  {info(a)}
                  {!pending(a) ? ' · Resolved' : ''}
                </small>
              )}
            </button>
            {req ? (
              <>
                <span className={'hv-badge ' + a.priority}>{a.priority}</span>
                <small>{a.due ? 'Due ' + a.due : 'No date'}</small>
              </>
            ) : (
              <button title="View conversation" onClick={() => threadView(a)}>
                <MoreHorizontal />
              </button>
            )}
          </div>
        ))}
    </div>
  )
  const nav = [
    ['Dashboard', Home],
    ['Projects', Folder],
    ['Briefs', FileText],
    ['Developer Handover', CodeXml],
    ['Assets', Picture],
    ['Questions', MessageCircle],
    ['Requests', Inbox],
    ['Team', Users],
    ['Settings', Settings],
  ] as const
  const home = demo ? '/' : '/workspace'
  const searchItems = [
    ...s.sections.map((a) => ({
      title: a.heading,
      detail: a.body,
      dest: a.heading === 'Development prompt' ? 'AI Development Prompt' : 'Approved Brief',
    })),
    ...s.files.map((a) => ({ title: a.name, detail: a.path, dest: 'Assets' })),
    ...entries.map((a) => ({ title: a.text, detail: a.author, dest: 'Messages' })),
  ]
  const groups = dialog === 'Questions' ? questions : requests
  const compareData =
    prev && others.some((item) => item.id === prev.id)
      ? prev.version < s.version
        ? compare(prev, s)
        : compare(s, prev)
      : undefined
  const promptRow = (
    <div className="row hv-wrap">
      <CopyAction value={prompt} label="Copy prompt" />
      <Button variant="outline" onClick={() => editPrompt(section(s, 'Development prompt'))}>
        Restore approved text
      </Button>
      <Button onClick={() => download(new Blob([prompt]), title + '-prompt.txt')}>
        Save personal copy
      </Button>
    </div>
  )
  const actions = (
    <div className="row hv-wrap">
      <Button variant="outline" onClick={() => show('Messages')}>
        <MessageSquare />
        Messages
      </Button>
      <Button variant="outline" onClick={() => show('Ask BR')}>
        <Sparkles />
        Ask BR
      </Button>
      <Button variant="outline" onClick={() => show('Project status')}>
        Update progress
      </Button>
    </div>
  )
  return (
    <div className="handover">
      <header className="hv-head">
        <button className="hv-toggle" title="Menu" onClick={() => toggle(!menu)}>
          {menu ? <X /> : <Menu />}
        </button>
        <Brand />
        <button className="hv-search" onClick={() => show('Search')}>
          <Search />
          <span>Search projects, briefs, assets, or requests...</span>
        </button>
        <button
          title="Activity"
          className={entries.length ? 'hv-bell' : ''}
          onClick={() => show('Messages')}
        >
          <Bell />
        </button>
        <button title="Help" onClick={() => show('Help')}>
          <CircleHelp />
        </button>
        <button className="hv-person" onClick={() => show('Account')}>
          <span>{initials}</span>
          <b>
            {user.name}
            <small>{demo ? 'Temporary demo' : mine ? 'Project Owner' : 'Developer'}</small>
          </b>
          <ChevronDown />
        </button>
      </header>
      <aside className={'hv-side ' + (menu ? 'open' : '')}>
        {nav.map(([name, I], i) =>
          i < 2 ? (
            <Link key={name} to={i === 1 && mine ? '#discover' : home}>
              <I />
              {name}
            </Link>
          ) : (
            <button
              key={name}
              className={i === 3 ? 'active' : ''}
              onClick={() => {
                if (i === 3) {
                  toggle(false)
                  window.scrollTo(0, 0)
                } else
                  show(
                    [
                      '',
                      '',
                      'Approved Brief',
                      '',
                      'Assets',
                      'Questions',
                      'Developer Requests',
                      'Team & access',
                      'Settings',
                    ][i],
                  )
              }}
            >
              <I />
              {name}
            </button>
          ),
        )}
        <div className="hv-extra">
          <button onClick={() => show('Ask BR')}>
            <Sparkles />
            Ask BR
          </button>
          <button onClick={() => show('Messages')}>
            <MessageSquare />
            Messages
          </button>
          {mine && (
            <Link to="#review">
              <FileText />
              Review draft
            </Link>
          )}
        </div>
      </aside>
      <main className="hv-main">
        <div className="hv-crumb">
          <Link to={home}>Projects</Link>
          <ChevronRight />
          {mine ? <Link to="#discover">{s.name}</Link> : s.name}
          <ChevronRight />
          <b>Developer Handover</b>
        </div>
        <div className="hv-title">
          <div>
            <h1>Developer Handover</h1>
            <p>Finalised brief, assets and AI development prompt for the build team.</p>
          </div>
          <span className="hv-ready">
            <Check />
            {build}
          </span>
          {mine ? (
            <Button variant="outline" onClick={share}>
              <Share />
              Share Handover
            </Button>
          ) : (
            <Button variant="outline" onClick={() => show('Messages')}>
              <MessageCircle />
              Respond
            </Button>
          )}
          {!mine && lastStatus(entries, r.user) === 'Invited' ? (
            <Button onClick={() => send('Accept', 'Project accepted')}>
              <Check />
              Accept Project
            </Button>
          ) : build === 'Ready for Development' ? (
            <Button onClick={start}>
              <Play />
              Mark as In Progress
            </Button>
          ) : (
            <Button onClick={() => show('Project status')}>
              <Clock />
              Update Progress
            </Button>
          )}
        </div>
        {changed && (
          <p className="hv-alert">
            Showing frozen {version(s)}. Later edits are private.{' '}
            <Link to="#review">Review current draft →</Link>
          </p>
        )}
        {!dialog && error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <section className="hv-hero hv-panel">
          <button className="hv-cover" onClick={() => preview()} title="View approved preview">
            {s.thumb ? (
              <div>
                <img src={s.thumb} alt={s.name} />
              </div>
            ) : (
              <FileText />
            )}
          </button>
          <div className="hv-about">
            <h2>{s.name}</h2>
            <p>{s.summary}</p>
            <div className="hv-meta">
              <div>
                <Target />
                <span>
                  <small>Project Type</small>
                  {s.category}
                </span>
              </div>
              <div>
                <Calendar />
                <span>
                  <small>Target Launch</small>
                  {section(s, 'Target launch')}
                </span>
              </div>
              <button onClick={() => show('Team & access')}>
                <Users />
                <span>
                  <small>Stakeholders</small>
                  {mine
                    ? [s.author, ...r.grants.map((g) => g.name)].join(', ')
                    : s.author + ', ' + user.name}
                </span>
              </button>
            </div>
          </div>
          <div className="hv-completion">
            <button onClick={() => show('Project status')}>
              Handover Completion <Info />
            </button>
            <div className="row">
              <i />
              <b>100%</b>
            </div>
            {['Brief approved', 'Assets packaged', 'Dev prompt generated'].map((a) => (
              <span key={a}>
                <CheckCircle2 />
                {a}
              </span>
            ))}
          </div>
        </section>
        <div className="hv-cards">
          <section className="hv-panel">
            <FileText />
            <span className="hv-badge">
              <Check /> Approved
            </span>
            <h3>Approved Brief ({version(s)})</h3>
            <p>Final, signed-off brief for development.</p>
            <button className="hv-link" onClick={() => show('Approved Brief')}>
              View brief <ArrowRight />
            </button>
          </section>
          <section className="hv-panel">
            <FileDown />
            <h3>Download Brief (PDF)</h3>
            <p>Shareable, print-ready version.</p>
            <small>{size(briefFile?.size || 0)}</small>
            <Button variant="outline" disabled={!!busy} onClick={() => getFile(briefFile)}>
              <Download />
              Download PDF
            </Button>
          </section>
          <section className="hv-panel">
            <Layers />
            <h3>Asset Package</h3>
            <p>Design files, images, icons and other build assets.</p>
            <button className="hv-meta-link" onClick={() => show('Assets')}>
              <Folder /> {s.files.length} files ({size(s.bytes)})
            </button>
            <Button variant="outline" disabled={!!busy} onClick={() => getFile()}>
              <Download />
              Download Assets
            </Button>
          </section>
          <section className="hv-panel">
            <Sparkles />
            <span className="hv-badge purple">BR Generated</span>
            <h3>AI Development Prompt</h3>
            <p>Structured build prompt for your development team or AI coding tools.</p>
            <Button variant="outline" onClick={() => show('AI Development Prompt')}>
              <Copy />
              View &amp; Copy Prompt
            </Button>
          </section>
        </div>
        <div className="hv-pair">
          <section className="hv-panel">
            <h3>Project Status</h3>
            <button className="hv-status" onClick={() => show('Project status')}>
              <span className="hv-ring">
                <b>100%</b>Handover
                <br />
                Complete
              </span>
              <span>
                {[
                  'Brief finalised',
                  'Owner approved',
                  'Assets prepared',
                  'Dev prompt generated',
                  'Ready for development',
                ].map((a) => (
                  <span key={a}>
                    <CheckCircle2 />
                    {a}
                  </span>
                ))}
              </span>
            </button>
          </section>
          <section className="hv-panel">
            <div className="row between">
              <h3>Change History</h3>
              <button className="hv-link" onClick={() => show('Change History')}>
                View All <ArrowRight />
              </button>
            </div>
            {history()}
            {list.length === 1 && (
              <div className="hv-hint">
                <ShieldCheck />
                <span>
                  Only this approval is visible here.{' '}
                  {mine
                    ? 'Approve a new version to compare changes.'
                    : 'New versions appear when the owner shares them.'}
                </span>
              </div>
            )}
          </section>
          <section className="hv-panel">
            <div className="row between">
              <h3>
                <MessageCircle />
                Pending Questions ({questions.filter(pending).length})
              </h3>
              <button className="hv-link" onClick={() => show('Questions')}>
                View All <ArrowRight />
              </button>
            </div>
            {rows(questions)}
            {!questions.some(pending) && <p>No unanswered team questions.</p>}
            <button className="hv-link" onClick={() => show('Questions')}>
              <Plus />
              Ask a question
            </button>
          </section>
          <section className="hv-panel">
            <div className="row between">
              <h3>
                <CodeXml />
                Developer Requests ({requests.filter(pending).length})
              </h3>
              <button className="hv-link" onClick={() => show('Developer Requests')}>
                View All <ArrowRight />
              </button>
            </div>
            {rows(requests, false, true)}
            {!requests.some(pending) && <p>No pending asset or change requests.</p>}
            <button className="hv-link" onClick={() => show('Developer Requests')}>
              <Plus />
              Request assets or suggest a change
            </button>
          </section>
        </div>
        <div className="hv-panel hv-bottom">
          <div>
            <h3>
              Build progress · {done} of {s.tasks.length} complete
            </h3>
            <p>
              {estimate ? 'Estimated delivery · ' + estimate : 'Delivery estimate pending'} ·{' '}
              {mine && !r.grants.length ? 'Private version' : status}
            </p>
          </div>
          {actions}
        </div>
      </main>
      {(busy || toast) && !dialog && (
        <div className="hv-toast" role="status">
          {busy || toast}
        </div>
      )}
      {dialog && (
        <Popup title={dialog} close={close}>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {busy && <small role="status">{busy}</small>}
          {dialog === 'Approved Brief' && (
            <>
              <div className="row hv-wrap">
                <CopyAction value={plain(s)} label="Copy brief" />
                {!!previews.length && (
                  <Button variant="outline" onClick={() => preview()}>
                    <Eye />
                    View approved preview
                  </Button>
                )}
                {mine && (
                  <Button asChild>
                    <Link to="#review">Edit private draft</Link>
                  </Button>
                )}
              </div>
              <DocumentView s={s} />
            </>
          )}
          {dialog === 'Approved Preview' && (
            <>
              <select
                aria-label="Choose preview"
                value={path}
                disabled={!!busy}
                onChange={(e) => preview(previews.find((f) => f.path === e.target.value))}
              >
                {previews.map((f) => (
                  <option key={f.path} value={f.path}>
                    {f.name}
                  </option>
                ))}
              </select>
              {src && <img className="hv-page-shot" src={src} alt="Approved website" />}
            </>
          )}
          {dialog === 'AI Development Prompt' && (
            <>
              <p>
                Personal editing copy of {version(s)}. Changes here do not affect the signed-off package.
              </p>
              {promptRow}
              <textarea
                aria-label="Development prompt"
                rows={17}
                value={prompt}
                onChange={(e) => editPrompt(e.target.value)}
              />
            </>
          )}
          {dialog === 'Assets' && (
            <>
              <Button onClick={() => getFile()}>
                <Download />
                Download Assets
              </Button>
              {s.files.map((f) => (
                <div className="row between" key={f.path}>
                  <span>
                    {f.name}
                    <small>
                      {f.path} · {size(f.size)}
                    </small>
                  </span>
                  {f.path.startsWith('previews/') && (
                    <button className="hv-link" onClick={() => preview(f)}>
                      Preview
                    </button>
                  )}
                  <button aria-label={'Download ' + f.name} onClick={() => getFile(f)}>
                    <Download />
                  </button>
                </div>
              ))}
            </>
          )}
          {dialog === 'Share Handover' || dialog === 'Team & access' ? (
            <>
              <h3>
                {s.name} · {version(s)}
              </h3>
              <p>
                Approved by {s.author}. Access includes this release, its archive and the team
                discussion. Later versions are private until shared.
              </p>
              {demo ? (
                <p>
                  This demo stays in memory.{' '}
                  <Link className="link" to="/signup">
                    Create a workspace to share projects
                  </Link>
                </p>
              ) : mine ? (
                <>
                  <form
                    className="stack"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void run('Granting access…', async () => {
                        await invite(s.id, email)
                        await reload()
                        address('')
                        say('Access granted')
                      })
                    }}
                  >
                    <label>
                      Developer email
                      <input
                        required
                        type="email"
                        placeholder="developer@example.com"
                        value={email}
                        onChange={(e) => address(e.target.value)}
                      />
                    </label>
                    <Button disabled={!!busy} type="submit">
                      Invite developer
                    </Button>
                    <small>
                      Use a registered account. The invitation appears in Shared with Me. No email is
                      sent.
                    </small>
                  </form>
                  {r.grants.map((g) => (
                    <div className="row between" key={g.id}>
                      <div>
                        {g.name}
                        <small>
                          {g.email} · {lastStatus(entries, g.id)}
                        </small>
                      </div>
                      <button
                        className="hv-link"
                        onClick={() => {
                          if (
                            confirm(
                              'Revoke access to ' +
                                version(s) +
                                ' for ' +
                                g.email +
                                '? Already downloaded copies cannot be recalled.',
                            )
                          )
                            void run('Revoking…', async () => {
                              await revoke(s.id, g.id)
                              await reload()
                            })
                        }}
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                  <CopyAction value={shared} label="Copy private link" />
                  <small>
                    The link requires a granted account. Revoking access blocks future requests. Files
                    already downloaded cannot be recalled.
                  </small>
                </>
              ) : (
                <p>
                  You can review this version and participate in its discussion. Only the owner can
                  change access.
                </p>
              )}
            </>
          ) : null}
          {dialog === 'Change History' && (
            <>
              {history(true)}
              {!!others.length && (
                <Button onClick={() => comparison(others[0].id)}>
                  <ArrowLeftRight />
                  Compare versions
                </Button>
              )}
            </>
          )}
          {dialog === 'Compare versions' && prev && (
            <>
              <div className="row">
                <b>{version(s)}</b>
                <ArrowLeftRight />
                <select
                  aria-label="Compare with"
                  value={prev.id}
                  onChange={(e) => comparison(e.target.value)}
                >
                  {others.map((a) => (
                    <option key={a.id} value={a.id}>
                      {version(a)}
                    </option>
                  ))}
                </select>
              </div>
              <p>Changes from the older approval to the newer one.</p>
              {!compareData ? (
                <p>This version is no longer available.</p>
              ) : (
                !compareData.length && <p>No changes to the brief fields.</p>
              )}
              {compareData?.map((a) => (
                <section key={a.heading}>
                  <h3>
                    {a.heading}{' '}
                    <small>
                      {a.added.length && a.removed.length
                        ? 'Modified'
                        : a.added.length
                          ? 'Added'
                          : 'Removed'}
                    </small>
                    {a.risk && <small>Possible scope increase</small>}
                  </h3>
                  {a.removed.map((line, i) => (
                    <p key={i} className="hv-removed">
                      − {line}
                    </p>
                  ))}
                  {a.added.map((line, i) => (
                    <p key={'add' + i} className="hv-added">
                      + {line}
                    </p>
                  ))}
                </section>
              ))}
            </>
          )}
          {dialog === 'Project status' && (
            <>
              <p>
                Handover is complete when the approved brief, package and prompt are ready. Build
                progress and unresolved questions are tracked separately.
              </p>
              {taskList}
              <div className="row hv-wrap">
                {['In Progress', 'Blocked', 'In Review', 'Completed'].map((a) => (
                  <Button
                    variant={build === a ? 'default' : 'outline'}
                    key={a}
                    onClick={() => send('Progress', a)}
                  >
                    {a}
                  </Button>
                ))}
              </div>
              <label>
                Estimated delivery
                <input
                  value={text}
                  placeholder={estimate || 'Date or delivery window'}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <Button disabled={!text.trim()} onClick={() => send('Estimate', text)}>
                Save estimate
              </Button>
            </>
          )}
          {(dialog === 'Messages' ||
            dialog === 'Questions' ||
            dialog === 'Developer Requests' ||
            item) && (
            <>
              <small>
                Discussion for {version(s)} · Visible to everyone with access to this version
              </small>
              {item ? (
                <>
                  <h3>{item.text}</h3>
                  <small>{info(item)}</small>
                  {entries
                    .filter((e) => e.target === item.id && e.kind === 'Reply')
                    .map((a) => (
                      <p key={a.id}>
                        {a.text}
                        <small>{info(a)}</small>
                      </p>
                    ))}
                  <Button
                    variant="outline"
                    onClick={() => send(pending(item) ? 'Resolve' : 'Reopen', item.text, item.id)}
                  >
                    {pending(item) ? 'Mark resolved' : 'Reopen'}
                  </Button>
                </>
              ) : dialog === 'Messages' ? (
                <>
                  {!mine && (
                    <div className="row">
                      <Button onClick={() => send('Accept', 'Project accepted')}>Accept Project</Button>
                      <Button variant="outline" onClick={() => send('Decline', 'Project declined')}>
                        Decline
                      </Button>
                    </div>
                  )}
                  <div className="hv-chat">
                    {entries.map((a) => (
                      <p key={a.id}>
                        <small>
                          {a.kind} · {info(a)}
                        </small>
                        {a.text}
                      </p>
                    ))}
                    {!entries.length && <p>No activity yet.</p>}
                  </div>
                </>
              ) : (
                rows(groups, true, dialog === 'Developer Requests')
              )}
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (text.trim()) void send(item ? 'Reply' : kind, text, item?.id)
                }}
              >
                {dialog === 'Developer Requests' && (
                  <div className="row hv-wrap">
                    <select
                      aria-label="Request type"
                      value={kind}
                      onChange={(e) => choose(e.target.value as Entry['kind'])}
                    >
                      <option>Asset request</option>
                      <option>Change</option>
                    </select>
                    <select
                      aria-label="Priority"
                      value={priority}
                      onChange={(e) => rank(e.target.value as Entry['priority'])}
                    >
                      {priorities.map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                    <input
                      type="date"
                      aria-label="Due date"
                      value={due}
                      onChange={(e) => date(e.target.value)}
                    />
                  </div>
                )}
                <textarea
                  aria-label="Your message"
                  rows={3}
                  required
                  maxLength={2000}
                  placeholder={
                    item
                      ? 'Reply to this thread…'
                      : dialog === 'Questions'
                        ? 'What needs clarification?'
                        : 'Write a message…'
                  }
                  value={text}
                  onChange={(e) => write(e.target.value)}
                />
                <Button disabled={!!busy || !text.trim()}>
                  <Send />
                  {item
                    ? 'Reply'
                    : dialog === 'Questions'
                      ? 'Send question'
                      : dialog === 'Developer Requests'
                        ? 'Send request'
                        : 'Send message'}
                </Button>
              </form>
            </>
          )}
          {dialog === 'Ask BR' && (
            <>
              <p>
                BR searches the approved brief for {version(s)} only. Private drafts and other versions
                are unavailable here.
              </p>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  void run('Checking access…', async () => {
                    const fresh = await read(s.id, demo)
                    reply(answer(fresh.snapshot, subject))
                  })
                }}
              >
                <input
                  required
                  maxLength={380}
                  placeholder="Which theme was approved?"
                  value={subject}
                  onChange={(e) => {
                    askFor(e.target.value)
                    reply('')
                  }}
                />
                <Button>
                  <Sparkles />
                  Ask BR
                </Button>
              </form>
              {response && (
                <>
                  <p className="hv-answer">{response}</p>
                  {!demo && !response.startsWith('Clarification') && (
                    <button
                      className="hv-link"
                      onClick={() =>
                        void run('Checking evidence…', async () => {
                          if (
                            cloud &&
                            !confirm(
                              'Send these approved excerpts and your question? This uses ' +
                                remoteAI +
                                '.',
                            )
                          )
                            return
                          const fresh = await read(s.id)
                          const request = answer(fresh.snapshot, subject).slice(0, 7500)
                          const data = await ask({
                            request,
                            answers: '',
                            focus:
                              'Find exact evidence for this question, returning only relevant verbatim excerpts in evidence. ' +
                              subject,
                          })
                          await read(s.id)
                          if (data.evidence.length) reply(data.evidence.join('\n'))
                          else
                            throw Error('No additional evidence. BR kept the matching brief sections.')
                        })
                      }
                    >
                      Find exact quotes with the AI model
                    </button>
                  )}
                  <button
                    className="hv-link"
                    onClick={() => {
                      show('Questions')
                      write(subject)
                    }}
                  >
                    Ask for clarification <ArrowRight />
                  </button>
                </>
              )}
            </>
          )}
          {dialog === 'Search' && (
            <>
              <input
                aria-label="Search handovers"
                placeholder="Search this handover"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {all
                .filter((a) => a.name.toLowerCase().includes(query.toLowerCase()))
                .map((a) => (
                  <Link
                    key={a.id}
                    onClick={close}
                    to={a.mine ? '/projects/' + a.project + '#handover/' + a.id : '/shared/' + a.id}
                  >
                    {a.name} · {version(a)}
                  </Link>
                ))}
              {searchItems
                .filter((a) => (a.title + ' ' + a.detail).toLowerCase().includes(query.toLowerCase()))
                .slice(0, 30)
                .map((a, i) => (
                  <button className="hv-link" key={i} onClick={() => show(a.dest)}>
                    {a.title}
                    <ArrowRight />
                  </button>
                ))}
            </>
          )}
          {dialog === 'Settings' && (
            <>
              {mine && <Link to="#review">Edit private draft</Link>}
              <button className="hv-link" onClick={() => show('Team & access')}>
                Manage access
              </button>
              <button className="hv-link" onClick={() => show('Project status')}>
                Progress and estimate
              </button>
            </>
          )}
          {dialog === 'Account' && (
            <>
              <b>{user.name}</b>
              <p>{user.demo ? 'Temporary demo workspace' : user.email}</p>
              <Link className="link" to={home}>
                Return to dashboard
              </Link>
            </>
          )}
          {dialog === 'Help' && (
            <>
              <p>
                View the approved brief, open page previews or download this version. Use Questions for
                clarification, Requests for assets or changes and Project Status for estimates and
                deliverables.
              </p>
              {actions}
            </>
          )}
        </Popup>
      )}
    </div>
  )
}
