import type { CSSProperties } from 'react'
import type { Vertical } from '../types'
import { Icon } from './Icons'

export function Legend({ verticals }: { verticals: Vertical[] }) {
  return (
    <div className="legend" aria-label="Legend">
      {verticals.map((v) => (
        <span key={v.id} className="legend-item">
          <span className="chip chip-bar status-confirmed legend-chip" style={{ '--c': v.color } as CSSProperties}>
            <span className="chip-icon"><Icon name={v.icon} size={12} /></span>
            <span className="chip-title">{v.name}</span>
          </span>
        </span>
      ))}
      <span className="legend-sep" />
      <span className="legend-item"><span className="chip chip-bar status-confirmed legend-chip neutral"><span className="chip-title">Confirmed</span></span></span>
      <span className="legend-item"><span className="chip chip-bar status-tentative legend-chip neutral"><span className="chip-title">Tentative</span><span className="chip-flag">?</span></span></span>
      <span className="legend-item"><span className="chip chip-bar status-cancelled legend-chip neutral"><span className="chip-title">Cancelled</span></span></span>
      <span className="legend-item"><span className="gls-tag small-tag"><Icon name="mic" size={12} /> GLS</span> Guest Lecture Series</span>
      <span className="legend-item"><span className="legend-blackout" /> Exams / holidays</span>
      <span className="legend-item"><span className="legend-today" /> Today</span>
    </div>
  )
}
