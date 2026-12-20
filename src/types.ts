export type VerticalId = string
export type Role = 'admin' | VerticalId

export type EventStatus = 'tentative' | 'confirmed' | 'cancelled'

export interface Vertical {
  id: VerticalId
  name: string
  color: string
  icon: string
  sort: number
}

export interface SubClub {
  id: string
  vertical_id: VerticalId
  name: string
  short_name: string | null
  sort: number
  active: boolean
}

export interface CalEvent {
  id: string
  title: string
  vertical_id: VerticalId
  sub_club_id: string | null
  start_date: string // YYYY-MM-DD (Asia/Kolkata calendar date)
  end_date: string
  start_time: string | null // HH:MM[:SS]
  end_time: string | null
  venue: string | null
  organiser_name: string | null
  organiser_contact: string | null
  faculty_in_charge: string | null
  status: EventStatus
  description: string | null
  link: string | null
  created_at: string
  updated_at: string
  updated_by_vertical: string
  /** Collaborators: whole verticals and sub-clubs (any vertical). The lead is vertical_id/sub_club_id. */
  collab_vertical_ids?: string[]
  collab_sub_club_ids?: string[]
}

export interface Blackout {
  id: string
  title: string
  kind: 'exam' | 'holiday' | 'other'
  start_date: string
  end_date: string
}

export interface AuditEntry {
  id: number
  actor: string
  action: string
  entity: string
  entity_id: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  at: string
}

export interface CalendarData {
  verticals: Vertical[]
  subClubs: SubClub[]
  events: CalEvent[]
  blackouts: Blackout[]
}

export type RpcResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string }

export type EventInput = Partial<Omit<CalEvent, 'id' | 'created_at' | 'updated_at' | 'updated_by_vertical'>>
