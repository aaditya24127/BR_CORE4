import { reconcile } from './reconcile'
import { create } from 'zustand'
import { projectSchema, item, demoUser, type Project, type User } from './model'
import { checkAdvice, type Input } from './assist'
import { brInput, providerName, checkOptions, type SuggestionInput } from './br'
import { analystInput, usableQuestion } from './analyst'
export const cloud = !!import.meta.env.VITE_SUPABASE_URL
async function init() {
  if (!cloud) return null
  const { createClient } = await import('@supabase/supabase-js')
  return createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
}
export const client = init()
export async function request<T>(
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
  jwt?: string,
  cancel?: AbortSignal,
): Promise<T> {
  const timeout = AbortSignal.timeout(path === 'studio' ? 160000 : path === 'assist' ? 66000 : 12000)
  const res = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(jwt ? { Authorization: 'Bearer ' + jwt } : {}) },
    body: JSON.stringify(body),
    signal: cancel ? AbortSignal.any([cancel, timeout]) : timeout,
  })
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('Start the BriefReady API or configure Supabase.')
  const data = await res.json()
  if (!res.ok) throw Object.assign(Error(data.error || 'Please try again.'), { status: res.status })
  return data
}
export async function me() {
  const c = await client
  if (!c) return request<User | null>('me')
  const {
    data: { user },
  } = await c.auth.getUser()
  if (user?.is_anonymous) return demoUser(user.id)
  return user
    ? ({
        id: user.id,
        email: user.email!,
        name: user.user_metadata.name || 'Client',
        role: user.user_metadata.role || 'Client',
      } as User)
    : null
}
export async function signInDemo() {
  const c = await client
  if (!c) return request<User>('demo-login', {})
  const { data, error } = await c.auth.signInAnonymously({
    options: { data: { name: 'Demo Account', role: 'Client' } },
  })
  if (error || !data.user)
    throw Error('Demo login is unavailable right now. You can still use your email.')
  return demoUser(data.user.id)
}
export async function sign(
  signup: boolean,
  email: string,
  password: string,
  name: string,
  role: string,
) {
  const c = await client
  if (!c)
    return request<User>(signup ? 'signup' : 'login', {
      email,
      password,
      ...(signup ? { name, role } : {}),
    })
  const { error } = signup
    ? await c.auth.signUp({ email, password, options: { data: { name, role } } })
    : await c.auth.signInWithPassword({ email, password })
  if (error) throw error
  const u = await me()
  if (!u) throw Error('Check your email to finish signing up, then log in.')
  return u
}
export async function logout() {
  const c = await client
  if (!c) return request('logout', {})
  const { error } = await c.auth.signOut()
  if (error) throw error
}
export async function ask(input: Input, signal?: AbortSignal) {
  const c = await client
  const jwt = (await c?.auth.getSession())?.data.session?.access_token
  const raw = await request<{ provider?: unknown }>('assist', input, 'POST', jwt, signal)
  return { ...checkAdvice(raw, input), provider: providerName.safeParse(raw?.provider).data }
}
export async function suggest(input: SuggestionInput, signal?: AbortSignal) {
  const data = brInput.parse(input)
  const c = await client
  const jwt = (await c?.auth.getSession())?.data.session?.access_token
  const result = await request<{ provider: unknown; options: unknown }>(
    'assist',
    data,
    'POST',
    jwt,
    signal,
  )
  return {
    provider: providerName.parse(result.provider),
    options: checkOptions({ options: result.options }, data),
  }
}
async function read() {
  const c = await client
  if (!c) return request<Project[]>('projects')
  const { error, data } = await c.from('projects').select('payload')
  if (error) throw error
  return data.map((d) => projectSchema.parse(d.payload))
}
async function store(p: Project) {
  const c = await client
  const payload = projectSchema.parse(p)
  if (!c) return request<Project>('projects', payload, 'PUT')
  payload.updated = Date.now()
  payload.revision++
  const row = { id: p.id, payload, revision: payload.revision }
  const { error } = await (
    p.revision
      ? c.from('projects').update(row).eq('id', p.id).eq('revision', p.revision)
      : c.from('projects').insert(row)
  )
    .select()
    .single()
  if (error)
    throw Object.assign(Error('Unable to save. Check your connection or reload for a newer revision.'), {
      status: ['PGRST116', '23505'].includes(error.code) ? 409 : undefined,
    })
  return payload
}
type AnalysisState = { reviews: Record<string, string> }
export const useAnalysis = create<AnalysisState>(() => ({ reviews: {} }))
export async function analyse(p: Project) {
  if (p.mode === 'Manual' || p.items.some((i) => i.id === 'sale-kind' && !i.answer)) return
  const mark = (label: string) =>
    useAnalysis.setState((s) => ({ reviews: { ...s.reviews, [p.id]: label } }))
  mark('BR is checking for a missed decision…')
  try {
    const input = analystInput(
      p,
      false,
      p.items.some((i) => i.id === 'sale-kind')
        ? 'Use the confirmed kind of product. Ask about one missing item on its product detail page. Do not repeat questions on payment, variants or delivery.'
        : /wwe|wrestl/i.test(p.request)
          ? 'Focus on which information a match card should show. Do not discuss tickets.'
          : '',
    )
    const advice = await ask(input)
    const current = useProjects.getState().projects.find((r) => r.id === p.id)
    if (!current || current.mode === 'Manual' || analystInput(current).answers !== input.answers)
      return mark('')
    const skipped = current.items
      .filter((i) => i.question)
      .every((i) => i.skipped || i.status === 'Confirmed')
    const proposals = advice.evidence
      .filter(
        (line) =>
          !current.items.some((i) => i.quote && (i.quote.includes(line) || line.includes(i.quote))),
      )
      .map((line) =>
        item('Source detail', {
          status: 'Unclear',
          quote: line,
          source: 'BR',
          detail: 'Check whether this belongs in the scope.',
          question: 'How should this be reflected in the brief? “' + line + '”',
          skipped,
        }),
      )
    const covered =
      current.items.some((i) => i.id === 'br-review') ||
      (current.items.some((i) => i.title === 'Timeline') &&
        /\b(?:launch date|launch deadline|target launch|project deadline|go[- ]live date|when (?:should|must|will|do).{0,32}\blaunch)\b/i.test(
          advice.topic + ' ' + advice.question,
        )) ||
      current.items.some(
        (i) =>
          i.question.toLowerCase() === advice.question.toLowerCase() ||
          i.title.toLowerCase() === advice.topic.toLowerCase(),
      )
    if (
      covered ||
      !usableQuestion(current, advice) ||
      (/ticket/i.test(advice.topic + ' ' + advice.question + ' ' + advice.suggestion) &&
        current.items.some((i) => i.title === 'Ticketing'))
    ) {
      if (proposals.length) change({ ...current, items: [...current.items, ...proposals] })
      return mark('BR review complete. Check the open decisions.')
    }
    const row = item(advice.topic, {
      id: 'br-review',
      question: advice.question,
      quote: advice.quote,
      suggestion: advice.suggestion,
      skipped,
    })
    change({ ...current, items: [...current.items, ...proposals, row] })
    mark('')
  } catch {
    mark('Model unavailable. Guided questions are ready.')
  }
}
type State = { projects: Project[]; pending: boolean; error: string; conflict?: Project }
export const useProjects = create<State>(() => ({ projects: [], pending: false, error: '' }))
const state = useProjects.getState,
  set = useProjects.setState
