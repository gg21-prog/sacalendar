# VJTI Student Activities Calendar

A shared calendar of student activities across the four verticals: Academic, Technical, Sports and Cultural.

- **Faculty** open the link and see everything, read-only, with no login.
- **Club heads** unlock editing with their vertical's passcode. They can then reserve dates for their
  own vertical's events.
- The **admin** passcode can edit every vertical, manage exam/holiday blackouts and sub-clubs, change
  passcodes and see the full change history.

Built with Vite + React + TypeScript and hosted on GitHub Pages. Data lives in Supabase (Postgres), so
every device sees the same calendar, and changes appear live through Supabase Realtime.

> **Try it without Supabase:** `npm install && npm run dev`. With no Supabase env vars, the app runs in
> **demo mode**: the real SQL migrations run in an in-browser Postgres (PGlite), so passcode checks and
> permissions behave exactly as in production. Demo passcodes are shown on the page. Data resets on reload.

---

## 1. Supabase setup (one time, ~10 minutes)

1. Create a free project at <https://supabase.com> (region **Mumbai / ap-south-1** is closest).
2. Open **SQL Editor** and run the three files in `supabase/migrations/` **in order**. Paste each file's
   contents and click *Run*:
   1. `0001_schema.sql`: tables, row-level security, grants, realtime
   2. `0002_functions.sql`: the passcode-checked write functions
   3. `0003_seed.sql`: verticals, sub-clubs, and the events transcribed from the marked-up calendar
      (see `seed_review.md`)

   With the Supabase CLI you can instead run `supabase link --project-ref <ref>` and then `supabase db push`.
3. **Set the initial passcodes.** Run this in the SQL Editor, using your own passcodes of at least 8
   characters, each one different:
   ```sql
   select private.set_passcode_raw('admin',     'CHANGE-ME-admin');
   select private.set_passcode_raw('academic',  'CHANGE-ME-acad');
   select private.set_passcode_raw('technical', 'CHANGE-ME-tech');
   select private.set_passcode_raw('sports',    'CHANGE-ME-sports');
   select private.set_passcode_raw('cultural',  'CHANGE-ME-cult');
   ```
   Only bcrypt hashes are stored. The SQL Editor keeps query history, though, so treat these as
   **temporary**. Right after deploying, log in as admin and change all five from **Admin → Passcodes**
   (section 3).
4. **Check that the private schema is not exposed.** Under **Project Settings → API → Exposed schemas**,
   the list should be only `public` (and `graphql_public`). It must **not** include `private`. That is
   the default.
5. **Check Realtime.** Under **Database → Publications → supabase_realtime**, the `events`, `blackouts`
   and `sub_clubs` tables should be enabled. The migration does this.
6. Copy the **Project URL** and the **anon / publishable key** from **Project Settings → API**. Both are
   public by design. Never use the `service_role` / secret key anywhere in this project.

### Local development

```bash
cp .env.example .env.local      # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev                     # http://localhost:5173
npm run test:sql                # security tests for the migrations (runs in-memory Postgres)
```

## 2. Deploy to GitHub Pages

1. Push this folder to a GitHub repository (branch `main`).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. **Settings → Secrets and variables → Actions → Variables tab → New repository variable.** Add:
   - `VITE_SUPABASE_URL` = `https://<ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = the anon / publishable key

   These are *variables*, not secrets, because both values are public. No secret is stored in the repo.
4. Push to `main`, or run **Actions → Deploy to GitHub Pages → Run workflow**. The site is published at
   `https://<user>.github.io/<repo>/`.

Workflows:

| Workflow | When | What |
|---|---|---|
| `deploy.yml` | every push to `main`, every 6 h, manual | builds `calendar.ics` from Supabase, builds the site, deploys |
| `keepalive.yml` | every 3 days, manual | pings Supabase so the free project never pauses (free projects pause after 7 idle days) |

> GitHub **disables scheduled workflows in a public repo after 60 days without commits**. If that
> happens, GitHub emails you. Re-enable the workflows from the Actions tab, or push any small commit.
> The 6-hourly deploy also counts as Supabase activity.

### Subscribable feed and exports

- **Subscribe:** `https://<user>.github.io/<repo>/calendar.ics`. Add it in Google Calendar via
  *Other calendars → From URL*, or in Outlook / Apple Calendar. The deploy workflow regenerates it
  every 6 hours and on every push. The **Export** menu has a copy button and a `webcal://` link.
