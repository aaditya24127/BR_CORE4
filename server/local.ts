import { deliveryApi } from './handover.ts'
import { staticVector } from '../src/editor/svg.ts'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { projectSchema, demoUser, type User } from '../src/model.ts'
import { inferenceInput } from '../src/br.ts'
import { localAdvice } from './inference.ts'
import { visualRequest, visualJob, StudioError } from './studio.ts'

const auth = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
  role: z.enum(['Client', 'Developer']).default('Client'),
})
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
export function api() {
  mkdirSync('.local', { recursive: true })
  const db = new DatabaseSync(process.env.BR_TEST_DB || '.local/briefready.sqlite')
  db.exec(
    'PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, role TEXT, salt TEXT, hash TEXT); CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT REFERENCES users, expiry INTEGER); CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, owner TEXT REFERENCES users, payload TEXT, revision INTEGER); CREATE TABLE IF NOT EXISTS history (id TEXT REFERENCES projects ON DELETE CASCADE, revision INTEGER, payload TEXT, PRIMARY KEY(id,revision));',
  )
  db.exec(
    'CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, owner TEXT REFERENCES users ON DELETE CASCADE, mime TEXT, bytes BLOB)',
  )
  const delivery = deliveryApi(db)
  // Only accounts issued by demo-login have this marker. Their project history,
  // releases and media follow the existing cascading foreign keys.
  db.exec(`CREATE TABLE IF NOT EXISTS demo_accounts (
    id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TRIGGER IF NOT EXISTS clear_demo_on_logout AFTER DELETE ON sessions
  WHEN EXISTS (SELECT 1 FROM demo_accounts WHERE id=OLD.user)
    AND NOT EXISTS (SELECT 1 FROM sessions WHERE user=OLD.user)
  BEGIN
    DELETE FROM projects WHERE owner=OLD.user;
    DELETE FROM users WHERE id=OLD.user;
  END;`)
  const limits = new Map<string, number[]>()
  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    function send(status: number, data: unknown) {
      res.statusCode = status
      res.end(JSON.stringify(data))
    }
    function fail(message: string, status = 400) {
      send(status, { error: message })
    }
    try {
      const url = req.url || '',
        method = req.method
      if (
        method !== 'GET' &&
        ((!(
          url === '/handover' &&
          method === 'PUT' &&
          req.headers['content-type'] === 'application/octet-stream'
        ) &&
          !req.headers['content-type']?.startsWith('application/json')) ||
          (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host))
      )
        return fail('Invalid request origin', 403)
      const token = digest(req.headers.cookie?.match(/(?:^|; *)br_session=([a-f0-9]+)/)?.[1] || '')
      const now = Date.now()
      const account = db
        .prepare(
          'SELECT id,email,name,role, EXISTS (SELECT 1 FROM demo_accounts WHERE id=users.id) AS demo FROM users JOIN sessions ON users.id=sessions.user WHERE token=? AND expiry>?',
        )
        .get(token, now) as (Omit<User, 'demo'> & { demo: number }) | undefined
      const who: User | undefined = account
        ? account.demo
          ? demoUser(account.id)
          : { id: account.id, email: account.email, name: account.name, role: account.role }
        : undefined
      if (url === '/me' && method === 'GET') return send(200, who || null)
      const key =
        (url === '/assist' || url === '/studio'
          ? 'ai:'
          : url === '/login' || url === '/signup' || url === '/demo-login'
            ? 'auth:'
            : 'app:') + (who?.id || req.socket.remoteAddress)
      const recent = (limits.get(key) || []).filter((t) => now - t < 60000)
      if (recent.length >= (key.startsWith('ai') ? 12 : key.startsWith('auth') ? 20 : 240))
        return fail('Please try again in one minute.', 429)
      limits.set(key, [...recent, now])
      if (url === '/handover' || url.startsWith('/handover/')) {
        if (!who) return fail('Please sign in again.', 401)
        await delivery(req, res, who)
        return
      }
      const asset = url.match(/^\/media\/([a-f0-9-]+)$/)
      if (asset) {
        if (!who) return fail('Sign in to access media.', 401)
        const id = z.uuid().parse(asset[1])
        if (method === 'GET') {
          const r = db.prepare('SELECT mime, bytes FROM media WHERE owner=? AND id=?').get(who.id, id)
          if (!r) return fail('Missing file.', 404)
          if (r.mime === 'image/svg+xml')
            res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox")
          res.setHeader('Content-Type', String(r.mime))
          res.setHeader('X-Content-Type-Options', 'nosniff')
          res.end(r.bytes)
          return
        }
        if (method === 'DELETE') {
          db.prepare('DELETE FROM media WHERE owner=? AND id=?').run(who.id, id)
          return send(200, true)
        }
        if (method !== 'PUT') return fail('Incorrect method.')
      }
      let body = ''
      req.setEncoding('utf8')
      for await (const part of req) {
        body += part
        if (body.length > (asset ? 14000000 : 1800000))
          return fail('Project exceeds the local size limit.')
      }
      const data = JSON.parse(body || '{}')
      function openSession(user: User, seconds: number) {
        const session = randomBytes(32).toString('hex')
        db.prepare('DELETE FROM sessions WHERE token=? OR expiry<=?').run(token, now)
        db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
          digest(session),
          user.id,
          now + seconds * 1000,
        )
        res.setHeader(
          'Set-Cookie',
          'br_session=' + session + '; HttpOnly; Path=/; Max-Age=' + seconds + '; SameSite=Strict',
        )
        return send(200, user)
      }
      if (method === 'POST' && url === '/demo-login') {
        if (who?.demo) return send(200, who)
        if (who) return fail('Log out of your current account before opening a demo workspace.', 409)
        const guest = demoUser(crypto.randomUUID())
        db.prepare('INSERT INTO users (id,name,role) VALUES(?,?,?)').run(
          guest.id,
          guest.name,
          guest.role,
        )
        db.prepare('INSERT INTO demo_accounts (id) VALUES(?)').run(guest.id)
        return openSession(guest, 86400)
      }
      if (method === 'POST' && url === '/logout') {
        db.prepare('DELETE FROM sessions WHERE token=?').run(token)
        res.setHeader('Set-Cookie', 'br_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Strict')
        return send(200, null)
      }
      if (method === 'POST' && (url === '/login' || url === '/signup')) {
        const { email, password, name, role } = auth.parse(data)
        const record = db.prepare('SELECT * FROM users WHERE email=?').get(email) as
          (User & { hash: string; salt: string }) | undefined
        const salt = record?.salt || randomBytes(16).toString('hex')
        const hash = scryptSync(password, salt, 64)
        let user: User
        if (url === '/signup') {
          if (!name || record) return fail('Check your name or sign in with your existing account.')
          user = { id: crypto.randomUUID(), email, name, role }
          db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(
            user.id,
            email,
            name,
            role,
            salt,
            hash.toString('hex'),
          )
        } else {
          if (!record || !timingSafeEqual(hash, Buffer.from(record.hash, 'hex')))
            return fail('Check your email and password.', 401)
          user = { email, name: record.name, role: record.role, id: record.id }
        }
        return openSession(user, 604800)
      }
      if ((url === '/assist' || url === '/studio') && method === 'POST') {
        const input = url === '/studio' ? visualRequest.parse(data) : inferenceInput.parse(data)
        // Guest editing is limited to local, stateless demo requests with no database lookup.
        const demo =
          input.demo && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '')
        if (!who && !demo) return fail('Please sign in again.', 401)
        const cancel = new AbortController()
        res.once('close', () => {
          if (!res.writableEnded) cancel.abort()
        })
        try {
          if ('task' in input && (input.task === 'vision' || input.task === 'generate'))
            return send(200, await visualJob(input, cancel.signal))
          return send(200, await localAdvice(input, cancel.signal))
        } catch (e) {
          if (url === '/studio')
            return fail(
              e instanceof StudioError
                ? e.message
                : 'Local visual processing failed. Close other GPU applications and retry.',
              503,
            )
          return fail(
            'BR could not generate a valid suggestion. Please retry or continue manually.',
            503,
          )
        }
      }
      if (!who) return fail('Please sign in again.', 401)
      if (asset) {
        const bytes = Buffer.from(z.string().parse(data.bytes), 'base64')
        const sig = bytes.subarray(0, 12).toString('hex')
        const mime = sig.startsWith('89504e470d0a1a0a')
          ? 'image/png'
          : sig.startsWith('ffd8ff')
            ? 'image/jpeg'
            : sig.startsWith('52494646') && sig.endsWith('57454250')
              ? 'image/webp'
              : sig.slice(8, 16) === '66747970'
                ? 'video/mp4'
                : bytes.length <= 1048576 && staticVector(bytes.toString('utf8'))
                  ? 'image/svg+xml'
                  : ''
        if (!mime || bytes.length > 10485760) return fail('Invalid upload.')
        db.prepare('INSERT INTO media VALUES (?,?,?,?)').run(asset[1], who.id, mime, bytes)
        return send(200, true)
      }
      if (url === '/projects' && method === 'GET') {
        const rows = db.prepare('SELECT payload FROM projects WHERE owner=?').all(who.id)
        return send(
          200,
          rows.map((r) => JSON.parse(String(r.payload))),
        )
      }
      if (url === '/projects' && method === 'DELETE') {
        const result = db
          .prepare('DELETE FROM projects WHERE id=? AND owner=?')
          .run(z.uuid().parse(data.id), who.id)
        return result.changes ? send(200, true) : fail('Project unavailable.', 404)
      }
      if (url === '/projects' && method === 'PUT') {
        const p = projectSchema.parse(data)
        const prev = db.prepare('SELECT * FROM projects WHERE id=?').get(p.id)
        if (prev && prev.owner !== who.id) return fail('Project unavailable.', 404)
        if (
          (prev?.revision ?? 0) !== p.revision ||
          (prev && JSON.parse(String(prev.payload)).request !== p.request)
        )
          return fail('This project changed. Reload to see the saved version.', 409)
        p.revision++
        p.updated = now
        const json = JSON.stringify(p)
        db.exec('BEGIN IMMEDIATE')
        try {
          db.prepare(
            'INSERT INTO projects VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,revision=excluded.revision',
          ).run(p.id, who.id, json, p.revision)
          db.prepare('INSERT INTO history VALUES(?,?,?)').run(p.id, p.revision, json)
          db.exec('COMMIT')
        } catch (e) {
          db.exec('ROLLBACK')
          throw e
        }
        return send(200, p)
      }
      fail('Not found', 404)
    } catch (e) {
      fail(e instanceof z.ZodError ? e.issues[0].message : 'Could not process this request.')
    }
  }
}
