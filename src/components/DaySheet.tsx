import { fmt } from '../lib/dates'
import { eventsOnDay } from '../lib/layout'
import type { Lookup } from '../lib/format'
import type { Blackout, CalEvent } from '../types'
import { EventChip } from './EventChip'
import { Icon } from './Icons'
import { Modal } from './Modal'

interface Props {
  day: string
  events: CalEvent[]
  blackouts: Blackout[]
  lk: Lookup
  canAdd: boolean
  onClose: () => void
  onOpenEvent: (e: CalEvent) => void
  onAdd: () => void
  variant?: 'sheet' | 'dialog'
}

/** Mobile day sheet, also used as the "+N more" list on desktop. */
export function DaySheet({ day, events, blackouts, lk, canAdd, onClose, onOpenEvent, onAdd, variant = 'sheet' }: Props) {
  const list = eventsOnDay(events, day)
  const bo = blackouts.filter((b) => b.start_date <= day && b.end_date >= day)
  return (
    <Modal variant={variant} title={fmt(day, 'EEEE, d MMMM yyyy')} onClose={onClose}
      footer={canAdd ? <button className="btn primary block" onClick={onAdd}><Icon name="plus" /> Add event on this day</button> : undefined}>
      {bo.map((b) => <div key={b.id} className="blackout-note">{b.title} · {b.kind === 'exam' ? 'Exams' : b.kind === 'holiday' ? 'Holiday' : 'Blackout'}</div>)}
      {list.length === 0 && <p className="empty">No events on this day.</p>}
      <div className="day-list">
        {list.map((e) => <EventChip key={e.id} event={e} lk={lk} onOpen={onOpenEvent} variant="row" showTime />)}
      </div>
    </Modal>
  )
}
