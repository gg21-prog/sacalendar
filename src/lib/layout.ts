import type { CalEvent } from '../types'
import { diffDays, maxIso, minIso } from './dates'

export interface PlacedEvent {
  event: CalEvent
  col: number // 0-6
  span: number
  lane: number
  continuesLeft: boolean
  continuesRight: boolean
}

export function eventSortKey(a: CalEvent, b: CalEvent): number {
  return (
    a.start_date.localeCompare(b.start_date) ||
    diffDays(b.end_date, b.start_date) - diffDays(a.end_date, a.start_date) ||
    (a.start_time ?? '').localeCompare(b.start_time ?? '') ||
    a.title.localeCompare(b.title)
  )
}

/** Packs events overlapping a 7-day row into lanes so multi-day bars stay continuous. */
export function layoutWeek(days: string[], events: CalEvent[]): PlacedEvent[] {
  const first = days[0]
  const last = days[days.length - 1]
  const inWeek = events
    .filter((e) => e.start_date <= last && e.end_date >= first)
    .sort(eventSortKey)
  const lanes: boolean[][] = []
  const placed: PlacedEvent[] = []
  for (const event of inWeek) {
    const s = diffDays(maxIso(event.start_date, first), first)
    const e = diffDays(minIso(event.end_date, last), first)
    let lane = 0
    for (;; lane++) {
      if (!lanes[lane]) lanes[lane] = Array(days.length).fill(false)
      let free = true
      for (let c = s; c <= e; c++) if (lanes[lane][c]) { free = false; break }
      if (free) break
    }
    for (let c = s; c <= e; c++) lanes[lane][c] = true
    placed.push({
      event, col: s, span: e - s + 1, lane,
      continuesLeft: event.start_date < first,
      continuesRight: event.end_date > last,
    })
  }
  return placed
}

export const eventsOnDay = (events: CalEvent[], day: string) =>
  events.filter((e) => e.start_date <= day && e.end_date >= day).sort(eventSortKey)
