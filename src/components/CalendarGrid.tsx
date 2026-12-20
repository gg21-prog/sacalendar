import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { fmt, maxIso, minIso, monthKey, monthWeeks, weekDays } from '../lib/dates'
import { layoutWeek } from '../lib/layout'
import type { Lookup } from '../lib/format'
import type { Blackout, CalEvent } from '../types'
import { CONFIG } from '../config'
import { EventChip } from './EventChip'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export interface GridProps {
  focus: string
  events: CalEvent[]
  blackouts: Blackout[]
  lk: Lookup
  today: string
  canAdd: boolean
  isMobile: boolean
  printing?: boolean
  onOpenEvent: (e: CalEvent) => void
  onAdd: (start: string, end: string) => void
  onDay: (day: string) => void
  onMore: (day: string, anchor: DOMRect) => void
}

const inRange = (d: string) => d >= CONFIG.rangeStart && d <= CONFIG.rangeEnd

/** Click-drag (or click, then shift-click) across date cells to pick a range for a new event. */
function useRangeSelect(canAdd: boolean, isMobile: boolean, onAdd: GridProps['onAdd']) {
  const [sel, setSel] = useState<{ a: string; b: string } | null>(null)
  const selRef = useRef(sel)
  useEffect(() => { selRef.current = sel }, [sel])
  const lastClick = useRef<string | null>(null)

  useEffect(() => {
    const up = () => {
      const s = selRef.current
      if (!s) return
      setSel(null)
      onAdd(minIso(s.a, s.b), maxIso(s.a, s.b))
    }
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  }, [onAdd])

  const enabled = canAdd && !isMobile
  const down = useCallback((day: string, e: React.PointerEvent) => {
    if (!enabled || e.button !== 0 || !inRange(day)) return
    e.preventDefault()
    if (e.shiftKey && lastClick.current) {
      setSel({ a: lastClick.current, b: day })
    } else {
      setSel({ a: day, b: day })
    }
    lastClick.current = day
  }, [enabled])
  const enter = useCallback((day: string) => {
    if (inRange(day)) setSel((s) => (s ? { ...s, b: day } : s))
  }, [])
  const isSelected = (day: string) =>
    !!sel && day >= minIso(sel.a, sel.b) && day <= maxIso(sel.a, sel.b)
  return { down, enter, isSelected, enabled }
}

interface RowProps extends GridProps {
  days: string[]
  maxLanes: number // Infinity = show all
  month?: string // YYYY-MM of the displayed month (dims other months)
  sel: ReturnType<typeof useRangeSelect>
  tall?: boolean
}

function WeekRow({ days, maxLanes, month, sel, tall, ...p }: RowProps) {
  const placed = useMemo(() => layoutWeek(days, p.events), [days, p.events])
  const laneCount = placed.reduce((m, x) => Math.max(m, x.lane + 1), 0)
  const visibleLanes = Number.isFinite(maxLanes) ? Math.min(laneCount, maxLanes) : laneCount
  const hidden = days.map((_, col) =>
    placed.filter((x) => x.lane >= visibleLanes && col >= x.col && col < x.col + x.span).length)
  const anyHidden = hidden.some((n) => n > 0)
  const rows = Number.isFinite(maxLanes) ? maxLanes + 1 : Math.max(laneCount, 3)
  const blackoutFor = (d: string) => p.blackouts.find((b) => b.start_date <= d && b.end_date >= d)

  return (
    <div className={`week${tall ? ' week-tall' : ''}`} style={{ '--rows': rows } as CSSProperties}>
      <div className="week-cells">
        {days.map((d) => {
          const bo = blackoutFor(d)
          const cls = [
            'cell',
            month && monthKey(d) !== month && 'other-month',
            !inRange(d) && 'out-range',
            d === p.today && 'today',
            bo && 'blackout',
            sel.isSelected(d) && 'selected',
            sel.enabled && inRange(d) && 'addable',
            (d.endsWith('-01') || d === days[0]) && 'show-month',
          ].filter(Boolean).join(' ')
          return (
            <div
              key={d}
              className={cls}
              data-date={d}
              onPointerDown={(e) => sel.down(d, e)}
              onPointerEnter={() => sel.enter(d)}
              onClick={() => { if (p.isMobile && inRange(d)) p.onDay(d) }}
              role={p.isMobile || sel.enabled ? 'button' : undefined}
              tabIndex={sel.enabled && inRange(d) ? 0 : undefined}
              aria-label={sel.enabled ? `Add event on ${fmt(d, 'EEEE d MMMM')}` : p.isMobile ? `Open ${fmt(d, 'EEEE d MMMM')}` : undefined}
              onKeyDown={(e) => { if (sel.enabled && inRange(d) && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); p.onAdd(d, d) } }}
            >
              <div className="cell-head">
                <span className="day-num">{d.endsWith('-01') ? fmt(d, 'd MMM') : fmt(d, 'd')}</span>
                {d === p.today && <span className="today-badge">Today</span>}
                {bo && <span className="blackout-label" title={`${bo.title} (${bo.kind})`}>{bo.title}</span>}
              </div>
            </div>
          )
        })}
      </div>
      <div className="week-events">
        {placed.filter((x) => x.lane < visibleLanes).map((x) => (
          <EventChip
            key={x.event.id}
            event={x.event}
            lk={p.lk}
            onOpen={p.onOpenEvent}
            continuesLeft={x.continuesLeft}
            continuesRight={x.continuesRight}
            showTime={tall}
            style={{ gridColumn: `${x.col + 1} / span ${x.span}`, gridRow: x.lane + 1 }}
          />
        ))}
        {anyHidden && hidden.map((n, col) => n > 0 && (
          <button
            key={`more-${col}`}
            type="button"
            className="more-btn"
            style={{ gridColumn: col + 1, gridRow: visibleLanes + 1 }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); p.onMore(days[col], (e.currentTarget as HTMLElement).getBoundingClientRect()) }}
          >
            +{n} more
          </button>
        ))}
      </div>
    </div>
  )
}

export function MonthView(p: GridProps) {
  const weeks = useMemo(() => monthWeeks(p.focus), [p.focus])
  const sel = useRangeSelect(p.canAdd, p.isMobile, p.onAdd)
  return (
    <div className={`grid month-grid${sel.enabled ? ' editing' : ''}`}>
      <div className="dow-row">{DOW.map((d) => <div key={d}>{p.isMobile ? d[0] : d}</div>)}</div>
      {weeks.map((w) => (
        <WeekRow key={w[0]} {...p} days={w} maxLanes={p.printing ? Infinity : p.isMobile ? 2 : 3} month={monthKey(p.focus)} sel={sel} />
      ))}
    </div>
  )
}

export function WeekView(p: GridProps) {
  const days = useMemo(() => weekDays(p.focus), [p.focus])
  const sel = useRangeSelect(p.canAdd, p.isMobile, p.onAdd)
  return (
    <div className={`grid week-grid${sel.enabled ? ' editing' : ''}`}>
      <div className="dow-row">
        {days.map((d) => (
          <div key={d} className={d === p.today ? 'is-today' : undefined}>
            {fmt(d, p.isMobile ? 'EEEEE' : 'EEE')} <strong>{fmt(d, 'd')}</strong>
          </div>
        ))}
      </div>
      <WeekRow {...p} days={days} maxLanes={Infinity} sel={sel} tall />
    </div>
  )
}
