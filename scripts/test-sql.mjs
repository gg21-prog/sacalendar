// Runs the migrations in an in-memory Postgres (PGlite) that mimics Supabase's roles and
// default grants, then checks the security rules. Usage: npm run test:sql
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const dir = new URL('../supabase/migrations/', import.meta.url).pathname
const db = new PGlite({ extensions: { pgcrypto } })

// --- mimic Supabase -------------------------------------------------------
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema extensions;
  grant usage on schema public to anon, authenticated;
  -- Supabase grants everything on new public tables/functions to the API roles by default;
  -- the migration must take that back.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  create publication supabase_realtime;
`)

for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(join(dir, f), 'utf8'))
}
await db.exec(`
  select private.set_passcode_raw('admin', 'admin-pass-1');
  select private.set_passcode_raw('technical', 'tech-pass-1');
  select private.set_passcode_raw('cultural', 'cult-pass-1');
`)

let failed = 0
const ok = (cond, name) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`)
  if (!cond) failed++
}
const asAnon = async (sql, params) => {
  await db.exec(`set role anon; select set_config('request.headers', '{"x-forwarded-for":"10.0.0.${Math.floor(Math.random() * 200)}"}', false);`)
  try {
    return await db.query(sql, params)
  } finally {
    await db.exec('reset role')
  }
}
const denied = async (sql, name) => {
  try {
    const r = await asAnon(sql)
    // UPDATE/DELETE under RLS with no policy affect 0 rows rather than erroring.
    ok(r.affectedRows === 0 && (r.rows?.length ?? 0) === 0, `${name} (no rows touched)`)
  } catch (e) {
    ok(/permission denied|row-level security/.test(e.message), `${name} (${e.message.split('\n')[0]})`)
  }
}
const rpc = async (fn, ...args) => {
  const ph = args.map((_, i) => `$${i + 1}`).join(', ')
  const r = await asAnon(`select public.${fn}(${ph}) as r`, args)
  return r.rows[0].r
}

// --- seed sanity ----------------------------------------------------------
const seed = readFileSync(join(dir, '0003_seed.sql'), 'utf8')
const seedRows = [...seed.matchAll(/^\s*\('([^']+)', '(\w+)', (null|'[^']+'), '2027-[^']+', '2027-[^']+', '(?:tentative|confirmed)'/gm)]
const expectedNullClubs = seedRows.filter((m) => m[3] === 'null').length
const { rows: [cnt] } = await db.query(`select count(*)::int n, count(*) filter (where sub_club_id is null)::int nulls from events`)
ok(cnt.n === seedRows.length, `seed: ${cnt.n} events inserted (expected ${seedRows.length})`)
ok(cnt.nulls === expectedNullClubs, `seed: every named sub-club matched (${cnt.nulls} vertical-wide)`)
const { rows: [bad] } = await db.query(`select count(*)::int n from events where end_date < start_date`)
ok(bad.n === 0, 'seed: no inverted date ranges')

// --- anon reads, cannot write directly -------------------------------------
const read = await asAnon('select count(*)::int n from events')
ok(read.rows[0].n > 0, 'anon can SELECT events')
const anyId = (await db.query('select id from events limit 1')).rows[0].id
await denied(`insert into events (title, vertical_id, start_date, end_date, updated_by_vertical) values ('x','technical','2027-01-01','2027-01-01','x')`, 'anon cannot INSERT events')
await denied(`update events set title = 'hacked' where id = '${anyId}'`, 'anon cannot UPDATE events')
await denied(`delete from events where id = '${anyId}'`, 'anon cannot DELETE events')
await denied(`insert into blackouts (title, start_date, end_date) values ('x','2027-01-01','2027-01-01')`, 'anon cannot INSERT blackouts')
await denied(`insert into sub_clubs (vertical_id, name) values ('technical','x')`, 'anon cannot INSERT sub_clubs')
await denied(`insert into audit_log (actor, action, entity) values ('x','x','x')`, 'anon cannot INSERT audit_log')
await denied(`select * from audit_log`, 'anon cannot read audit_log directly')
await denied(`select * from private.passcodes`, 'anon cannot read passcode hashes')
await denied(`select private.authenticate('x')`, 'anon cannot call private functions')
await denied(`select private.set_passcode_raw('admin','whatever123')`, 'anon cannot call set_passcode_raw')
const stillThere = (await db.query(`select title from events where id = $1`, [anyId])).rows[0]
ok(stillThere && stillThere.title !== 'hacked', 'event untouched after direct write attempts')

