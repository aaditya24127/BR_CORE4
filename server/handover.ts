import { type DatabaseSync } from 'node:sqlite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { User } from '../src/model.ts'
import {
  command,
  snapshot,
  lastStatus,
  summaryOf,
  type Entry,
  type Snapshot,
} from '../src/handover/contract.ts'
import { z } from 'zod'

export function deliveryApi(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS releases(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects ON DELETE CASCADE, num INTEGER NOT NULL, payload TEXT NOT NULL, bundle BLOB NOT NULL, UNIQUE(project,num));
 CREATE TABLE IF NOT EXISTS grants(release TEXT REFERENCES releases ON DELETE CASCADE, recipient TEXT REFERENCES users ON DELETE CASCADE, PRIMARY KEY(release,recipient));
 CREATE TABLE IF NOT EXISTS activity(id TEXT PRIMARY KEY, release TEXT REFERENCES releases ON DELETE CASCADE, data TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS release_events ON activity(release);
 CREATE INDEX IF NOT EXISTS recipient_grants ON grants(recipient);`)
  const find = (id: string, u: string) =>
    db
      .prepare(
        `SELECT r.payload,p.owner FROM releases r JOIN projects p ON r.project=p.id
 WHERE r.id=? AND (p.owner=? OR EXISTS(SELECT 1 FROM grants WHERE release=r.id AND recipient=?))`,
      )
      .get(id, u, u)
  const events = (id: string) =>
    db
      .prepare('SELECT data FROM activity WHERE release=? ORDER BY rowid')
      .all(id)
      .map((a) => JSON.parse(String(a.data)) as Entry)
  return async function respond(req: IncomingMessage, res: ServerResponse, user: User) {
    function send(v: unknown, status = 200) {
      res.statusCode = status
      res.end(JSON.stringify(v))
    }
    const deny = () => send({ error: 'This handover is unavailable or access was revoked.' }, 404)
    const bad = (error: string) => send({ error }, 409)
    const u = user.id
    if (req.method === 'GET' && req.url?.startsWith('/handover/')) {
      const id = z.uuid().parse(req.url.slice('/handover/'.length))
      if (!find(id, u)) return deny()
      const row = db.prepare('SELECT bundle FROM releases WHERE id=?').get(id)!
      res.setHeader('Content-Type', 'application/zip')
      res.setHeader('Content-Disposition', 'attachment; filename="BriefReady.zip"')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.end(row.bundle)
      return
    }
    if (!['POST', 'PUT'].includes(req.method || '') || req.url !== '/handover') return deny()
    const binary = req.method === 'PUT',
      chunks: Buffer[] = []
    let length = 0
    for await (const chunk of req) {
      length += chunk.length
      if (length > (binary ? 56 * 1024 * 1024 : 65000))
        return send({ error: 'Handover too large. Reduce included files or pages.' }, 413)
      chunks.push(chunk)
    }
    const input = Buffer.concat(chunks)
    if (binary) {
      const offset = 4 + input.readUInt32BE(0)
      if (offset > 6 * 1024 * 1024 || offset >= length || input.readUInt32BE(offset) !== 0x504b0304)
        return bad('Invalid package.')
      const s = snapshot.parse(JSON.parse(input.subarray(4, offset).toString()))
      if (s.bytes !== length - offset) return bad('Incomplete package.')
      const p = db.prepare('SELECT revision FROM projects WHERE id=? AND owner=?').get(s.project, u)
      if (!p) return deny()
      const existing = find(s.id, u)
      if (existing?.owner === u && existing.payload === JSON.stringify(s)) return send(s.id)
      const num =
        Number(db.prepare('SELECT count(*) AS n FROM releases WHERE project=?').get(s.project)?.n) + 1
      if (s.revision !== p.revision || num !== s.version || s.author !== user.name)
        return bad('Project changed. Reload and review the saved version before approving.')
      db.prepare('INSERT INTO releases VALUES (?,?,?,?,?)').run(
        s.id,
        s.project,
        s.version,
        JSON.stringify(s),
        input.subarray(offset),
      )
      return send(s.id)
    }
    const c = command.parse(JSON.parse(input.toString()))
    if (c.action === 'approve') return bad('Upload the matching package.')
    if (c.action === 'list') {
      const rows = db
        .prepare(
          `SELECT r.payload,p.owner FROM releases r JOIN projects p ON p.id=r.project
 WHERE p.owner=? OR EXISTS(SELECT 1 FROM grants WHERE release=r.id AND recipient=?) ORDER BY r.rowid DESC`,
        )
        .all(u, u)
      return send(
        rows.map((r) => {
          const s = JSON.parse(String(r.payload)) as Snapshot
          return summaryOf(s, r.owner === u, lastStatus(events(s.id), u))
        }),
      )
    }
    const r = find(c.id, u)
    if (!r) return deny()
    const mine = r.owner === u,
      s = JSON.parse(String(r.payload)) as Snapshot
    if (c.action === 'read') {
      const grants = mine
        ? db
            .prepare(
              'SELECT u.id,u.email,u.name FROM grants g JOIN users u ON g.recipient=u.id WHERE g.release=?',
            )
            .all(c.id)
        : []
      return send({ snapshot: s, entries: events(c.id), grants, mine, user: u })
    }
    if (c.action === 'post') {
      const e = c.entry
      if (mine && ['Accept', 'Decline'].includes(e.kind)) return deny()
      if (
        ['Reply', 'Resolve', 'Reopen'].includes(e.kind) &&
        !db.prepare('SELECT 1 FROM activity WHERE id=? AND release=?').get(e.target, c.id)
      )
        return deny()
      if (['Complete', 'Undo completion'].includes(e.kind) && !s.tasks.some((t) => t.id === e.target))
        return deny()
      const record = { ...e, uid: u, author: user.name, time: Date.now() }
      db.prepare('INSERT OR IGNORE INTO activity VALUES(?,?,?)').run(e.id, c.id, JSON.stringify(record))
      return send(true)
    }
    if (!mine) return deny()
    if (c.action === 'invite') {
      const recipient = db.prepare('SELECT id FROM users WHERE email=? COLLATE NOCASE').get(c.email)
      if (!recipient || recipient.id === u)
        return bad('Use the email of another registered BriefReady account.')
      db.prepare('INSERT OR IGNORE INTO grants VALUES(?,?)').run(c.id, recipient.id)
    } else db.prepare('DELETE FROM grants WHERE release=? AND recipient=?').run(c.id, c.recipient)
    return send(true)
  }
}
