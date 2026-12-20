import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { addMonths, addWeeks } from 'date-fns'
import { CONFIG, DEMO_MODE } from './config'
import { useCalendarData } from './hooks/useCalendarData'
import { useMediaQuery } from './hooks/useMediaQuery'
import { useSession } from './hooks/useSession'
import { clampIso, fmt, fmtRange, monthStart, toDate, toIso, todayIst, weekDays } from './lib/dates'
import { clubLabel, collaborators, involvedVerticals, makeLookup, roleLabel } from './lib/format'
import { buildIcs } from './lib/ics'
import type { CalEvent, EventInput } from './types'
import { AdminPanel } from './components/AdminPanel'
import { MonthView, WeekView } from './components/CalendarGrid'
import { ConfirmDialog } from './components/ConfirmDialog'
import { DaySheet } from './components/DaySheet'
import { EventDrawer } from './components/EventDrawer'
import { EventForm } from './components/EventForm'
import { ExportMenu } from './components/ExportMenu'
import { Filters, type FilterState } from './components/Filters'
import { Icon } from './components/Icons'
import { Legend } from './components/Legend'
import { ListView } from './components/ListView'
import { UnlockDialog } from './components/UnlockDialog'
import { HelpDialog } from './components/HelpDialog'

type View = 'month' | 'week' | 'list'

type Overlay =
  | { kind: 'event'; id: string }
  | { kind: 'form'; event?: CalEvent; start?: string; end?: string }
  | { kind: 'day'; day: string; variant: 'sheet' | 'dialog' }
  | { kind: 'delete'; event: CalEvent }
  | { kind: 'unlock' }
  | { kind: 'admin' }
  | { kind: 'help' }
  | null

const initialView = (): View => {
  const v = localStorage.getItem('vjti-cal-view')
  return v === 'week' || v === 'list' ? v : 'month'
}

