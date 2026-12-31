import { lazy, useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  House,
  Folder,
  FileText,
  LayoutGrid,
  LogOut,
  Menu,
  UserRound,
  ChevronDown,
  Bell,
  Search,
  Sparkles,
  ArrowRight,
  Monitor,
  TabletSmartphone,
  ChartColumn,
  ShoppingCart,
  CalendarCheck,
  GraduationCap,
  Shapes,
  Plus,
  MessageSquare,
  Layers,
  CodeXml,
  Palette,
  Check,
  MoreHorizontal,
  FolderArchive,
  BookOpen,
  ShieldCheck,
  HeartPulse,
  Ticket,
  Utensils,
  Plane,
  ArrowUpRight,
  type LucideIcon,
} from 'lucide-react'
import { Brand, Button, Modal } from './ui'
import { readiness, modes, uid, unresolved, type Mode, type Project, type User } from './model'
import { discover, detect } from './discovery'
import { Processing, processingDelay } from './processing'
import { ask, analyse, browserDemo, cloud, useProjects, change, flush, remove, remoteAI } from './api'
const categories: [string, LucideIcon, string][] = [
  ['Website', Monitor, '#6438ea'],
  ['Web App', LayoutGrid, '#7844b0'],
  ['Mobile App', TabletSmartphone, '#8930e4'],
  ['Dashboard', ChartColumn, '#8444ab'],
  ['E-Commerce', ShoppingCart, '#de5422'],
  ['Booking System', CalendarCheck, '#0ca66e'],
  ['Learning', GraduationCap, '#2861e8'],
  ['Other', Shapes, '#5d5d91'],
  ['Events', Ticket, '#ca3982'],
  ['Portfolio', UserRound, '#6538d6'],
  ['Healthcare', HeartPulse, '#138ea8'],
  ['Travel', Plane, '#5624c9'],
  ['Restaurant', Utensils, '#c46622'],
]
const templates = [
  [
    'E-Commerce Website',
    'Online store, payments, orders and admin panel',
    'I want a modern e-commerce website with online payments, product listings, order tracking and an admin panel.',
    'E-Commerce',
  ],
  [
    'Portfolio Website',
    'Showcase your work, skills and contact details',
    'I need a portfolio website to showcase my work with a project gallery, skills and a contact form.',
    'Portfolio',
  ],
  [
    'Hospital Website',
    'Doctors, appointments, services and patient info',
    'Build a mobile-friendly hospital website with doctor profiles, appointment booking and services.',
    'Healthcare',
  ],
  [
    'Learning Platform',
    'Courses, lessons, progress and certificates',
    'We need a learning platform with courses, lessons, progress tracking and certificates.',
    'Learning',
  ],
]
const tools = [
  ['Improve my project idea', MessageSquare],
  ['Suggest required features', Layers],
  ['Recommend design styles', Monitor],
  ['Suggest technical setup', CodeXml],
] as const
const workflow = [
  ['Discover', 'Paste your idea and get clear questions', Search],
  ['Design', 'Choose and customise your website design', Palette],
  ['Technical', 'Define features and system behaviour', CodeXml],
  ['Finalise', 'Get your brief and share with developers', FileText],
] as const
const Inbox = lazy(() => import('./handover').then((m) => ({ default: m.Inbox })))
function categoryInfo(name: string) {
  return categories.find((c) => c[0] === name) || categories[7]
}
function ProjectRow({ p, manage }: { p: Project; manage?: (p: Project) => void }) {
  const [, Icon, color] = categoryInfo(p.category)
  return (
    <div className="project-row">
      <Link to={'/projects/' + p.id}>
        <span className="tile" style={{ color, background: color + '12' }}>
          <Icon />
        </span>
        <span>
          <b>{p.name}</b>
          <small>
            {new Date(p.updated).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}{' '}
            · {readiness(p)}% clear
          </small>
        </span>
        <span className="tag">{p.archived ? 'Archived' : readiness(p) === 100 ? 'Ready' : 'Draft'}</span>
      </Link>
      {manage && (
        <button className="icon" aria-label={'Manage ' + p.name} onClick={() => manage(p)}>
          <MoreHorizontal />
        </button>
      )}
    </div>
  )
}
export function Dashboard({ user, exit }: { user: User; exit: () => Promise<void> }) {
  const nav = useNavigate(),
    input = useRef<HTMLTextAreaElement>(null)
  const projects = useProjects((s) => s.projects)
    .slice()
    .sort((a, b) => b.updated - a.updated)
  const [page, setPage] = useState(user.role === 'Developer' ? 'Developer Workspace' : 'Discover'),
    [menu, setMenu] = useState(false),
    [dialog, setDialog] = useState(''),
    [request, setRequest] = useState(''),
    [cat, setCat] = useState(''),
    [mode, setMode] = useState<Mode>('BR Assisted'),
    [all, setAll] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState(''),
    [query, setQuery] = useState(''),
    [selected, select] = useState<Project>(),
    [name, setName] = useState('')
  const current = projects.filter((p) => !p.archived)
  function show(next: string) {
    setPage(next)
    setMenu(false)
    setQuery('')
    setDialog('')
    setError('')
    window.scrollTo(0, 0)
  }
  function start(text = '', category = '') {
    show('Discover')
    setRequest(text)
    setCat(category)
    setTimeout(() => input.current?.focus(), 50)
  }
  const [processing, processRequest] = useState(false)
  async function save(p: Project, open = false) {
    if (busy) return
    const delay = open ? processingDelay() : null
    if (open) processRequest(true)
    setBusy(true)
    setError('')
    try {
      change(p)
      await flush()
      setDialog('')
      if (open) {
        void analyse(p)
        await delay
        if (input.current?.isConnected) nav('/projects/' + p.id)
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      processRequest(false)
      setBusy(false)
    }
  }
  const templateGrid = (
    <div className="template-grid">
      {templates.map(([title, description, text, key], i) => {
        const [, Icon, color] = categoryInfo(key)
        return (
          <button className="panel" key={title} onClick={() => start(text, key)}>
            <div className={'thumb t' + i} />
            <div className="row">
              <Icon style={{ color }} />
              <div>
                <b>{title}</b>
                <p>{description}</p>
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
  const pending = current.filter((p) => unresolved(p).length)
  const projectList = (page === 'Archive' ? projects.filter((p) => p.archived) : current).filter((p) =>
    (p.name + ' ' + p.request + ' ' + p.category).toLowerCase().includes(query.toLowerCase()),
  )
  const manage = (p: Project) => {
    select(p)
    setName(p.name)
    setDialog('Manage project')
  }
  return (
    <div className="dashboard">
      {processing && <Processing />}
      {menu && <button className="veil mobile" aria-label="Close menu" onClick={() => setMenu(false)} />}
      <aside className={'side ' + (menu ? 'visible' : '')}>
        <Brand />
        {(
          [
            ['Discover', House],
            ['My Projects', Folder],
            ['My Handovers', FileText],
            ['Shared with Me', UserRound],
            ['Developer Workspace', LayoutGrid],
            ['Templates', Layers],
            ['Design Library', Palette],
            ['Archive', FolderArchive],
            ['Knowledge Hub', BookOpen],
          ] as const
        ).map(([label, Icon]) => (
          <button key={label} className={page === label ? 'active' : ''} onClick={() => show(label)}>
            <Icon />
            {label}
          </button>
        ))}
        <div className="panel privacy">
          <b className="row">
            <ShieldCheck />
            Private workspace
          </b>
          <p>
            {current.length} active project{current.length === 1 ? '' : 's'}
          </p>
          <Button onClick={() => start()}>
            <Plus />
            New Project
          </Button>
        </div>
      </aside>
      <div className="desk">
        <header className="row between">
          <div className="row">
            <button className="icon mobile" onClick={() => setMenu(true)} aria-label="Navigation">
              <Menu />
            </button>
            <span className="tile">
              <Search />
            </span>
            <h2>{page}</h2>
          </div>
          <div className="row">
            <button
              className="icon notify"
              aria-label="Notifications"
              onClick={() => setDialog('Pending decisions')}
            >
              <Bell />
              {!!pending.length && <i />}
            </button>
            <button className="row user" onClick={() => setDialog('My account')}>
              <span className="avatar">{user.name[0].toUpperCase()}</span>
              <span>
                <b>{user.name}</b>
                <small>{user.role} Workspace</small>
              </span>
              <ChevronDown />
            </button>
          </div>
        </header>
        {page === 'Discover' ? (
          <div className="columns">
            <main>
              <section className="idea">
                <div className="br-art" aria-hidden="true">
                  <div />
                  <b>BR</b>
                  <Sparkles />
                </div>
                <h1>
                  Turn your idea into a <em>clear project plan</em>
                </h1>
                <p>
                  {browserDemo()
                    ? 'Temporary demo · Drafts stay in this tab. Export before closing. Uploads reset on reload.'
                    : 'Paste your project request, choose a template, or get BR’s suggestions to start.'}
                </p>
                <form
                  data-br={mode !== 'Manual'}
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!request.trim()) {
                      setError('Enter a project request first.')
                      input.current?.focus()
                      return
                    }
                    if (
                      mode !== 'Manual' &&
                      cloud &&
                      !window.confirm(
                        'Send this request for an extra question? This uses ' +
                          remoteAI +
                          '. Cancel to continue with guided questions only.',
                      )
                    ) {
                      setMode('Manual')
                      void save(discover(request, 'Manual', cat || detect(request)), true)
                      return
                    }
                    void save(discover(request, mode, cat || detect(request)), true)
                  }}
                >
                  <Sparkles />
                  <textarea
                    ref={input}
                    aria-label="Project request"
                    rows={2}
                    maxLength={8000}
                    value={request}
                    onChange={(e) => {
                      setRequest(e.target.value)
                      setError('')
                    }}
                    placeholder="e.g. Build a modern e-commerce website with online payments…"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey))
                        e.currentTarget.form?.requestSubmit()
                    }}
                  />
                  <Button disabled={busy}>
                    {busy ? 'Saving…' : mode === 'Manual' ? 'Start Discovery' : 'Analyse with BR'}{' '}
                    <ArrowRight />
                  </Button>
                </form>
                {error && (
                  <p role="alert" className="error">
                    {error}
                  </p>
                )}
                <div className="hints row between">
                  <span>
                    <Check />
                    Find missing requirements
                  </span>
                  <span>
                    <Check />
                    Get the right questions
                  </span>
                  <select
                    aria-label="Assistance mode"
                    value={mode}
                    onChange={(e) => setMode(e.target.value as Mode)}
                  >
                    {modes.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </section>
              <div className="dash-body">
                <div className="row between">
                  <h2>Choose a Project Category</h2>
                  <button className="link" onClick={() => setAll(!all)}>
                    {all ? 'Show Less' : 'View All'} <ArrowRight />
                  </button>
                </div>
                <div className="categories">
                  {categories.slice(0, all ? categories.length : 8).map(([label, Icon, color]) => (
                    <button
                      className={
                        'panel ' +
                        ((cat || detect(request)) === label && (cat || request) ? 'selected' : '')
                      }
                      aria-pressed={cat === label}
                      key={label}
                      onClick={() => {
                        setCat(cat === label ? '' : label)
                        input.current?.focus()
                      }}
                    >
                      <Icon style={{ color }} />
                      {label}
                    </button>
                  ))}
                </div>
                <h2>How BriefReady Works</h2>
                <div className="flow">
                  {workflow.map(([title, line, Icon], i) => (
                    <div key={title}>
                      <span className="tile">
                        <Icon />
                      </span>
                      <div>
                        <b>
                          <span>{i + 1}</span>
                          {title}
                        </b>
                        <p>{line}</p>
                      </div>
                      {i < 3 && <ArrowRight />}
                    </div>
                  ))}
                </div>
                <div className="row between">
                  <h2>Project Ideas for You</h2>
                  <button className="link" onClick={() => show('Templates')}>
                    View Templates <ArrowRight />
                  </button>
                </div>
                {templateGrid}
              </div>
            </main>
            <aside className="rail">
              <section className="panel">
                <div>
                  <h2 className="row">
                    <Sparkles /> BR Project Assistant
                  </h2>
                  <p>Get quick suggestions for your project.</p>
                  {tools.map(([title, Icon]) => (
                    <button
                      key={title}
                      className="row"
                      onClick={() => {
                        setDialog(title)
                        setResult('')
                      }}
                    >
                      <Icon />
                      {title}
                    </button>
                  ))}
                </div>
              </section>
              <section className="panel">
                <div className="row between">
                  <h2>Recent Projects</h2>
                  <button className="link" onClick={() => show('My Projects')}>
                    View All <ArrowRight />
                  </button>
                </div>
                {current.length ? (
                  current.slice(0, 3).map((p) => <ProjectRow key={p.id} p={p} />)
                ) : (
                  <div className="empty">
                    <Folder />
                    <b>No projects yet</b>
                    <p>Your saved drafts will appear here.</p>
                  </div>
                )}
              </section>
              <Button className="w-full" onClick={() => start()}>
                <Plus /> Create New Project
              </Button>
            </aside>
          </div>
        ) : (
          <main className="subpage stack">
            <div className="row between">
              <h1>{page}</h1>
              <Button onClick={() => start()}>
                <Plus />
                New Project
              </Button>
            </div>
            {page === 'Templates' || page === 'Design Library' ? (
              <>
                <div className="panel stack">
                  <h2>
                    {page === 'Templates'
                      ? 'Explore 400 editable layouts'
                      : 'Explore components, themes and assets'}
                  </h2>
                  <p>
                    Open the library in a project to customise it. Try the temporary sample to explore
                    without saving.
                  </p>
                  <Link className="link" to="/demo#design" state={{ library: page }}>
                    Explore in demo <ArrowRight />
                  </Link>
                  {current.map((p) => (
                    <Link
                      key={p.id}
                      className="link"
                      to={'/projects/' + p.id + '#design'}
                      state={{ library: page }}
                    >
                      {p.name} <ArrowUpRight />
                    </Link>
                  ))}
                </div>
                <p>Or start with a sample request and make it your own.</p>
                {templateGrid}
              </>
            ) : page === 'Knowledge Hub' ? (
              <div className="panel stack">
                <h2>Working with BR</h2>
                <p>
                  Paste the client’s exact words. Verify every green item against its quote. Amber
                  wording needs clarification and red items are missing. Blue suggestions stay separate
                  until approved.
                </p>
                <p>
                  Use Manual to answer directly, BR Assisted for recommendations, or Let BR Decide to
                  skip initial questions and review provisional choices. Readiness is the percentage of
                  requirements confirmed.
                </p>
                <Link className="link" to="/demo">
                  Open example <ArrowUpRight />
                </Link>
              </div>
            ) : page === 'My Projects' || page === 'Archive' ? (
              <>
                <input
                  type="search"
                  placeholder="Search project names, requests and categories"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="panel">
                  {projectList.length ? (
                    projectList.map((p) => <ProjectRow key={p.id} p={p} manage={manage} />)
                  ) : (
                    <p className="empty">No matching projects.</p>
                  )}
                </div>
              </>
            ) : browserDemo() ? (
              <p>
                Open a demo project to preview its handover. Sign in with an email account to share
                versions with developers.
              </p>
            ) : (
              <Inbox owner={page === 'My Handovers'} />
            )}
          </main>
        )}
      </div>
      {dialog && (
        <Modal title={dialog} close={() => setDialog('')}>
          {dialog === 'My account' ? (
            <>
              <p>
                {user.name} · {user.role}
                <br />
                {user.demo
                  ? 'This workspace is temporary. Export your drafts before logging out.'
                  : user.email}
              </p>
              <Button onClick={() => exit().catch((e) => setError(e.message))}>
                <LogOut />
                Log out
              </Button>
            </>
          ) : dialog === 'Pending decisions' ? (
            pending.length ? (
              pending.map((p) => (
                <Link key={p.id} className="link" to={'/projects/' + p.id}>
                  {p.name} · {unresolved(p).length} open decisions <ArrowRight />
                </Link>
              ))
            ) : (
              <p>No pending decisions.</p>
            )
          ) : dialog === 'Manage project' && selected ? (
            <>
              <Link className="link" to={'/projects/' + selected.id + '#design'}>
                Open Visual Studio <ArrowRight />
              </Link>
              <Link className="link" to={'/projects/' + selected.id + '#technical'}>
                Open Technical Studio <ArrowRight />
              </Link>
              <Link className="link" to={'/projects/' + selected.id + '#handover'}>
                Developer Handover <ArrowRight />
              </Link>
              <label>
                Project name
                <input maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <Button
                disabled={!name.trim() || busy}
                onClick={() => save({ ...selected, name: name.trim() })}
              >
                Save name
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  save({
                    ...selected,
                    id: uid(),
                    name: selected.name.slice(0, 90) + ' (copy)',
                    revision: 0,
                    archived: false,
                  })
                }
              >
                Duplicate
              </Button>
              <Button
                variant="outline"
                onClick={() => save({ ...selected, archived: !selected.archived })}
              >
                {selected.archived ? 'Restore' : 'Archive'}
              </Button>
              <Button variant="danger" onClick={() => setDialog('Delete project?')}>
                Delete
              </Button>
            </>
          ) : dialog === 'Delete project?' && selected ? (
            <>
              <p>Delete {selected.name} and all its saved revisions? This cannot be undone.</p>
              <Button
                variant="danger"
                onClick={() =>
                  remove(selected.id)
                    .then(() => setDialog(''))
                    .catch((e) => setError(e.message))
                }
              >
                Delete permanently
              </Button>
            </>
          ) : (
            <>
              <label>
                Project request
                <textarea
                  rows={4}
                  value={request}
                  maxLength={8000}
                  onChange={(e) => setRequest(e.target.value)}
                />
              </label>
              <small>
                {cloud
                  ? 'This sends the request to ' + remoteAI + '.'
                  : 'BR runs on this computer. The first suggestion may take a few seconds.'}
              </small>
              {result && <p role="status">{result}</p>}
              <Button
                disabled={!request.trim() || busy}
                onClick={async () => {
                  setBusy(true)
                  try {
                    const a = await ask({ request, answers: '', focus: dialog })
                    setResult(a.question + '\n\nBR suggests — ' + a.suggestion)
                  } catch (e) {
                    setResult((e as Error).message)
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                <Sparkles />
                {busy ? 'BR is thinking…' : 'Ask BR'}
              </Button>
              <Button variant="outline" onClick={() => start(request, cat)}>
                Continue with my request
              </Button>
            </>
          )}
          {error && <p className="error">{error}</p>}
        </Modal>
      )}
    </div>
  )
}
