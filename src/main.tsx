import '@fontsource-variable/inter'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import './styles.css'
import './landing.css'
import './workspace.css'
import './discovery.css'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useNavigate,
  useParams,
  useLocation,
} from 'react-router-dom'
import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowRight, CloudOff } from 'lucide-react'
import { Brand, Button } from './ui'
import { Landing } from './landing'
const Handover = lazy(() => import('./handover'))
const Dashboard = lazy(() => import('./dashboard').then((m) => ({ default: m.Dashboard })))
const Discovery = lazy(() => import('./workspace').then((m) => ({ default: m.Discovery })))
import {
  keepBoth,
  me,
  sign,
  logout,
  flush,
  cloud,
  loadProjects,
  clearProjects,
  useProjects,
} from './api'
import type { User } from './model'
function Auth({ signup, enter }: { signup: boolean; enter: (u: User) => Promise<void> }) {
  const [err, setErr] = useState(''),
    [busy, wait] = useState(false)
  const nav = useNavigate()
  const state = useLocation().state
  return (
    <main className="auth">
      <div>
        <Brand />
        <h1>{signup ? 'Create your workspace' : 'Welcome back'}</h1>
        <p>
          {signup
            ? 'Start with a rough idea. Leave with a clear plan.'
            : 'Log in to continue planning your projects.'}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            wait(true)
            setErr('')
            try {
              await enter(
                await sign(
                  signup,
                  String(data.get('email')).trim(),
                  String(data.get('password')),
                  String(data.get('name') || '').trim(),
                  String(data.get('role') || 'Client'),
                ),
              )
              nav(/^\/shared\/[\da-f-]{36}$/i.test(state?.from) ? state.from : '/workspace')
            } catch (e) {
              setErr((e as Error).message)
            } finally {
              wait(false)
            }
          }}
        >
          {signup && (
            <>
              <label>
                Full name
                <input name="name" autoComplete="name" required maxLength={60} />
              </label>
              <label>
                Workspace
                <select name="role">
                  <option value="Client">Client · Plan projects</option>
                  <option value="Developer">Developer · Review requirements</option>
                </select>
              </label>
            </>
          )}
          <label>
            Email
            <input type="email" name="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              placeholder="At least 8 characters"
              autoComplete={signup ? 'new-password' : 'current-password'}
              required
              maxLength={128}
              minLength={8}
            />
          </label>
          {err && (
            <p className="error" role="alert">
              {err}
            </p>
          )}
          <Button disabled={busy}>
            {busy ? 'Please wait…' : signup ? 'Create Account' : 'Log In'} <ArrowRight />
          </Button>
        </form>
        {!cloud && (
          <small>
            Local prototype · Use a test email and unique password. Accounts and drafts stay on this
            computer.
          </small>
        )}
        <p>
          {signup ? 'Already registered?' : 'New here?'}{' '}
          <Link state={state} to={signup ? '/login' : '/signup'}>
            {signup ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </main>
  )
}
function ProjectView() {
  const { id } = useParams()
  const p = useProjects((s) => s.projects.find((p) => p.id === id))
  return p ? <Discovery key={id} project={p} /> : <Navigate to="/workspace" replace />
}
function App() {
  const [user, setUser] = useState<User | null>(),
    [error, setError] = useState('')
  async function enter(u: User | null) {
    if (u) await loadProjects()
    setUser(u)
  }
  useEffect(() => {
    me()
      .then(enter)
      .catch((e) => setError(e.message))
  }, [])
  const save = useProjects((s) => s.error)
  const conflict = useProjects((s) => s.conflict)
  if (error)
    return (
      <main className="auth">
        <div>
          <Brand />
          <p role="alert">{error}</p>
          <Button onClick={() => location.reload()}>Reconnect</Button>
        </div>
      </main>
    )
  if (user === undefined)
    return (
      <div className="auth">
        <Brand />
      </div>
    )
  const login = <Navigate to="/login" replace />
  const home = <Navigate to="/workspace" replace />
  return (
    <>
      {save && (
        <div role="alert" className="save-error">
          <CloudOff />
          {save}{' '}
          {conflict ? (
            <button
              onClick={async () => {
                const id = keepBoth()
                if (id)
                  try {
                    await flush()
                    window.location.assign('/projects/' + id + window.location.hash)
                  } catch {
                    /* The retry banner preserves the unsaved copy. */
                  }
              }}
            >
              Keep both versions
            </button>
          ) : (
            <button onClick={() => flush().catch(() => {})}>Retry save</button>
          )}
        </div>
      )}
      <Routes>
        <Route path="/" element={<Landing signed={!!user} />} />
        <Route path="/signup" element={user ? home : <Auth key="new" signup enter={enter} />} />
        <Route path="/login" element={user ? home : <Auth key="login" signup={false} enter={enter} />} />
        <Route path="/demo" element={<Discovery key="demo" />} />
        <Route
          path="/workspace"
          element={
            user ? (
              <Dashboard
                user={user}
                exit={async () => {
                  await flush()
                  await logout()
                  clearProjects()
                  setUser(null)
                }}
              />
            ) : (
              login
            )
          }
        />
        <Route
          path="/shared/:id"
          element={
            user ? <Handover /> : <Navigate to="/login" replace state={{ from: location.pathname }} />
          }
        />
        <Route path="/projects/:id" element={user ? <ProjectView /> : login} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Suspense
      fallback={
        <div className="auth">
          <Brand />
        </div>
      }
    >
      <App />
    </Suspense>
  </BrowserRouter>,
)
