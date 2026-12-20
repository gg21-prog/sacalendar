import type { CalEvent, SubClub, Vertical } from '../types'

export const clubLabel = (c: SubClub | undefined | null) => (c ? c.short_name || c.name : '')

export interface Lookup {
  vertical: (id: string) => Vertical | undefined
  club: (id: string | null) => SubClub | undefined
}

export function makeLookup(verticals: Vertical[], subClubs: SubClub[]): Lookup {
  const v = new Map(verticals.map((x) => [x.id, x]))
  const c = new Map(subClubs.map((x) => [x.id, x]))
  return { vertical: (id) => v.get(id), club: (id) => (id ? c.get(id) : undefined) }
}

export function eventTag(e: CalEvent, lk: Lookup): string {
  const v = lk.vertical(e.vertical_id)?.name ?? e.vertical_id
  const c = clubLabel(lk.club(e.sub_club_id))
  return c ? `${v} · ${c}` : v
}

/** GLS = Guest Lecture Series: these events get their own microphone icon. */
export const isGls = (e: Pick<CalEvent, 'title'>) => /\bGLS\b|guest\s+lecture/i.test(e.title)

export const STATUS_LABEL: Record<CalEvent['status'], string> = {
  tentative: 'Tentative',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
}

export const roleLabel = (role: string, verticals: Vertical[]) =>
  role === 'admin' ? 'Admin' : verticals.find((v) => v.id === role)?.name ?? role
