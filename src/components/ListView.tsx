import type { CSSProperties } from 'react'
import { fmt, fmtRange, fmtTimeRange, maxIso } from '../lib/dates'
import { eventSortKey } from '../lib/layout'
import { clubLabel, collaborators, isGls, STATUS_LABEL, type Lookup } from '../lib/format'
import type { Blackout, CalEvent } from '../types'
import { CONFIG } from '../config'
import { Icon } from './Icons'

interface Props {
  events: CalEvent[]
  blackouts: Blackout[]
  lk: Lookup
  today: string
  onOpenEvent: (e: CalEvent) => void
}

type Item = { kind: 'event'; date: string; e: CalEvent } | { kind: 'blackout'; date: string; b: Blackout }

export function ListView({ events, blackouts, lk, today, onOpenEvent }: Props) {
  const items: Item[] = [
    ...events
      .filter((e) => e.end_date >= CONFIG.rangeStart && e.start_date <= CONFIG.rangeEnd)
      .sort(eventSortKey)
      .map((e) => ({ kind: 'event' as const, date: maxIso(e.start_date, CONFIG.rangeStart), e })),
    ...blackouts.map((b) => ({ kind: 'blackout' as const, date: maxIso(b.start_date, CONFIG.rangeStart), b })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'blackout' ? -1 : 1))

  if (!items.length) return <p className="empty">No events match the current filters.</p>

  const months = new Map<string, Item[]>()
  for (const it of items) {
    const k = it.date.slice(0, 7)
    months.set(k, [...(months.get(k) ?? []), it])
  }

  return (
    <div className="agenda">
      {[...months].map(([m, list]) => (
        <section key={m} className="agenda-month">
          <h3>{fmt(`${m}-01`, 'MMMM yyyy')}</h3>
          <ul>
            {list.map((it) => {
              if (it.kind === 'blackout') {
                return (
                  <li key={`b-${it.b.id}`} className="agenda-row agenda-blackout">
                    <span className="agenda-date">{fmtRange(it.b.start_date, it.b.end_date)}</span>
                    <span className="agenda-main"><strong>{it.b.title}</strong> <span className="muted">· {it.b.kind === 'exam' ? 'Exams' : it.b.kind === 'holiday' ? 'Holiday' : 'Blackout'}</span></span>
                  </li>
                )
              }
              const e = it.e
              const v = lk.vertical(e.vertical_id)
              const club = clubLabel(lk.club(e.sub_club_id))
              const isPast = e.end_date < today
              return (
                <li key={e.id}>
                  <button
                    className={`agenda-row status-${e.status}${isPast ? ' past' : ''}`}
                    style={{ '--c': v?.color } as CSSProperties}
                    onClick={() => onOpenEvent(e)}
                  >
                    <span className="agenda-date">{fmtRange(e.start_date, e.end_date)}</span>
                    <span className="agenda-tag"><Icon name={v?.icon ?? 'calendar'} size={14} /> <span>{v?.name}{club && <> · {club}</>}{collaborators(e, lk).length > 0 && <span className="agenda-collab"> × {collaborators(e, lk).map((c) => c.label).join(', ')}</span>}</span></span>
                    <span className="agenda-main">
                      <strong className="agenda-title">{isGls(e) && <span className="gls-inline" title="Guest Lecture Series"><Icon name="mic" size={15} /></span>}{e.title}</strong>
                      <span className="muted">
                        {[fmtTimeRange(e.start_time, e.end_time), e.venue].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className={`status-pill pill-${e.status}`}>{STATUS_LABEL[e.status]}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
