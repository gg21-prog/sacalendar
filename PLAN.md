# Plan (as agreed before building)

## Stack
- **Frontend:** Vite + React + TypeScript, static, on GitHub Pages via Actions. The calendar views are
  custom-built rather than a calendar library, because multi-day bar lanes and the "empty space = add"
  hit target need fine control. `date-fns` handles date maths; `@supabase/supabase-js` talks to the
  database.
- **Backend:** Supabase Postgres + Realtime. Anon gets `SELECT` only. Every write goes through a
  `SECURITY DEFINER` function that checks the passcode against bcrypt hashes (pgcrypto).
- **Ops:** `deploy.yml` builds on push and every 6 h, regenerating the subscribable `calendar.ics`.
  `keepalive.yml` pings Supabase every 3 days.
- **Demo / dev:** with no env vars, the same migrations run in in-browser PGlite.

## Schema
| Table | Purpose |
|---|---|
| `verticals` | id, name, color (Okabe–Ito), icon, sort |
| `sub_clubs` | vertical_id, name, short_name, sort, active. Admin-editable. |
| `events` | title, vertical, sub_club (nullable = vertical-wide), start/end date, optional times, venue, organiser name/contact, faculty, status enum, description, link, created_at, updated_at, updated_by_vertical |
| `blackouts` | exam / holiday / other ranges (grey band) |
| `audit_log` | actor, action, entity, entity_id, before/after jsonb, at. Read only via `get_audit_log`. |
| `private.passcodes` | role → bcrypt hash. Schema not exposed to the API. |
| `private.auth_failures` | per-IP failures for the 1.5 s delay + lockout after 8 in 15 min |

RPCs return `{ok, error, data}` rather than raising, so failed attempts persist for rate limiting.

## Files
See the *Project layout* section in README.md.
