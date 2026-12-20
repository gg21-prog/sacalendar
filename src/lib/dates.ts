import {
  addDays, differenceInCalendarDays, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek,
} from 'date-fns'

// Calendar dates are plain YYYY-MM-DD strings (Asia/Kolkata calendar days). Date objects are
// only used for arithmetic, always at local midnight, so the viewer's own timezone never shifts a day.

export const WEEK_OPTS = { weekStartsOn: 1 as const }

export const toDate = (iso: string) => parseISO(iso)
export const toIso = (d: Date) => format(d, 'yyyy-MM-dd')
export const addDaysIso = (iso: string, n: number) => toIso(addDays(toDate(iso), n))
export const diffDays = (a: string, b: string) => differenceInCalendarDays(toDate(a), toDate(b))
export const minIso = (a: string, b: string) => (a < b ? a : b)
export const maxIso = (a: string, b: string) => (a > b ? a : b)
export const clampIso = (iso: string, lo: string, hi: string) => minIso(maxIso(iso, lo), hi)

export function todayIst(): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}

export function daysBetween(start: string, end: string): string[] {
  const out: string[] = []
  for (let d = start; d <= end; d = addDaysIso(d, 1)) out.push(d)
  return out
}

/** Weeks (Mon–Sun) covering the month containing `iso`. */
export function monthWeeks(iso: string): string[][] {
  const d = toDate(iso)
  const first = toIso(startOfWeek(startOfMonth(d), WEEK_OPTS))
  const last = toIso(endOfWeek(endOfMonth(d), WEEK_OPTS))
  const days = daysBetween(first, last)
  const weeks: string[][] = []
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7))
  return weeks
}

export function weekDays(iso: string): string[] {
  const start = toIso(startOfWeek(toDate(iso), WEEK_OPTS))
  return daysBetween(start, addDaysIso(start, 6))
}

export const monthKey = (iso: string) => iso.slice(0, 7)
export const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`
export const fmt = (iso: string, pattern: string) => format(toDate(iso), pattern)

export function fmtRange(start: string, end: string, withYear = false): string {
  const y = withYear ? ' yyyy' : ''
  if (start === end) return fmt(start, `EEE d MMM${y}`)
  if (start.slice(0, 7) === end.slice(0, 7)) return `${fmt(start, 'd')}–${fmt(end, `d MMM${y}`)}`
  return `${fmt(start, 'd MMM')} – ${fmt(end, `d MMM${y}`)}`
}

export function fmtTime(t: string | null): string {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`
}

export function fmtTimeRange(a: string | null, b: string | null): string {
  if (!a && !b) return ''
  if (a && b) return `${fmtTime(a)} – ${fmtTime(b)}`
  return a ? `from ${fmtTime(a)}` : `until ${fmtTime(b)}`
}
