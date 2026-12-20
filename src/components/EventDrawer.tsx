import type { CSSProperties } from 'react'
import { format } from 'date-fns'
import { fmtRange, fmtTimeRange } from '../lib/dates'
import { clubLabel, collaborators, isGls, STATUS_LABEL, type Lookup } from '../lib/format'
import type { CalEvent } from '../types'
import { Icon } from './Icons'
import { Modal } from './Modal'

interface Props {
  event: CalEvent
  lk: Lookup
  canEdit: boolean
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
}

const safeLink = (l: string | null) => (l && /^https?:\/\//i.test(l) ? l : null)

export function EventDrawer({ event: e, lk, canEdit, onClose, onEdit, onDelete }: Props) {
  const v = lk.vertical(e.vertical_id)
  const club = lk.club(e.sub_club_id)
  const time = fmtTimeRange(e.start_time, e.end_time)
  const link = safeLink(e.link)
  const co = collaborators(e, lk)
  const rows: [string, React.ReactNode][] = [
    ...(co.length ? [['In collaboration with', (
      <span className="collab-tags">
        {co.map((c) => (
          <span key={(c.club?.id ?? c.vertical?.id)!} className="vtag small" style={{ '--c': c.vertical?.color } as CSSProperties}>
            <Icon name={c.vertical?.icon ?? 'calendar'} size={12} /> {c.club ? <>{c.label} <span className="muted">· {c.vertical?.name}</span></> : `${c.label} (whole vertical)`}
          </span>
        ))}
      </span>
    )] as [string, React.ReactNode]] : []),
    ['Dates', fmtRange(e.start_date, e.end_date, true)],
    ...(time ? [['Time', time] as [string, React.ReactNode]] : []),
    ['Venue', e.venue],
    ['Organiser', [e.organiser_name, e.organiser_contact].filter(Boolean).join(' · ') || null],
    ['Faculty in charge', e.faculty_in_charge],
  ]
  return (
    <Modal
      variant="dialog"
      wide
      onClose={onClose}
      title={<span className="drawer-title">{e.title}</span>}
      footer={canEdit ? (
        <>
          <button className="btn danger" onClick={onDelete}><Icon name="trash" /> Delete</button>
          <button className="btn primary" onClick={onEdit} data-autofocus><Icon name="edit" /> Edit</button>
        </>
      ) : undefined}
    >
      <div className="drawer-tags">
        <span className="vtag" style={{ '--c': v?.color } as CSSProperties}>
          <Icon name={v?.icon ?? 'calendar'} size={14} /> {v?.name}
        </span>
        {club && <span className="ctag">{clubLabel(club)}{club.short_name && <span className="muted"> · {club.name}</span>}</span>}
        {isGls(e) && <span className="gls-tag"><Icon name="mic" size={14} /> Guest Lecture Series</span>}
        <span className={`status-pill pill-${e.status}`}>{STATUS_LABEL[e.status]}</span>
      </div>
      <dl className="details">
        {rows.filter(([, val]) => val).map(([k, val]) => (
          <div key={k}><dt>{k}</dt><dd>{val}</dd></div>
        ))}
      </dl>
      {e.description && <div className="desc">{e.description}</div>}
      {link && (
        <a className="btn" href={link} target="_blank" rel="noopener noreferrer"><Icon name="link" /> Open link (poster / form)</a>
      )}
      <p className="meta">
        {co.length > 0 && <>Led by {v?.name}{club ? ` · ${clubLabel(club)}` : ''}; only the lead vertical can edit it.<br /></>}
        Last updated {format(new Date(e.updated_at), 'd MMM yyyy, h:mm a')} by {e.updated_by_vertical === 'seed' ? 'initial import' : lk.vertical(e.updated_by_vertical)?.name ?? e.updated_by_vertical}
      </p>
    </Modal>
  )
}