let timer: ReturnType<typeof setTimeout>, saving: Promise<void> | undefined
const dirty = new Set<string>()
const saved = new Map<string, Project>()
let session = 0
const conflictMessage = 'The same part of this project changed elsewhere. Your edits are still here.'
export function keepBoth() {
  const other = state().conflict
  if (!other) return
  const mine = state().projects.find((p) => p.id === other.id)
  if (!mine) return
  const copy = {
    ...mine,
    id: crypto.randomUUID(),
    revision: 0,
    name: mine.name.slice(0, 84) + ' (my edits)',
    shares: [],
    snapshots: [],
  }
  dirty.delete(other.id)
  saved.set(other.id, other)
  set({
    projects: state().projects.map((p) => (p.id === other.id ? other : p)),
    conflict: undefined,
    error: '',
  })
  change(copy)
  return copy.id
}
export async function loadProjects() {
  const at = session,
    projects = await read()
  if (at !== session) return
  for (const p of projects) if (!dirty.has(p.id)) saved.set(p.id, p)
  set({
    projects: [
      ...state().projects.filter((p) => dirty.has(p.id)),
      ...projects.filter((p) => !dirty.has(p.id)),
    ],
    error: state().conflict ? conflictMessage : '',
  })
}
export function clearProjects() {
  clearTimeout(timer)
  session++
  dirty.clear()
  saved.clear()
  set({ projects: [], pending: false, error: '', conflict: undefined })
}
export async function remove(id: string) {
  await flush()
  const c = await client
  if (!c) await request('projects', { id }, 'DELETE')
  else {
    const { error } = await c.from('projects').delete().eq('id', id)
    if (error) throw error
  }
  saved.delete(id)
  set({ projects: state().projects.filter((p) => p.id !== id) })
}
export function change(p: Project) {
  clearTimeout(timer)
  dirty.add(p.id)
  set({
    projects: [
      { ...p, revision: saved.get(p.id)?.revision ?? p.revision, updated: Date.now() },
      ...state().projects.filter((r) => r.id !== p.id),
    ],
    pending: true,
    error: state().conflict ? conflictMessage : '',
  })
  timer = setTimeout(() => flush().catch(() => {}), 450)
}
export function flush(): Promise<void> {
  clearTimeout(timer)
  if (saving) return saving
  const at = session
  saving = (async () => {
    let retries = 0
    while (dirty.size && at === session) {
      if (state().conflict) throw Error(conflictMessage)
      const id = Array.from(dirty)[0]
      const p = state().projects.find((p) => p.id === id)!
      let next: Project
      try {
        next = await store(p)
      } catch (error) {
        if ((error as { status?: number }).status !== 409 || retries++ >= 3) throw error
        const remote = (await read()).find((r) => r.id === id)
        const local = state().projects.find((r) => r.id === id)
        if (at !== session) return
        if (!remote || !local)
          throw Error('Project unavailable. Check your account and retry.', { cause: error })
        const merged = reconcile(saved.get(id), local, remote)
        if (!merged) {
          set({ conflict: remote, error: conflictMessage })
          throw Error(conflictMessage, { cause: error })
        }
        saved.set(id, remote)
        if (merged === remote) dirty.delete(id)
        set({
          projects: state().projects.map((r) => (r.id === id ? merged : r)),
          pending: !!dirty.size,
          error: '',
        })
        continue
      }
      if (at !== session) return
      retries = 0
      saved.set(id, next)
      if (state().projects.find((p) => p.id === id) === p) dirty.delete(id)
      set({
        projects: state().projects.map((r) =>
          r.id !== id ? r : r === p ? next : { ...r, revision: next.revision },
        ),
        pending: !!dirty.size,
        error: '',
      })
    }
  })()
    .catch((e) => {
      if (at === session) set({ error: e.message || 'Save failed' })
      throw e
    })
    .finally(() => {
      saving = undefined
    })
  return saving
}
window.addEventListener('beforeunload', (e) => {
  if (dirty.size) {
    e.preventDefault()
    e.returnValue = true
  }
})
window.addEventListener('online', () => flush().catch(() => {}))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void flush().catch(() => {})
})
