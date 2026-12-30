import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { projectSchema, type User } from '../src/model.ts'
import { inferenceInput } from '../src/br.ts'
import { localAdvice } from './inference.ts'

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
        (!req.headers['content-type']?.startsWith('application/json') ||
          (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host))
      )
        return fail('Invalid request origin', 403)
      const token = digest(req.headers.cookie?.match(/(?:^|; *)br_session=([a-f0-9]+)/)?.[1] || '')
      const now = Date.now()
      const who = db
        .prepare(
          'SELECT id,email,name,role FROM users JOIN sessions ON users.id=sessions.user WHERE token=? AND expiry>?',
        )
        .get(token, now) as User | undefined
      if (url === '/me' && method === 'GET') return send(200, who || null)
      const key =
        (url === '/assist' ? 'ai:' : url === '/login' || url === '/signup' ? 'auth:' : 'app:') +
        (who?.id || req.socket.remoteAddress)
      const recent = (limits.get(key) || []).filter((t) => now - t < 60000)
      if (recent.length >= (key.startsWith('ai') ? 12 : key.startsWith('auth') ? 20 : 240))
        return fail('Please try again in one minute.', 429)
      limits.set(key, [...recent, now])
      let body = ''
      req.setEncoding('utf8')
      for await (const part of req) {
        body += part
        if (body.length > 1800000) return fail('Project exceeds the local size limit.')
      }
      const data = JSON.parse(body || '{}')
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
        const session = randomBytes(32).toString('hex')
        db.prepare('DELETE FROM sessions WHERE token=? OR expiry<=?').run(token, now)
        db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(session), user.id, now + 604800000)
        res.setHeader(
          'Set-Cookie',
          'br_session=' + session + '; HttpOnly; Path=/; Max-Age=604800; SameSite=Strict',
        )
        return send(200, user)
      }
      if (url === '/assist' && method === 'POST') {
        const input = inferenceInput.parse(data)
        // Guest editing is limited to local, stateless demo requests with no database lookup.
        const demo =
          'task' in input &&
          input.demo &&
          ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '')
        if (!who && !demo) return fail('Please sign in again.', 401)
        const cancel = new AbortController()
        res.once('close', () => {
          if (!res.writableEnded) cancel.abort()
        })
        try {
          return send(200, await localAdvice(input, cancel.signal))
        } catch {
          return fail(
            'BR could not generate a valid suggestion. Please retry or continue manually.',
            503,
          )
        }
      }
      if (!who) return fail('Please sign in again.', 401)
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
