import { client, request } from '../api'
import {
  snapshot,
  summaryOf,
  type Summary,
  type Command,
  type Snapshot,
  type RecordView,
  type Entry,
} from './contract'

const localDemo = new Map<string, { data: RecordView; zip: Blob }>()
export async function publish(s: Snapshot, zip: Blob, demo: boolean) {
  if (zip.size > 50 * 1024 * 1024)
    throw Error('The archive exceeds 50 MB. Reduce the included files and try again.')
  snapshot.parse(s)
  if (demo) {
    localDemo.set(s.id, {
      data: { snapshot: s, mine: true, grants: [], entries: [], user: 'demo' },
      zip,
    })
    return s.id
  }
  try {
    return await submit(s, zip)
  } catch (error) {
    // A dropped response can arrive after the server has already committed this approval.
    const saved = await read(s.id).catch(() => undefined)
    if (saved?.mine && saved.snapshot.project === s.project && saved.snapshot.version === s.version)
      return s.id
    throw error
  }
}
async function submit(s: Snapshot, zip: Blob) {
  const c = await client
  if (c) {
    const uid = (await c.auth.getUser()).data.user?.id
    if (!uid) throw Error('Please sign in again.')
    const { error } = await c.storage
      .from('br-releases')
      .upload(uid + '/' + s.id + '.zip', zip, { contentType: 'application/zip' })
    if (error) throw error
    return rpc<string>({ action: 'approve', snapshot: s })
  }
  const bytes = new TextEncoder().encode(JSON.stringify(s)),
    prefix = new DataView(new ArrayBuffer(4))
  prefix.setUint32(0, bytes.length)
  const res = await fetch('/api/handover', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: new Blob([prefix.buffer, bytes, zip]),
    signal: AbortSignal.timeout(90000),
  })
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'Approval failed.')
  return result as string
}
async function rpc<T>(cmd: Command): Promise<T> {
  const c = await client
  if (!c) return request<T>('handover', cmd)
  const { error, data } = await c.rpc('br_handover', { cmd })
  if (error) throw Error(error.message)
  return data as T
}
export function releases(demo = false): Promise<Summary[]> {
  if (demo)
    return Promise.resolve(
      [...localDemo.values()].map((a) => summaryOf(a.data.snapshot, true)).reverse(),
    )
  return rpc({ action: 'list' })
}
export async function read(id: string, demo = false): Promise<RecordView> {
  const r = demo ? localDemo.get(id)?.data : await rpc<RecordView>({ action: 'read', id })
  if (!r) throw Error('Handover unavailable or access revoked.')
  snapshot.parse(r.snapshot)
  return r
}
export const invite = (id: string, email: string) =>
  rpc({ action: 'invite', id, email: email.trim().toLowerCase() })
export const revoke = (id: string, recipient: string) => rpc({ action: 'revoke', id, recipient })
export async function post(
  id: string,
  fields: Pick<Entry, 'kind' | 'text'> & Partial<Pick<Entry, 'target' | 'priority' | 'due'>>,
  demo = false,
) {
  const entry = { id: crypto.randomUUID(), target: '', due: '', priority: 'Medium' as const, ...fields }
  if (demo) {
    const r = localDemo.get(id)!
    r.data = {
      ...r.data,
      entries: [...r.data.entries, { ...entry, author: 'Demo owner', uid: 'demo', time: Date.now() }],
    }
    return
  }
  return rpc({ action: 'post', id, entry })
}
export async function packageBlob(r: RecordView, demo = false): Promise<Blob> {
  const id = r.snapshot.id
  if (demo) return localDemo.get(id)!.zip
  const c = await client
  if (c) {
    const { data, error } = await c.storage
      .from('br-releases')
      .download(r.storageOwner + '/' + id + '.zip')
    if (error) throw Error('Package unavailable or access revoked.')
    return data
  }
  const response = await fetch('/api/handover/' + id, { cache: 'no-store' })
  if (!response.ok) throw Error('Package unavailable or access revoked.')
  return response.blob()
}
export async function extract(r: RecordView, demo: boolean, path: string) {
  const blob = await packageBlob(r, demo)
  const { default: JSZip } = await import('jszip')
  const file = (await JSZip.loadAsync(blob)).file(path)
  if (!file) throw Error('File missing from this release.')
  return file.async('blob')
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name.replace(/[\\/:*?"<>|]/g, '-')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
