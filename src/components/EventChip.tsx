import type { CSSProperties } from 'react'
import { fmtRange, fmtTime } from '../lib/dates'
import { clubLabel, collaborators, isGls, leadLabel, STATUS_LABEL, type Lookup } from '../lib/format'
import type { CalEvent } from '../types'
import { Icon } from './Icons'

interface Props {
  event: CalEvent
  lk: Lookup
  onOpen: (e: CalEvent) => void
  style?: CSSProperties
  continuesLeft?: boolean
  continuesRight?: boolean
  showTime?: boolean
  variant?: 'bar' | 'row'
}

export function EventChip({ event, lk, onOpen, style, continuesLeft, continuesRight, showTime, variant = 'bar' }: Props) {
  const v = lk.vertical(event.vertical_id)
  const club = clubLabel(lk.club(event.sub_club_id))
  const gls = isGls(event)
  const co = collaborators(event, lk)
  // Second colour stripe when another vertical is collaborating.
  const otherV = co.map((x) => x.vertical).find((x) => x && x.id !== event.vertical_id)
  const coText = co.length ? ` In collaboration with ${co.map((x) => x.label).join(', ')}.` : ''
  const label = `${event.title}.${gls ? ' Guest Lecture Series.' : ''} ${v?.name ?? ''}${club ? ' · ' + club : ''}.${coText} ${fmtRange(event.start_date, event.end_date)}. ${STATUS_LABEL[event.status]}.`
  const cls = [
    'chip', `chip-${variant}`, `status-${event.status}`,
    continuesLeft && 'cont-left', continuesRight && 'cont-right', otherV && 'has-c2',
  ].filter(Boolean).join(' ')
  return (
    <button
      type="button"
      className={cls}
      style={{ ...style, '--c': v?.color ?? '#888', ...(otherV ? { '--c2': otherV.color } : {}) } as CSSProperties}
      onClick={(e) => { e.stopPropagation(); onOpen(event) }}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={label}
      title={label}
    >
      <span className="chip-icon"><Icon name={v?.icon ?? 'calendar'} size={12} /></span>
      <span className="chip-abbr">{leadLabel(event, lk)}</span>
      {co.length > 0 && <span className="chip-collab" aria-hidden><Icon name="collab" size={12} /></span>}
      {gls && <span className="chip-gls" title="Guest Lecture Series"><Icon name="mic" size={12} /></span>}
      <span className="chip-title">
        {showTime && event.start_time && <span className="chip-time">{fmtTime(event.start_time)} </span>}
        {event.title}
      </span>
      {event.status === 'tentative' && <span className="chip-flag" aria-hidden>?</span>}
    </button>
  )
}
