import { useMemo, useState, type CSSProperties } from 'react'
import { CONFIG } from '../config'
import { clubLabel } from '../lib/format'
import type { CalEvent, EventInput, EventStatus, Role, RpcResult, SubClub, Vertical } from '../types'
import { Icon } from './Icons'
import { Modal } from './Modal'

interface Props {
  role: Role
  verticals: Vertical[]
  subClubs: SubClub[]
  initial: { event?: CalEvent; start?: string; end?: string }
  onClose: () => void
  onSave: (input: EventInput, id?: string) => Promise<RpcResult<CalEvent>>
}

const t5 = (t: string | null | undefined) => (t ? t.slice(0, 5) : '')

export function EventForm({ role, verticals, subClubs, initial, onClose, onSave }: Props) {
  const ev = initial.event
  const isAdmin = role === 'admin'
  const [f, setF] = useState({
    title: ev?.title ?? '',
    vertical_id: ev?.vertical_id ?? (isAdmin ? verticals[0]?.id ?? '' : role),
    sub_club_id: ev?.sub_club_id ?? '',
    start_date: ev?.start_date ?? initial.start ?? CONFIG.rangeStart,
    end_date: ev?.end_date ?? initial.end ?? initial.start ?? CONFIG.rangeStart,
    start_time: t5(ev?.start_time),
    end_time: t5(ev?.end_time),
    status: (ev?.status ?? 'tentative') as EventStatus,
    venue: ev?.venue ?? '',
    organiser_name: ev?.organiser_name ?? '',
    organiser_contact: ev?.organiser_contact ?? '',
    faculty_in_charge: ev?.faculty_in_charge ?? '',
    description: ev?.description ?? '',
    link: ev?.link ?? '',
  })
  const [collabClubs, setCollabClubs] = useState<string[]>(ev?.collab_sub_club_ids ?? [])
  const [collabVerts, setCollabVerts] = useState<string[]>(ev?.collab_vertical_ids ?? [])
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }))

  const clubs = useMemo(
    () => subClubs.filter((c) => c.vertical_id === f.vertical_id && (c.active || c.id === f.sub_club_id)),
    [subClubs, f.vertical_id, f.sub_club_id],
  )
  const vertical = verticals.find((v) => v.id === f.vertical_id)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (f.end_date < f.start_date) { setError('End date must be on or after the start date.'); return }
    setBusy(true)
    setError(null)
    const input: EventInput = {
      ...f,
      sub_club_id: f.sub_club_id || null,
      start_time: f.start_time || null,
      end_time: f.end_time || null,
      collab_sub_club_ids: collabClubs.filter((id) => id !== f.sub_club_id),
      collab_vertical_ids: collabVerts.filter((id) => id !== f.vertical_id),
    }
    const res = await onSave(input, ev?.id)
    setBusy(false)
    if (res.ok) onClose()
    else setError(res.error)
  }

  return (
    <Modal title={ev ? 'Edit event' : 'Add event'} onClose={onClose} wide>
      <form className="form" onSubmit={submit}>
        <label className="span-2">
          Title *
          <input value={f.title} onChange={(e) => set('title', e.target.value)} required maxLength={160} data-autofocus placeholder="e.g. CoC Hackathon" />
        </label>
        <label>
          Vertical
          {isAdmin ? (
            <select value={f.vertical_id} onChange={(e) => setF((s) => ({ ...s, vertical_id: e.target.value, sub_club_id: '' }))}>
              {verticals.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          ) : (
            <input value={vertical?.name ?? f.vertical_id} disabled title="Locked to your vertical" />
          )}
        </label>
        <label>
          Sub-club
          <select value={f.sub_club_id} onChange={(e) => set('sub_club_id', e.target.value)}>
            <option value="">— Whole vertical —</option>
            {clubs.map((c) => <option key={c.id} value={c.id}>{clubLabel(c)}{c.short_name ? ` (${c.name})` : ''}</option>)}
          </select>
        </label>
        <fieldset className="span-2 collab-field">
          <legend><Icon name="collab" size={14} /> Collaborating with <span className="muted">(optional)</span></legend>
          {(collabClubs.length > 0 || collabVerts.length > 0) ? (
            <div className="collab-selected">
              {collabClubs.map((id) => { const c = subClubs.find((x) => x.id === id); const cv = verticals.find((x) => x.id === c?.vertical_id); return c && (
                <button type="button" key={id} className="cchip on removable" onClick={() => setCollabClubs(toggle(collabClubs, id))} aria-label={`Remove ${clubLabel(c)}`}>
                  {clubLabel(c)} <span className="cchip-v">· {cv?.name}</span> <Icon name="close" size={12} />
                </button>) })}
              {collabVerts.map((id) => { const cv = verticals.find((x) => x.id === id); return cv && (
                <button type="button" key={id} className="cchip on removable" onClick={() => setCollabVerts(toggle(collabVerts, id))} aria-label={`Remove ${cv.name}`}>
                  Whole {cv.name} <Icon name="close" size={12} />
                </button>) })}
            </div>
          ) : <p className="muted collab-hint">Add the other clubs or verticals running this event with you. They'll see it under their filters; only your vertical can edit it.</p>}
          <details className="collab-picker">
            <summary>Choose clubs / verticals</summary>
            {verticals.map((cv) => (
              <div key={cv.id} className="collab-group">
                <div className="collab-group-head" style={{ '--c': cv.color } as CSSProperties}><Icon name={cv.icon} size={13} /> {cv.name}</div>
                <div className="club-chips">
                  {cv.id !== f.vertical_id && (
                    <button type="button" className={`cchip${collabVerts.includes(cv.id) ? ' on' : ''}`} aria-pressed={collabVerts.includes(cv.id)}
                      onClick={() => setCollabVerts(toggle(collabVerts, cv.id))}>Whole {cv.name}</button>
                  )}
                  {subClubs.filter((c) => c.vertical_id === cv.id && c.id !== f.sub_club_id && (c.active || collabClubs.includes(c.id))).map((c) => (
                    <button type="button" key={c.id} className={`cchip${collabClubs.includes(c.id) ? ' on' : ''}`} aria-pressed={collabClubs.includes(c.id)}
                      onClick={() => setCollabClubs(toggle(collabClubs, c.id))} title={c.name}>{clubLabel(c)}</button>
                  ))}
                </div>
              </div>
            ))}
          </details>
        </fieldset>
        <label>
          Start date *
          <input type="date" value={f.start_date} required
            onChange={(e) => setF((s) => ({ ...s, start_date: e.target.value, end_date: s.end_date < e.target.value ? e.target.value : s.end_date }))} />
        </label>
        <label>
          End date *
          <input type="date" value={f.end_date} min={f.start_date} required onChange={(e) => set('end_date', e.target.value)} />
        </label>
        <label>
          <span className="label-text">Start time <span className="muted">(optional)</span></span>
          <input type="time" value={f.start_time} onChange={(e) => set('start_time', e.target.value)} />
        </label>
        <label>
          <span className="label-text">End time <span className="muted">(optional)</span></span>
          <input type="time" value={f.end_time} onChange={(e) => set('end_time', e.target.value)} />
        </label>
        <fieldset className="span-2 status-field">
          <legend>Status</legend>
          {(['tentative', 'confirmed', 'cancelled'] as const).map((s) => (
            <label key={s} className={`radio pill-${s}`}>
              <input type="radio" name="status" value={s} checked={f.status === s} onChange={() => set('status', s)} />
              {s[0].toUpperCase() + s.slice(1)}
            </label>
          ))}
        </fieldset>
        <label className="span-2">
          Venue
          <input value={f.venue} onChange={(e) => set('venue', e.target.value)} maxLength={160} placeholder="e.g. Main Auditorium" />
        </label>
        <label>
          Organiser name
          <input value={f.organiser_name} onChange={(e) => set('organiser_name', e.target.value)} maxLength={120} />
        </label>
        <label>
          Organiser contact
          <input value={f.organiser_contact} onChange={(e) => set('organiser_contact', e.target.value)} maxLength={160} placeholder="phone or email" />
        </label>
        <label className="span-2">
          Faculty in charge
          <input value={f.faculty_in_charge} onChange={(e) => set('faculty_in_charge', e.target.value)} maxLength={120} />
        </label>
        <label className="span-2">
          Details
          <textarea value={f.description} onChange={(e) => set('description', e.target.value)} rows={4} maxLength={4000} />
        </label>
        <label className="span-2">
          <span className="label-text">Link <span className="muted">(poster / registration form)</span></span>
          <input type="url" value={f.link} onChange={(e) => set('link', e.target.value)} placeholder="https://…" pattern="https?://.+" />
        </label>
        {error && <p className="error span-2" role="alert">{error}</p>}
        <div className="form-actions span-2">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : ev ? 'Save changes' : 'Add event'}</button>
        </div>
      </form>
    </Modal>
  )
}
