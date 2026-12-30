import { PGlite } from '@electric-sql/pglite'
import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { discover } from '../src/discovery'
it('enforces isolated projects and immutable revision history in PostgreSQL', async () => {
  const pg = new PGlite()
  const owner = crypto.randomUUID(),
    other = crypto.randomUUID()
  try {
    await pg.exec(
      "create role authenticated; create role anon; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;grant usage on schema auth to authenticated;",
    )
    await pg.query('insert into auth.users values($1),($2)', [owner, other])
    await pg.exec(readFileSync('supabase/migrations/001_discovery.sql', 'utf8'))
    await pg.exec("set role authenticated;set test.uid='" + owner + "';")
    const p = discover('An e-commerce website')
    p.revision = 1
    await pg.query('insert into projects(id,payload) values($1,$2)', [p.id, p])
    await expect(
      pg.query('update projects set payload=$1,revision=2', [{ ...p, request: 'different' }]),
    ).rejects.toThrow('Invalid revision')
    await expect(
      pg.query('update projects set payload=$1,revision=2', [
        { ...p, items: [{ ...p.items[0], quote: 'invented' }] },
      ]),
    ).rejects.toThrow('Invalid evidence')
    await pg.query('update projects set payload=$1,revision=2', [{ ...p, name: 'Changed', revision: 2 }])
    expect((await pg.query('select * from project_history')).rows).toHaveLength(2)
    await pg.exec("set test.uid='" + other + "';")
    expect((await pg.query('select * from projects')).rows).toHaveLength(0)
    expect((await pg.query('select * from project_history')).rows).toHaveLength(0)
    expect((await pg.query('delete from projects returning id')).rows).toHaveLength(0)
    await expect(
      pg.query('insert into projects(id,owner,payload) values($1,$2,$3)', [p.id, owner, p]),
    ).rejects.toThrow(/row-level security/)
  } finally {
    await pg.close()
  }
}, 30000)