- **Download .ics:** Export → current filters, or everything.
- **Print / PDF:** Export → Print. Month view prints landscape with every event shown (no "+N more").
  The Agenda view gives a clean list.

## 3. Passcodes: set and rotate

- **From the app (normal way):** unlock with the admin passcode, then go to **Admin → Passcodes**, pick
  a vertical (or Admin), and enter the new passcode twice. Anyone still using the old passcode is
  locked out at their next save and asked to unlock again. The change is recorded in the history
  (the passcode itself never is).
- **Break-glass (forgot the admin passcode):** in the Supabase SQL Editor, run
  `select private.set_passcode_raw('admin', 'new-passcode-here');`
- Each passcode must be unique. The server refuses a passcode that another vertical already uses.

### How the security works

- The browser only has the **anon key**, which gives `SELECT` on `verticals`, `sub_clubs`, `events` and
  `blackouts`. Insert, update and delete are revoked, and RLS has no write policies.
- Every write calls a `SECURITY DEFINER` Postgres function (`create_event`, `update_event`,
  `delete_event`, `upsert_blackout`, `upsert_sub_club`, `set_passcode`, …). It receives the passcode and
  checks it against bcrypt hashes in `private.passcodes` using pgcrypto. Only then does it write.
- A vertical passcode can only create, edit or delete rows whose `vertical_id` is its own. The check runs
  on both the existing row and the new values, so an event can't be moved into another vertical either.
  Sub-clubs must belong to the same vertical.
- **Rate limiting:** every wrong passcode costs 1.5 s. After 8 wrong attempts in 15 minutes from one
  client IP, that client is locked out for 15 minutes, even with the right passcode.
- Every write is recorded in `audit_log` (who, action, before/after JSON, timestamp). Anon cannot read
  that table. Admins see it in **Admin → History**.
- The editing passcode is kept in `sessionStorage` only, so it is cleared when the tab closes. The
  server re-checks it on every write. The client never decides permissions: the Edit and Delete buttons
  are just convenience.

`npm run test:sql` checks all of the above against the real migration files.

## 4. Extend or change the date range

The range is **1 Jan – 30 Apr 2027** by default. Either:

- edit `rangeStart` / `rangeEnd` in `src/config.ts` and push; **or**
- set the repository variables `VITE_RANGE_START` / `VITE_RANGE_END` (format `YYYY-MM-DD`) and re-run
  the deploy workflow. No code change is needed.

The database has no date limits, so nothing changes in Supabase.

## 5. Day-to-day use

| Who | How |
|---|---|
| Faculty / viewers | Open the link. Click any event for details. Use the filter chips, sub-club filter and search. Switch between Month, Week and Agenda views. |
| Club heads | Click **Club login** and enter the vertical passcode. The badge then shows *Editing as &lt;vertical&gt;*. Click the empty part of a day to add an event; drag across days, or click then shift-click, for a multi-day event. Click your own event to Edit or Delete it. Other verticals' events stay read-only. |
| Phones | Tap a date to open the day sheet, which lists that day's events and has *Add event* when unlocked. |
| Admin | Same as a club head, for every vertical. Also has **Admin**: exams & holidays (grey bands), sub-clubs (add, rename, hide), passcodes and history. |

Events on the same date simply stack. There are no clash warnings, by design. Tentative events are
dashed and italic with a "?". Cancelled events are struck through. Each vertical has a colour from the
colourblind-safe Okabe–Ito palette, plus its own icon and name on every event, so colour is never the
only cue.

## Project layout

```
supabase/migrations/   0001_schema.sql · 0002_functions.sql · 0003_seed.sql
src/
  config.ts            date range, timezone, Supabase env
  App.tsx              layout, state, overlays
  components/          CalendarGrid (month/week), ListView, EventChip, EventDrawer, EventForm,
                       DaySheet, Filters, Legend, ExportMenu, UnlockDialog, AdminPanel, Modal, Icons
  hooks/               useCalendarData (load + realtime), useSession (passcode session), useMediaQuery
  lib/                 backend (Supabase / demo), dates, layout (multi-day lane packing), ics, format
scripts/               build-ics.ts (feed), test-sql.mjs (security tests)
.github/workflows/     deploy.yml, keepalive.yml
seed_review.md         seed entries that need a human check
TESTING.md             manual acceptance checklist
```

All dates are calendar dates in **Asia/Kolkata**. "Today" is computed in IST whatever the viewer's
device timezone is, and the .ics feed uses `TZID=Asia/Kolkata`.
