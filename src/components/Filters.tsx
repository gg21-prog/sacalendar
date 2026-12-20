import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { clubLabel } from '../lib/format'
import type { SubClub, Vertical } from '../types'
import { Icon } from './Icons'

export interface FilterState {
  hiddenVerticals: Set<string>
  clubs: Set<string> // empty = all
  search: string
  showBlackouts: boolean
}

interface Props {
  verticals: Vertical[]
  subClubs: SubClub[]
  value: FilterState
  onChange: (f: FilterState) => void
}

export function Filters({ verticals, subClubs, value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  const toggleV = (id: string) => {
    const h = new Set(value.hiddenVerticals)
    if (h.has(id)) h.delete(id)
    else h.add(id)
    onChange({ ...value, hiddenVerticals: h })
  }
  const toggleC = (id: string) => {
    const c = new Set(value.clubs)
    if (c.has(id)) c.delete(id)
    else c.add(id)
    onChange({ ...value, clubs: c })
  }
  const selectedClubs = subClubs.filter((c) => value.clubs.has(c.id))

  return (
    <div className="filters" aria-label="Filters">
      <div className="vchips" role="group" aria-label="Verticals">
        {verticals.map((v) => {
          const on = !value.hiddenVerticals.has(v.id)
          return (
            <button key={v.id} className={`vchip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggleV(v.id)}
              style={{ '--c': v.color } as CSSProperties} title={on ? `Hide ${v.name}` : `Show ${v.name}`}>
              <Icon name={v.icon} size={14} /> {v.name}
            </button>
          )
        })}
      </div>
      <div className="club-filter" ref={ref}>
        <button className={`btn small${value.clubs.size ? ' active' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="filter" size={14} /> Sub-clubs{value.clubs.size ? ` (${value.clubs.size})` : ''}
        </button>
        {open && (
          <div className="popover club-pop">
            <div className="club-pop-head">
              <strong>Filter by sub-club</strong>
              {value.clubs.size > 0 && <button className="link-btn" onClick={() => onChange({ ...value, clubs: new Set() })}>Clear</button>}
            </div>
            {verticals.filter((v) => !value.hiddenVerticals.has(v.id)).map((v) => (
              <fieldset key={v.id}>
                <legend style={{ '--c': v.color } as CSSProperties}><Icon name={v.icon} size={12} /> {v.name}</legend>
                <div className="club-chips">
                  {subClubs.filter((c) => c.vertical_id === v.id && c.active).map((c) => (
                    <button key={c.id} className={`cchip${value.clubs.has(c.id) ? ' on' : ''}`} aria-pressed={value.clubs.has(c.id)}
                      onClick={() => toggleC(c.id)} title={c.name}>{clubLabel(c)}</button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        )}
      </div>
      {selectedClubs.map((c) => (
        <button key={c.id} className="cchip on removable" onClick={() => toggleC(c.id)} aria-label={`Remove filter ${clubLabel(c)}`}>
          {clubLabel(c)} <Icon name="close" size={12} />
        </button>
      ))}
      <label className="toggle">
        <input type="checkbox" checked={value.showBlackouts} onChange={(e) => onChange({ ...value, showBlackouts: e.target.checked })} />
        Exams &amp; holidays
      </label>
    </div>
  )
}
