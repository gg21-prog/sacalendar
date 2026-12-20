import { useState, type CSSProperties, type ReactNode } from 'react'
import { CONFIG } from '../config'
import { fmt } from '../lib/dates'
import type { Role, Vertical } from '../types'
import { Icon } from './Icons'
import { Modal } from './Modal'

type Tab = 'view' | 'edit' | 'admin' | 'faq'

interface Props {
  role: Role | null
  verticals: Vertical[]
  onClose: () => void
}

const Sample = ({ c, status = 'confirmed', abbr, title, gls }: { c: string; status?: string; abbr: string; title: string; gls?: boolean }) => (
  <span className={`chip chip-bar status-${status} help-chip`} style={{ '--c': c } as CSSProperties}>
    <span className="chip-abbr">{abbr}</span>
    {gls && <span className="chip-gls"><Icon name="mic" size={12} /></span>}
    <span className="chip-title">{title}</span>
    {status === 'tentative' && <span className="chip-flag">?</span>}
  </span>
)

const Step = ({ n, children }: { n: number; children: ReactNode }) => (
  <li><span className="step-n">{n}</span><div>{children}</div></li>
)

export function HelpDialog({ role, verticals, onClose }: Props) {
  const [tab, setTab] = useState<Tab>(role === 'admin' ? 'admin' : role ? 'edit' : 'view')
  const color = (id: string) => verticals.find((v) => v.id === id)?.color ?? '#888'
  const range = `${fmt(CONFIG.rangeStart, 'd MMM')} – ${fmt(CONFIG.rangeEnd, 'd MMM yyyy')}`

  return (
    <Modal title="How to use the calendar" onClose={onClose} wide>
      <div className="tabs" role="tablist">
        {([['view', 'Viewing'], ['edit', 'Club heads'], ['admin', 'Admin'], ['faq', 'FAQ']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      <div className="help">
        {tab === 'view' && <>
          <p>This calendar shows every planned student activity across the four verticals for <strong>{range}</strong>. Anyone with the link can view it; no login is needed. All dates and times are in IST.</p>

          <h3>Views</h3>
          <ul>
            <li><strong>Month</strong>: the full month. Events spanning several days are drawn as one continuous bar. If a day has more events than fit, click <em>“+N more”</em> to see them all.</li>
            <li><strong>Week</strong>: one week, larger, with start times shown.</li>
            <li><strong>Agenda</strong>: a plain list of every event, month by month. Best for printing or a quick scan.</li>
          </ul>
          <p>Use <strong>‹ ›</strong> to move between months or weeks, and <strong>Today</strong> to jump back.</p>

          <h3>Reading an event</h3>
          <div className="help-samples">
            <div><Sample c={color('technical')} abbr="CoC" title="CoC Hackathon" /> <span>Each bar shows the vertical's icon and colour, the sub-club, then the title.</span></div>
            <div><Sample c={color('cultural')} status="tentative" abbr="Media" title="Finale" /> <span><strong>Tentative</strong>: dashed outline, italic, with a “?”. Not final yet.</span></div>
            <div><Sample c={color('sports')} status="cancelled" abbr="Sports" title="Intra-college sports" /> <span><strong>Cancelled</strong>: grey and struck through.</span></div>
            <div><span className="chip chip-bar status-confirmed help-chip has-c2" style={{ '--c': color('technical'), '--c2': color('cultural') } as CSSProperties}><span className="chip-abbr">CoC × Media</span><span className="chip-collab"><Icon name="collab" size={12} /></span><span className="chip-title">Hack &amp; Film</span></span> <span><strong>Collaboration</strong>: “×” or “+N” after the lead club, a two-people icon, and a second colour stripe if another vertical is involved. The event dialog lists every collaborator.</span></div>
            <div><Sample c={color('technical')} abbr="E-Cell" title="GLS – E-Cell" gls /> <span>The microphone marks a <strong>Guest Lecture Series (GLS)</strong> session.</span></div>
            <div><span className="help-blackout">MST</span> <span>Grey striped days are <strong>exams or holidays</strong>. Untick <em>Exams &amp; holidays</em> to hide them.</span></div>
          </div>
          <p>Several events can share the same day; they simply stack. Click any event to see its dates, time, venue, organiser and contact, faculty in charge, details and links.</p>

          <h3>Finding events</h3>
          <ul>
            <li>Click a <strong>vertical chip</strong> (Academic, Technical, Sports, Cultural) to hide or show it.</li>
            <li><strong>Sub-clubs</strong> narrows the calendar to particular clubs, e.g. only CoC and SRA.</li>
            <li>The <strong>search box</strong> matches titles, clubs, venues, organisers and details.</li>
          </ul>

          <h3>Export, print and subscribe</h3>
          <ul>
            <li><strong>Export → Print / save as PDF</strong> prints the current view (every event shown). Choose “Save as PDF” in the print dialog for a file.</li>
            <li><strong>Export → Download .ics</strong> gives a file you can import into Google Calendar, Outlook or Apple Calendar, either with your current filters or everything.</li>
            <li><strong>Export → Subscribe</strong> gives a link you add once in Google Calendar (<em>Other calendars → From URL</em>); it keeps itself updated every few hours.</li>
          </ul>
          <p>The moon button switches dark mode. The <strong>● Live</strong> dot means changes made by others appear on your screen automatically.</p>
        </>}

        {tab === 'edit' && <>
          <p>Each vertical has one passcode, shared by its club heads. With it you can add events for your vertical and edit or delete your vertical's events. Other verticals' events stay read-only for you.</p>

          <h3>Log in</h3>
          <ol className="steps">
            <Step n={1}>Click <strong>Club login</strong> (top right) and enter your vertical's passcode.</Step>
            <Step n={2}>The badge changes to <strong>“Editing as &lt;your vertical&gt;”</strong>. You stay logged in until you close the tab, or click <strong>Lock</strong>.</Step>
          </ol>

          <h3>Add an event</h3>
          <ol className="steps">
            <Step n={1}><strong>One day:</strong> click the empty space in that day's box (not on an existing event). A “+” appears when you hover.</Step>
            <Step n={2}><strong>Several days:</strong> click and drag across the days, or click the first day and then <kbd>Shift</kbd>+click the last day.</Step>
            <Step n={3}>Fill in the form. The dates are already filled in and the vertical is locked to yours. Pick the sub-club (or <em>Whole vertical</em>), set the status, and add venue, time, organiser, faculty in charge, details and a poster/form link as needed. Only the title is required.</Step>
            <Step n={4}><strong>Joint event?</strong> Under <em>Collaborating with</em>, click <em>Choose clubs / verticals</em> and pick the other sub-clubs (from any vertical) or a whole vertical. Your vertical stays the lead.</Step>
            <Step n={5}>Click <strong>Add event</strong>. It appears straight away for everyone.</Step>
          </ol>
          <p>In <strong>Agenda</strong> view, use the <strong>Add event</strong> button above the list instead.</p>

          <h3>Edit or delete</h3>
          <ol className="steps">
            <Step n={1}>Click one of your vertical's events. It shows <strong>Edit</strong> and <strong>Delete</strong> buttons.</Step>
            <Step n={2}><strong>Edit</strong> opens the same form. Use it to change dates, or to switch <em>Tentative → Confirmed</em> once something is final, or to <em>Cancelled</em> if it's off.</Step>
            <Step n={3}><strong>Delete</strong> asks you to confirm, then removes the event. Prefer marking it <em>Cancelled</em> if people should still see that it was dropped.</Step>
          </ol>

          <h3>On a phone</h3>
          <p>Tap any date to open that day's list. Tap an event there for details, or tap <strong>Add event on this day</strong> (when logged in).</p>

          <h3>Good habits</h3>
          <ul>
            <li>Add events as <strong>Tentative</strong> first and confirm them once dates and venue are fixed.</li>
            <li>Put organiser contact and faculty in charge, as faculty use this to follow up.</li>
            <li>For a joint event, the vertical that adds it is the <strong>lead</strong> and is the only one (with admin) who can edit or delete it. Agree beforehand who adds it; collaborators can ask the lead or admin for changes.</li>
            <li>Write “GLS” in the title for Guest Lecture Series sessions so they get the microphone mark.</li>
            <li>Every change is logged with your vertical's name, so please don't share the passcode outside your club heads.</li>
          </ul>
        </>}

        {tab === 'admin' && <>
          <p>The admin passcode can add, edit and delete events for <strong>every</strong> vertical (the form gets a vertical dropdown), and opens the <strong>Admin</strong> panel from the top bar.</p>
          <h3>Admin panel</h3>
          <ul>
            <li><strong>Exams &amp; holidays</strong>: add, edit or remove the grey bands (e.g. MSTs, end-sems, holidays). Events can still be added on these days.</li>
            <li><strong>Sub-clubs</strong>: add a club, rename it (full name plus a short label like <em>CoC</em> shown on bars), or hide one that's no longer active. Hidden clubs stay on old events but can't be picked for new ones.</li>
            <li><strong>Passcodes</strong>: set a new passcode for any vertical or for admin (8+ characters, all different). Anyone using the old one is asked to log in again at their next save.</li>
            <li><strong>History</strong>: every add, edit and delete with who did it and when. Expand a row to see the before/after values.</li>
          </ul>
          <h3>Start of semester checklist</h3>
          <ol className="steps">
            <Step n={1}>Change all five passcodes and send each vertical its own.</Step>
            <Step n={2}>Add exam weeks and holidays as blackouts.</Step>
            <Step n={3}>Check the sub-club list for new or renamed clubs.</Step>
            <Step n={4}>Share the plain site link with faculty (read-only).</Step>
          </ol>
          <p className="muted">Forgot the admin passcode? It can be reset from the Supabase SQL editor; see the README.</p>
        </>}

        {tab === 'faq' && <dl className="faq">
          <dt>Two events are on the same day. Is that a problem?</dt>
          <dd>No. Clashes are allowed and simply stack. Check the day if you want to avoid overlapping with a big event.</dd>
          <dt>I entered the right passcode but it says “Wrong passcode”.</dt>
          <dd>Check for typos and caps. The passcode may also have been changed by the admin; ask them for the new one.</dd>
          <dt>It says “Too many wrong passcodes”.</dt>
          <dd>After 8 wrong tries from one network, logins are paused for 15 minutes for safety. Wait and try again.</dd>
          <dt>Why can't I edit an event?</dt>
          <dd>You can only edit your own vertical's events. Ask that vertical's club head, or the admin.</dd>
          <dt>I clicked a date and nothing happened.</dt>
          <dd>Adding needs a login. Without one, the calendar is view-only; click events to see details.</dd>
          <dt>I don't see an event someone just added.</dt>
          <dd>If the top bar says <em>Offline</em>, refresh the page. Also check your vertical, sub-club and search filters.</dd>
          <dt>Can I see dates outside {range}?</dt>
          <dd>Not yet. The admin can extend the range; see the README.</dd>
          <dt>We're running an event with another club. Who adds it?</dt>
          <dd>One of you adds it and lists the others under <em>Collaborating with</em>. It then shows under every collaborator's filters, but only the lead vertical (and admin) can edit it.</dd>
          <dt>Is my data safe?</dt>
          <dd>Viewers can only read. Every change goes through a server-side passcode check and is recorded in the history.</dd>
        </dl>}
      </div>
    </Modal>
  )
}
