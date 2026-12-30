import { PGlite } from '@electric-sql/pglite'
import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { discover } from '../src/discovery'
import { compose, rank } from '../src/editor/templates'
import { plan } from '../src/editor/plan'
import { fields, section, plain, snapshot } from '../src/handover/contract'
import { answer, compare, compile, deliveryDesign } from '../src/handover/document'

it('keeps private text and excluded uploads out of the approved brief, design and prompt', () => {
  const p = discover('A website for MFN Night. Show fan predictions. No login.')
  const d = compose(rank(p)[0], p)
  const secret = crypto.randomUUID()
  d.assets.push({ id: secret, name: 'private-file.png', reference: 'private-reference', include: false })
  d.pages[0].content[1].props.image = 'upload:' + secret
  p.design = d
  p.manual = 'Private client copy'
  p.technical = plan(p, 'Let BR Decide')
  p.technical.rows.fan.status = 'Deferred'
  const v1 = snapshot.parse(compile(p, 'Client', 1))
  expect(v1.sections.map((a) => a.heading)).toEqual(fields)
  expect(plain(v1)).not.toMatch(/private-file|private-reference|Private client copy/)
  expect(JSON.stringify(deliveryDesign(d))).not.toContain(secret)
  expect(section(v1, 'Development prompt')).toContain('Voting limits — To be confirmed (Deferred)')
  expect(answer(v1, 'How many votes are allowed?')).toContain('Clarification')
  expect(section(v1, 'Technical requirements')).not.toContain('Voting limits')
  expect(section(v1, 'Header and footer')).not.toContain('Login')
  p.review = { notes: { Budget: 'USD 500' }, instruction: 'Test this flow.', includeManual: true }
  d.theme.primary = '#ddccbb'
  p.tasks.push({ title: 'Stream the final', id: crypto.randomUUID(), link: '', done: false })
  const v2 = compile(p, 'Client', 2)
  expect(answer(v1, 'What is the budget?')).not.toContain('USD 500')
  expect(answer(v2, 'What is the budget?')).toContain('USD 500')
  expect(plain(v2)).toContain('Private client copy')
  expect(compare(v1, v2)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ heading: 'Colour palette' }),
      expect.objectContaining({ heading: 'Deliverables checklist', risk: true }),
    ]),
  )
})

it('checks grants, revocation, activity, storage policies and owner-only drafts in PostgreSQL', async () => {
  const pg = new PGlite()
  const owner = crypto.randomUUID(),
    other = crypto.randomUUID()
  try {
    await pg.exec(`create role authenticated; create role anon; create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text); alter table storage.objects enable row level security;
 create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
 grant usage on schema auth,storage to authenticated;grant select,insert on storage.objects to authenticated;`)
    await pg.query(
      "insert into auth.users values($1,$2,'owner@example.test',now()),($3,$4,'dev@example.test',now())",
      [owner, { name: 'Owner' }, other, { name: 'Dev' }],
    )
    for (const name of ['001_discovery', '002_media', '003_handover'])
      await pg.exec(readFileSync('supabase/migrations/' + name + '.sql', 'utf8'))
    const who = (id: string) => pg.exec("set role authenticated;set test.uid='" + id + "';")
    const rpc = async (cmd: object) =>
      (await pg.query<{ v: unknown }>('select br_handover($1) as v', [cmd])).rows[0].v
    const visible = async () => (await pg.query('select * from storage.objects')).rows.length
    await who(owner)
    const p = discover('A shop website')
    p.revision = 1
    await pg.query('insert into projects(id,payload) values($1,$2)', [p.id, p])
    const s = compile(p, 'Owner', 1),
      id = s.id
    const approve = { action: 'approve', snapshot: s }
    await expect(rpc(approve)).rejects.toThrow(/package/)
    await pg.query("insert into storage.objects values('br-releases',$1),('br-assets',$2)", [
      owner + '/' + id + '.zip',
      owner + '/secret',
    ])
    expect(await rpc(approve)).toBe(id)
    expect(await rpc(approve)).toBe(id)
    expect(await visible()).toBe(2)
    await who(other)
    expect(await visible()).toBe(0)
    expect(await rpc({ action: 'list' })).toEqual([])
    await expect(rpc({ action: 'read', id })).rejects.toThrow(/revoked/)
    await who(owner)
    await rpc({ action: 'invite', id, email: 'dev@example.test' })
    await who(other)
    expect(await visible()).toBe(1)
    expect((await pg.query('select * from projects')).rows).toEqual([])
    await expect(rpc({ action: 'invite', id, email: 'dev@example.test' })).rejects.toThrow()
    const post = {
      action: 'post',
      id,
      entry: { id: crypto.randomUUID(), kind: 'Accept', text: 'Project accepted' },
    }
    await rpc(post)
    await rpc(post)
    expect(await rpc({ action: 'list' })).toMatchObject([{ id, status: 'Accepted' }])
    expect(await rpc({ action: 'read', id })).toMatchObject({
      mine: false,
      grants: [],
      entries: [{ uid: other, author: 'Dev' }],
    })
    await who(owner)
    await rpc({ action: 'revoke', id, recipient: other })
    await who(other)
    expect(await visible()).toBe(0)
    await expect(rpc(post)).rejects.toThrow(/revoked/)
  } finally {
    await pg.close()
  }
}, 35000)

it('rejects oversized packages, incomplete sections and duplicate headings', () => {
  const s = compile(discover('A travel website'), 'Owner', 1)
  expect(snapshot.safeParse({ ...s, bytes: 50 * 1024 * 1024 + 1 }).success).toBe(false)
  expect(snapshot.safeParse({ ...s, sections: s.sections.slice(1) }).success).toBe(false)
  expect(snapshot.safeParse({ ...s, sections: s.sections.map(() => s.sections[0]) }).success).toBe(false)
})
