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

export interface Collaborator { vertical?: Vertical; club?: SubClub; label: string }

/** Collaborating sub-clubs first (with their vertical), then whole verticals. */
export function collaborators(e: CalEvent, lk: Lookup): Collaborator[] {
  const clubs = (e.collab_sub_club_ids ?? []).map((id) => lk.club(id)).filter((c): c is SubClub => !!c)
    .map((c) => ({ club: c, vertical: lk.vertical(c.vertical_id), label: clubLabel(c) }))
  const verts = (e.collab_vertical_ids ?? []).map((id) => lk.vertical(id)).filter((v): v is Vertical => !!v)
    .map((v) => ({ vertical: v, label: v.name }))
  return [...clubs, ...verts]
}

/** Every vertical involved in an event (lead + collaborators), used by the vertical filter. */
export function involvedVerticals(e: CalEvent, lk: Lookup): Set<string> {
  const s = new Set([e.vertical_id, ...(e.collab_vertical_ids ?? [])])
  for (const id of e.collab_sub_club_ids ?? []) { const c = lk.club(id); if (c) s.add(c.vertical_id) }
  return s
}

/** "CoC × SRA" for one collaborator, "CoC +2" for more. */
export function leadLabel(e: CalEvent, lk: Lookup): string {
  const lead = clubLabel(lk.club(e.sub_club_id)) || lk.vertical(e.vertical_id)?.name || e.vertical_id
  const co = collaborators(e, lk)
  if (!co.length) return lead
  return co.length === 1 ? `${lead} × ${co[0].label}` : `${lead} +${co.length}`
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
