// Builds public/calendar.ics (the subscribable feed) from Supabase at deploy time.
// Run by .github/workflows/deploy.yml on every push and every 6 hours.
// Usage: VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... node scripts/build-ics.ts
import { mkdirSync, writeFileSync } from 'node:fs'
import { buildIcs } from '../src/lib/ics.ts'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
if (!url || !key) {
  console.log('build-ics: Supabase env not set, skipping feed.')
  process.exit(0)
}

async function get(table: string, order: string) {
  const res = await fetch(`${url}/rest/v1/${table}?select=*&order=${order}`, {
    headers: { apikey: key!, Authorization: `Bearer ${key}` },
  })
  if (!res.ok) throw new Error(`${table}: HTTP ${res.status} ${await res.text()}`)
  return res.json()
}

const [verticals, subClubs, events] = await Promise.all([
  get('verticals', 'sort'), get('sub_clubs', 'sort'), get('events', 'start_date'),
])
mkdirSync(new URL('../public/', import.meta.url), { recursive: true })
writeFileSync(new URL('../public/calendar.ics', import.meta.url), buildIcs(events, verticals, subClubs))
console.log(`build-ics: wrote ${events.length} events to public/calendar.ics`)