// --- passcodes --------------------------------------------------------------
let t0 = Date.now()
let r = await rpc('unlock', 'wrong-pass')
ok(!r.ok && r.error === 'Wrong passcode.', 'wrong passcode rejected')
ok(Date.now() - t0 >= 1400, `wrong passcode delayed (${Date.now() - t0} ms)`)
r = await rpc('unlock', 'tech-pass-1')
ok(r.ok && r.data.role === 'technical', 'vertical passcode unlocks its vertical')
r = await rpc('unlock', 'admin-pass-1')
ok(r.ok && r.data.role === 'admin', 'admin passcode unlocks admin')

// --- vertical isolation -----------------------------------------------------
r = await rpc('create_event', 'tech-pass-1', JSON.stringify({ title: 'Test hack', start_date: '2027-04-10', end_date: '2027-04-11', status: 'confirmed' }))
ok(r.ok && r.data.vertical_id === 'technical' && r.data.updated_by_vertical === 'technical', 'technical can create (vertical defaults to own)')
const techId = r.data?.id
r = await rpc('create_event', 'tech-pass-1', JSON.stringify({ title: 'Sneaky', vertical_id: 'cultural', start_date: '2027-04-10' }))
ok(!r.ok, `technical cannot create a cultural event (${r.error})`)
const cultClub = (await db.query(`select id from sub_clubs where vertical_id='cultural' limit 1`)).rows[0].id
r = await rpc('create_event', 'tech-pass-1', JSON.stringify({ title: 'Wrong club', sub_club_id: cultClub, start_date: '2027-04-10' }))
ok(!r.ok, `technical cannot use a cultural sub-club (${r.error})`)
r = await rpc('create_event', 'tech-pass-1', JSON.stringify({ title: 'Backwards', start_date: '2027-04-10', end_date: '2027-04-09' }))
ok(!r.ok && /End date/.test(r.error), `end before start rejected (${r.error})`)
r = await rpc('create_event', 'tech-pass-1', JSON.stringify({ title: 'Bad link', start_date: '2027-04-10', link: 'javascript:alert(1)' }))
ok(!r.ok, `non-http link rejected (${r.error})`)

const cultId = (await db.query(`select id from events where vertical_id='cultural' limit 1`)).rows[0].id
r = await rpc('update_event', 'tech-pass-1', cultId, JSON.stringify({ title: 'pwned', start_date: '2027-01-01' }))
ok(!r.ok, `technical cannot edit a cultural event (${r.error})`)
r = await rpc('delete_event', 'tech-pass-1', cultId)
ok(!r.ok, `technical cannot delete a cultural event (${r.error})`)
r = await rpc('update_event', 'tech-pass-1', techId, JSON.stringify({ title: 'Moved', vertical_id: 'cultural', start_date: '2027-04-10' }))
ok(!r.ok, 'technical cannot move its event into another vertical')
r = await rpc('update_event', 'tech-pass-1', techId, JSON.stringify({ title: 'Test hack v2', start_date: '2027-04-10', end_date: '2027-04-12', start_time: '10:00', end_time: '17:00' }))
ok(r.ok && r.data.title === 'Test hack v2' && r.data.end_date === '2027-04-12', 'technical can edit own event')
r = await rpc('delete_event', 'cult-pass-1', techId)
ok(!r.ok, 'cultural cannot delete technical event')
r = await rpc('delete_event', 'tech-pass-1', techId)
ok(r.ok, 'technical can delete own event')
r = await rpc('update_event', 'admin-pass-1', cultId, JSON.stringify({ title: 'Admin edit', start_date: '2027-01-07', status: 'confirmed' }))
ok(r.ok && r.data.vertical_id === 'cultural' && r.data.updated_by_vertical === 'admin', 'admin can edit any vertical (vertical preserved)')
r = await rpc('update_event', 'wrong', cultId, JSON.stringify({ title: 'x', start_date: '2027-01-07' }))
ok(!r.ok, 'wrong passcode cannot edit')

