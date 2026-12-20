import type { CSSProperties } from 'react'
import { fmtRange, fmtTime } from '../lib/dates'
import { clubLabel, isGls, STATUS_LABEL, type Lookup } from '../lib/format'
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
  const label = `${event.title}.${gls ? ' Guest Lecture Series.' : ''} ${v?.name ?? ''}${club ? ' · ' + club : ''}. ${fmtRange(event.start_date, event.end_date)}. ${STATUS_LABEL[event.status]}.`
  const cls = [
    'chip', `chip-${variant}`, `status-${event.status}`,
    continuesLeft && 'cont-left', continuesRight && 'cont-right',
  ].filter(Boolean).join(' ')
  return (
    <button
      type="button"
      className={cls}
      style={{ ...style, '--c': v?.color ?? '#888' } as CSSProperties}
      onClick={(e) => { e.stopPropagation(); onOpen(event) }}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={label}
      title={label}
    >
      <span className="chip-icon"><Icon name={v?.icon ?? 'calendar'} size={12} /></span>
      <span className="chip-abbr">{club || v?.name}</span>
      {gls && <span className="chip-gls" title="Guest Lecture Series"><Icon name="mic" size={12} /></span>}
      <span className="chip-title">
        {showTime && event.start_time && <span className="chip-time">{fmtTime(event.start_time)} </span>}
        {event.title}
      </span>
      {event.status === 'tentative' && <span className="chip-flag" aria-hidden>?</span>}
    </button>
  )
}
