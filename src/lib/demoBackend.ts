// Demo / local-development backend: runs the real Supabase migrations in an in-browser
// Postgres (PGlite), so every passcode check, permission rule and audit entry behaves exactly
// like production. Data lives only in this browser tab. Used when no Supabase env vars are set.
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import schema from '../../supabase/migrations/0001_schema.sql?raw'
import functions from '../../supabase/migrations/0002_functions.sql?raw'
import seed from '../../supabase/migrations/0003_seed.sql?raw'
import collabs from '../../supabase/migrations/0004_collaborations.sql?raw'
import type { CalendarData, RpcResult } from '../types'
import type { Backend } from './backend'

export const DEMO_PASSCODES: Record<string, string> = {
  admin: 'admin-demo',
  academic: 'academic-demo',
  technical: 'technical-demo',
  sports: 'sports-demo',
  cultural: 'cultural-demo',
}

const ARGS: Record<string, string[]> = {
  unlock: ['p_passcode'],
  create_event: ['p_passcode', 'p_event'],
  update_event: ['p_passcode', 'p_id', 'p_event'],
  delete_event: ['p_passcode', 'p_id'],
  upsert_blackout: ['p_passcode', 'p_blackout'],
  delete_blackout: ['p_passcode', 'p_id'],
  upsert_sub_club: ['p_passcode', 'p_club'],
  set_passcode: ['p_passcode', 'p_role', 'p_new'],
  get_audit_log: ['p_passcode', 'p_limit'],
}

export async function createDemoBackend(): Promise<Backend> {
  const db = await PGlite.create({ extensions: { pgcrypto } })
  await db.exec(`create role anon nologin; create role authenticated nologin;
    create schema extensions; grant usage on schema public to anon, authenticated;`)
  await db.exec(schema)
  await db.exec(functions)
  await db.exec(seed)
  await db.exec(collabs)
  for (const [role, pass] of Object.entries(DEMO_PASSCODES)) {
    await db.query('select private.set_passcode_raw($1, $2)', [role, pass])
  }
  const listeners = new Set<() => void>()
  // to_jsonb renders dates/timestamps as strings, exactly like PostgREST.
  const sel = async (table: string, order: string) =>
    (await db.query<{ j: unknown }>(`select to_jsonb(t) j from public.${table} t order by ${order}`)).rows.map((r) => r.j)

  return {
    kind: 'demo',
    async load() {
      const [verticals, subClubs, events, blackouts] = await Promise.all([
        sel('verticals', 'sort'),
        sel('sub_clubs', 'sort'),
        sel('events', 'start_date'),
        sel('blackouts', 'start_date'),
      ])
      return { verticals, subClubs, events, blackouts } as unknown as CalendarData
    },
    async rpc<T>(fn: string, args: Record<string, unknown>) {
      const names = ARGS[fn]
      const vals = names.map((n) => {
        const v = args[n]
        return v !== null && typeof v === 'object' ? JSON.stringify(v) : v ?? null
      })
      await db.exec(`set role anon`)
      try {
        const ph = vals.map((_, i) => `$${i + 1}`).join(', ')
        const r = await db.query<{ r: RpcResult<T> }>(`select public.${fn}(${ph}) as r`, vals)
        const res = r.rows[0].r
        if (res.ok && fn !== 'unlock' && fn !== 'get_audit_log') setTimeout(() => listeners.forEach((l) => l()), 0)
        return res
      } catch (e) {
        return { ok: false, error: (e as Error).message }
      } finally {
        await db.exec('reset role')
      }
    },
    subscribe(onChange, onStatus) {
      listeners.add(onChange)
      onStatus(true)
      return () => { listeners.delete(onChange) }
    },
  }
}
