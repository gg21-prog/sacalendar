// iCalendar (RFC 5545) generator shared by the browser download and scripts/build-ics.ts.
// Keep this file free of browser/Node-only APIs and non-erasable TS syntax.
import type { CalEvent, SubClub, Vertical } from '../types.ts'

/** Drops the "Seeded from the marked-up calendar…" first line left by the initial import. */
export const cleanDescription = (d: string | null): string | null =>
  d ? d.replace(/^Seeded from the marked-up calendar\.[^\n]*\n?/, '').trim() || null : d

const esc = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

function fold(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const out: string[] = []
  let cur = ''
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur)
      cur = ''
    }
    cur += ch
  }
  out.push(cur)
  return out.join('\r\n ')
}

const ymd = (iso: string) => iso.replace(/-/g, '')
const hms = (t: string) => t.slice(0, 5).replace(':', '') + '00'
function nextDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + 1))
  return dt.toISOString().slice(0, 10)
}
const utcStamp = (ts: string) => new Date(ts).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')

function addHour(t: string): string {
  const [h, m] = t.split(':').map(Number)
  return `${String(Math.min(h + 1, 23)).padStart(2, '0')}:${String(h >= 23 ? 59 : m).padStart(2, '0')}`
}

export function buildIcs(
  events: CalEvent[], verticals: Vertical[], subClubs: SubClub[], calName = 'VJTI Student Activities',
): string {
  const vName = new Map(verticals.map((v) => [v.id, v.name]))
  const cName = new Map(subClubs.map((c) => [c.id, c.short_name || c.name]))
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VJTI//Student Activities Calendar//EN', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', `X-WR-CALNAME:${esc(calName)}`, 'X-WR-TIMEZONE:Asia/Kolkata',
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H',
    'BEGIN:VTIMEZONE', 'TZID:Asia/Kolkata', 'BEGIN:STANDARD', 'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0530', 'TZOFFSETTO:+0530', 'TZNAME:IST', 'END:STANDARD', 'END:VTIMEZONE',
  ]
  for (const e of events) {
    const v = vName.get(e.vertical_id) ?? e.vertical_id
    const c = e.sub_club_id ? cName.get(e.sub_club_id) : undefined
    const tag = c ? `${v} · ${c}` : v
    const coClubs = (e.collab_sub_club_ids ?? []).map((id) => cName.get(id)).filter(Boolean) as string[]
    const coVerts = (e.collab_vertical_ids ?? []).map((id) => vName.get(id)).filter(Boolean) as string[]
    const co = [...coClubs, ...coVerts]
    const prefix = e.status === 'tentative' ? '(Tentative) ' : e.status === 'cancelled' ? '(Cancelled) ' : ''
    const desc = [
      `${tag}`,
      co.length ? `In collaboration with: ${co.join(', ')}` : null,
      cleanDescription(e.description),
      e.organiser_name || e.organiser_contact ? `Organiser: ${[e.organiser_name, e.organiser_contact].filter(Boolean).join(', ')}` : null,
      e.faculty_in_charge ? `Faculty in charge: ${e.faculty_in_charge}` : null,
      e.link,
    ].filter(Boolean).join('\n')
    lines.push('BEGIN:VEVENT', `UID:${e.id}@vjti-sa-calendar`, `DTSTAMP:${utcStamp(e.updated_at)}`,
      `LAST-MODIFIED:${utcStamp(e.updated_at)}`, `CREATED:${utcStamp(e.created_at)}`)
    if (e.start_time) {
      const endTime = e.end_time ?? (e.end_date === e.start_date ? addHour(e.start_time) : '23:59')
      lines.push(`DTSTART;TZID=Asia/Kolkata:${ymd(e.start_date)}T${hms(e.start_time)}`)
      lines.push(`DTEND;TZID=Asia/Kolkata:${ymd(e.end_date)}T${hms(endTime)}`)
    } else {
      lines.push(`DTSTART;VALUE=DATE:${ymd(e.start_date)}`, `DTEND;VALUE=DATE:${ymd(nextDay(e.end_date))}`)
    }
    lines.push(`SUMMARY:${esc(prefix + e.title)}`, `DESCRIPTION:${esc(desc)}`,
      `STATUS:${e.status.toUpperCase()}`, `CATEGORIES:${[v, c, ...co].filter(Boolean).map((x) => esc(x!)).join(',')}`)
    if (e.venue) lines.push(`LOCATION:${esc(e.venue)}`)
    if (e.link && /^https?:\/\//i.test(e.link)) lines.push(`URL:${e.link.replace(/[\r\n]/g, '')}`)
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