export default function App() {
  const { data, loading, error, live, backend } = useCalendarData()
  const { role, unlock, lock, call } = useSession(backend)
  const isMobile = useMediaQuery('(max-width: 700px)')
  const today = todayIst()
  const [view, setView] = useState<View>(initialView)
  const [focus, setFocus] = useState(() => clampIso(today, CONFIG.rangeStart, CONFIG.rangeEnd))
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [filters, setFilters] = useState<FilterState>({ hiddenVerticals: new Set(), clubs: new Set(), search: '', showBlackouts: true })
  const [theme, setTheme] = useState<'light' | 'dark' | null>(() => localStorage.getItem('vjti-cal-theme') as 'light' | 'dark' | null)
  const [toast, setToast] = useState<string | null>(null)
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    const before = () => setPrinting(true)
    const after = () => setPrinting(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after) }
  }, [])
  useEffect(() => { localStorage.setItem('vjti-cal-view', view) }, [view])
  useEffect(() => {
    if (theme) { document.documentElement.dataset.theme = theme; localStorage.setItem('vjti-cal-theme', theme) }
  }, [theme])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const lk = useMemo(() => makeLookup(data.verticals, data.subClubs), [data.verticals, data.subClubs])

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    return data.events.filter((e) => {
      // An event shows if any vertical involved (lead or collaborator) is visible.
      if (![...involvedVerticals(e, lk)].some((v) => !filters.hiddenVerticals.has(v))) return false
      if (filters.clubs.size && ![e.sub_club_id, ...(e.collab_sub_club_ids ?? [])].some((id) => id && filters.clubs.has(id))) return false
      if (!q) return true
      const club = lk.club(e.sub_club_id)
      const co = collaborators(e, lk).flatMap((c) => [c.label, c.club?.name, c.vertical?.name])
      return [e.title, e.venue, e.organiser_name, e.faculty_in_charge, e.description, club?.name, clubLabel(club), lk.vertical(e.vertical_id)?.name, ...co]
        .some((s) => s?.toLowerCase().includes(q))
    })
  }, [data.events, filters, lk])
  const blackouts = filters.showBlackouts ? data.blackouts : []

  const canEdit = useCallback((e: CalEvent) => role === 'admin' || role === e.vertical_id, [role])

  // ---- navigation ------------------------------------------------------------
  const step = (dir: 1 | -1) => {
    const d = toDate(focus)
    const next = toIso(view === 'week' ? addWeeks(d, dir) : addMonths(d, dir))
    const lo = view === 'week' ? weekDays(CONFIG.rangeStart)[0] : monthStart(CONFIG.rangeStart)
    setFocus(clampIso(view === 'month' ? monthStart(next) : next, lo, CONFIG.rangeEnd))
  }
  const atStart = view === 'week' ? weekDays(focus)[0] <= CONFIG.rangeStart : monthStart(focus) <= monthStart(CONFIG.rangeStart)
  const atEnd = view === 'week' ? weekDays(focus)[6] >= CONFIG.rangeEnd : monthStart(focus) >= monthStart(CONFIG.rangeEnd)
  const heading = view === 'month' ? fmt(focus, 'MMMM yyyy')
    : view === 'week' ? fmtRange(weekDays(focus)[0], weekDays(focus)[6], true)
    : `${fmt(CONFIG.rangeStart, 'MMM yyyy')} – ${fmt(CONFIG.rangeEnd, 'MMM yyyy')}`

  // ---- actions ---------------------------------------------------------------
  const openEvent = useCallback((e: CalEvent) => setOverlay({ kind: 'event', id: e.id }), [])
  const onAdd = useCallback((start: string, end: string) => {
    if (role) setOverlay({ kind: 'form', start, end })
  }, [role])
  const onDay = useCallback((day: string) => setOverlay({ kind: 'day', day, variant: 'sheet' }), [])
  const onMore = useCallback((day: string) => setOverlay({ kind: 'day', day, variant: 'dialog' }), [])

  const saveEvent = async (input: EventInput, id?: string) => {
    const res = id
      ? await call<CalEvent>('update_event', { p_id: id, p_event: input })
      : await call<CalEvent>('create_event', { p_event: input })
    if (res.ok) setToast(id ? 'Event updated' : 'Event added')
    return res
  }

  const downloadIcs = (filteredOnly: boolean) => {
    const ics = buildIcs(filteredOnly ? filtered : data.events, data.verticals, data.subClubs)
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'vjti-student-activities.ics' })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const drawerEvent = overlay?.kind === 'event' ? data.events.find((e) => e.id === overlay.id) : undefined
  // If the open event was deleted on another device, close the drawer.
  useEffect(() => {
    if (overlay?.kind === 'event' && !loading && !drawerEvent) setOverlay(null)
  }, [overlay, drawerEvent, loading])

  const gridProps = {
    focus, events: filtered, blackouts, lk, today, canAdd: !!role && !printing, isMobile: isMobile && !printing, printing,
    onOpenEvent: openEvent, onAdd, onDay, onMore: (day: string) => onMore(day),
  }
  const myVertical = role && role !== 'admin' ? data.verticals.find((v) => v.id === role) : undefined
  const todayInRange = clampIso(today, CONFIG.rangeStart, CONFIG.rangeEnd)

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden><Icon name="calendar" size={20} /></div>
          <div>
            <h1>{CONFIG.title}</h1>
            <p className="subtitle">{fmt(CONFIG.rangeStart, 'MMM')} – {fmt(CONFIG.rangeEnd, 'MMM yyyy')} · All times IST</p>
          </div>
        </div>
        <div className="top-actions">
          <span className={`live${live ? ' on' : ''}`} title={live ? 'Live: changes from other devices appear automatically' : 'Connecting…'}>
            <span className="dot" />{DEMO_MODE ? 'Demo' : live ? 'Live' : 'Offline'}
          </span>
          <button className="icon-btn" aria-label="Help" title="Help" onClick={() => setOverlay({ kind: 'help' })}><Icon name="help" /></button>
          <button className="icon-btn" aria-label="Toggle dark mode" onClick={() => {
            const dark = theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
            setTheme(dark ? 'light' : 'dark')
          }}><Icon name="moon" /></button>
          <ExportMenu onDownloadIcs={downloadIcs} onPrint={() => window.print()} />
          {role === 'admin' && <button className="btn" onClick={() => setOverlay({ kind: 'admin' })}><Icon name="settings" /> <span className="hide-sm">Admin</span></button>}
          {role ? (
            <span className="badge-editing" style={{ '--c': myVertical?.color ?? 'var(--accent)' } as CSSProperties}>
              {myVertical ? <Icon name={myVertical.icon} size={14} /> : <Icon name="unlock" size={14} />}
              <span>Editing as <strong>{roleLabel(role, data.verticals)}</strong></span>
              <button className="link-btn" onClick={lock} aria-label="Lock editing">Lock</button>
            </span>
          ) : (
            <button className="btn primary" onClick={() => setOverlay({ kind: 'unlock' })}><Icon name="lock" /> <span>Club login</span></button>
          )}
        </div>
      </header>

      {DEMO_MODE && (
        <div className="banner">
          Demo mode: no Supabase project configured, so this runs on an in-browser database. Changes are lost on reload.
          Passcodes: <code>admin-demo</code>, <code>technical-demo</code>, <code>cultural-demo</code>, <code>sports-demo</code>, <code>academic-demo</code>.
        </div>
      )}

      <div className="toolbar">
        <div className="nav">
          {view !== 'list' && <>
            <button className="icon-btn" onClick={() => step(-1)} disabled={atStart} aria-label="Previous"><Icon name="chevronLeft" /></button>
            <button className="btn small" onClick={() => setFocus(todayInRange)}>Today</button>
            <button className="icon-btn" onClick={() => step(1)} disabled={atEnd} aria-label="Next"><Icon name="chevronRight" /></button>
          </>}
          <h2 className="heading">{heading}</h2>
        </div>
        <div className="toolbar-right">
          <label className="search">
            <Icon name="search" size={16} />
            <input type="search" placeholder="Search events, clubs, venues…" value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })} aria-label="Search" />
          </label>
          <div className="seg" role="tablist" aria-label="View">
            {(['month', 'week', 'list'] as const).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'active' : ''} onClick={() => setView(v)}>
                {v === 'list' ? 'Agenda' : v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Filters verticals={data.verticals} subClubs={data.subClubs} value={filters} onChange={setFilters} />

      {role && !isMobile && view !== 'list' && (
        <p className="edit-hint">
          Click empty space in a day to add {myVertical ? `a ${myVertical.name}` : 'an'} event. Drag across days (or click, then shift-click) for a multi-day event.
        </p>
      )}
      {role && view === 'list' && (
        <div className="edit-hint"><button className="btn small primary" onClick={() => onAdd(todayInRange, todayInRange)}><Icon name="plus" size={14} /> Add event</button></div>
      )}

      <main className="main" aria-busy={loading}>
        {error && <div className="error-box" role="alert">Couldn't load the calendar: {error}</div>}
        {loading && !error ? <div className="loading">Loading calendar…</div> : (
          <>
            <div className="print-title">{CONFIG.title} — {heading}</div>
            {view === 'month' && <MonthView {...gridProps} />}
            {view === 'week' && <WeekView {...gridProps} />}
            {view === 'list' && <ListView events={filtered} blackouts={blackouts} lk={lk} today={today} onOpenEvent={openEvent} />}
          </>
        )}
      </main>

      <footer className="footer">
        <Legend verticals={data.verticals} />
        <p className="muted small">Several events can share a day; they simply stack. The faculty view is read-only. Club heads log in with their vertical's passcode to add or change events.</p>
      </footer>

      {overlay?.kind === 'event' && drawerEvent && (
        <EventDrawer
          event={drawerEvent} lk={lk} canEdit={canEdit(drawerEvent)}
          onClose={() => setOverlay(null)}
          onEdit={() => setOverlay({ kind: 'form', event: drawerEvent })}
          onDelete={() => setOverlay({ kind: 'delete', event: drawerEvent })}
        />
      )}
      {overlay?.kind === 'form' && role && (
        <EventForm role={role} verticals={data.verticals} subClubs={data.subClubs}
          initial={overlay} onClose={() => setOverlay(null)} onSave={saveEvent} />
      )}
      {overlay?.kind === 'day' && (
        <DaySheet day={overlay.day} events={filtered} blackouts={blackouts} lk={lk} canAdd={!!role} variant={overlay.variant}
          onClose={() => setOverlay(null)} onOpenEvent={openEvent} onAdd={() => onAdd(overlay.day, overlay.day)} />
      )}
      {overlay?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete event"
          message={<>Delete <strong>{overlay.event.title}</strong> on {fmtRange(overlay.event.start_date, overlay.event.end_date, true)}?</>}
          confirmLabel="Delete"
          onClose={() => setOverlay(null)}
          onConfirm={async () => {
            const r = await call('delete_event', { p_id: overlay.event.id })
            if (r.ok) { setToast('Event deleted'); return null }
            return r.error
          }}
        />
      )}
      {overlay?.kind === 'unlock' && <UnlockDialog onClose={() => setOverlay(null)} unlock={unlock} />}
      {overlay?.kind === 'admin' && role === 'admin' && <AdminPanel data={data} call={call} onClose={() => setOverlay(null)} />}
      {overlay?.kind === 'help' && <HelpDialog role={role} verticals={data.verticals} onClose={() => setOverlay(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