// --- collaborations ------------------------------------------------------
{
  const club = async (short) => (await db.query(`select id from sub_clubs where coalesce(short_name, name) = $1`, [short])).rows[0].id
  const [coc, sra, media] = [await club('CoC'), await club('SRA'), await club('Media')]
  let c = await rpc('create_event', 'tech-pass-1', JSON.stringify({ title: 'Collab night', sub_club_id: coc, start_date: '2027-04-15',
    collab_sub_club_ids: [sra, media, coc, sra], collab_vertical_ids: ['sports', 'technical'] }))
  ok(c.ok && c.data.collab_sub_club_ids.length === 2 && !c.data.collab_sub_club_ids.includes(coc) &&
     JSON.stringify(c.data.collab_vertical_ids) === '["sports"]', 'collaborators saved, deduped, lead removed')
  const collabId = c.data?.id
  c = await rpc('create_event', 'tech-pass-1', JSON.stringify({ title: 'Bad collab', start_date: '2027-04-15', collab_vertical_ids: ['nonsense'] }))
  ok(!c.ok, `unknown collaborating vertical rejected (${c.error})`)
  c = await rpc('create_event', 'tech-pass-1', JSON.stringify({ title: 'Bad collab', start_date: '2027-04-15', collab_sub_club_ids: ['00000000-0000-0000-0000-000000000000'] }))
  ok(!c.ok, `unknown collaborating sub-club rejected (${c.error})`)
  c = await rpc('update_event', 'cult-pass-1', collabId, JSON.stringify({ title: 'Hijack', start_date: '2027-04-15' }))
  ok(!c.ok, `collaborating vertical cannot edit the lead's event (${c.error})`)
  c = await rpc('delete_event', 'cult-pass-1', collabId)
  ok(!c.ok, 'collaborating vertical cannot delete the lead\'s event')
  c = await rpc('update_event', 'tech-pass-1', collabId, JSON.stringify({ title: 'Collab night v2', sub_club_id: coc, start_date: '2027-04-15' }))
  ok(c.ok && c.data.collab_sub_club_ids.length === 2 && c.data.collab_vertical_ids[0] === 'sports', 'update without collab keys keeps collaborators')
  c = await rpc('update_event', 'tech-pass-1', collabId, JSON.stringify({ title: 'Collab night v3', sub_club_id: coc, start_date: '2027-04-15', collab_sub_club_ids: [], collab_vertical_ids: [] }))
  ok(c.ok && c.data.collab_sub_club_ids.length === 0 && c.data.collab_vertical_ids.length === 0, 'collaborators can be cleared')
  await denied(`update events set collab_vertical_ids = '{cultural}' where id = '${collabId}'`, 'anon cannot edit collaborators directly')
}

// --- admin-only -------------------------------------------------------------
r = await rpc('upsert_blackout', 'tech-pass-1', JSON.stringify({ title: 'x', start_date: '2027-04-01' }))
ok(!r.ok, 'vertical cannot add blackout')
r = await rpc('upsert_blackout', 'admin-pass-1', JSON.stringify({ title: 'Holi', kind: 'holiday', start_date: '2027-03-22' }))
ok(r.ok, 'admin can add blackout')
r = await rpc('set_passcode', 'tech-pass-1', 'technical', 'new-tech-pass')
ok(!r.ok, 'vertical cannot change passcodes')
r = await rpc('set_passcode', 'admin-pass-1', 'technical', 'cult-pass-1')
ok(!r.ok, 'passcode reuse across verticals rejected')
r = await rpc('set_passcode', 'admin-pass-1', 'technical', 'new-tech-pass')
ok(r.ok, 'admin can rotate a vertical passcode')
r = await rpc('unlock', 'tech-pass-1')
ok(!r.ok, 'old passcode stops working after rotation')
r = await rpc('upsert_sub_club', 'admin-pass-1', JSON.stringify({ vertical_id: 'technical', name: 'Quantum Club', short_name: 'QC' }))
ok(r.ok, 'admin can add a sub-club')
r = await rpc('upsert_sub_club', 'admin-pass-1', JSON.stringify({ id: r.data.id, name: 'Quantum Computing Club', short_name: 'QCC' }))
ok(r.ok && r.data.name === 'Quantum Computing Club', 'admin can rename a sub-club')
r = await rpc('get_audit_log', 'new-tech-pass')
ok(!r.ok, 'vertical cannot read audit log')
r = await rpc('get_audit_log', 'admin-pass-1')
const actions = (r.data ?? []).map((a) => `${a.actor}:${a.action}:${a.entity}`)
ok(r.ok && actions.includes('technical:create:events') && actions.includes('technical:delete:events') &&
   actions.includes('admin:update:events') && actions.includes('admin:set_passcode:passcodes'),
   `audit log records writes (${actions.length} entries)`)
ok(!JSON.stringify(r.data).includes('$2a$'), 'audit log never contains passcode hashes')

// --- lockout ------------------------------------------------------------------
await db.exec(`set role anon; select set_config('request.headers', '{"x-forwarded-for":"6.6.6.6"}', false);`)
let last
for (let i = 0; i < 9; i++) last = (await db.query(`select public.unlock('nope') r`)).rows[0].r
const lockedGood = (await db.query(`select public.unlock('admin-pass-1') r`)).rows[0].r
await db.exec('reset role')
ok(/Too many/.test(last.error), 'lockout after repeated wrong passcodes')
ok(!lockedGood.ok, 'locked-out client cannot unlock even with the right passcode')

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
