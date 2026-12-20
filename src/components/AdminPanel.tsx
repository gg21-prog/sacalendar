import { useCallback, useEffect, useState } from 'react'
import { format } from 'date-fns'
import { CONFIG } from '../config'
import type { RpcName } from '../lib/backend'
import { fmtRange } from '../lib/dates'
import { roleLabel } from '../lib/format'
import type { AuditEntry, Blackout, CalendarData, RpcResult, SubClub } from '../types'
import { Icon } from './Icons'
import { Modal } from './Modal'

type Call = <T>(fn: RpcName, args: Record<string, unknown>) => Promise<RpcResult<T>>

interface Props {
  data: CalendarData
  call: Call
  onClose: () => void
}

type Tab = 'blackouts' | 'clubs' | 'passcodes' | 'history'

export function AdminPanel({ data, call, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('blackouts')
  return (
    <Modal title="Admin" onClose={onClose} wide>
      <div className="tabs" role="tablist">
        {([['blackouts', 'Exams & holidays'], ['clubs', 'Sub-clubs'], ['passcodes', 'Passcodes'], ['history', 'History']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'blackouts' && <Blackouts blackouts={data.blackouts} call={call} />}
      {tab === 'clubs' && <Clubs data={data} call={call} />}
      {tab === 'passcodes' && <Passcodes data={data} call={call} />}
      {tab === 'history' && <History data={data} call={call} />}
    </Modal>
  )
}

function useAction() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (p: Promise<RpcResult<unknown>>, okText: string) => {
    setBusy(true)
    const r = await p
    setBusy(false)
    setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error })
    return r.ok
  }
  const view = msg && <p className={msg.ok ? 'success' : 'error'} role="status">{msg.text}</p>
  return { run, busy, view }
}

function Blackouts({ blackouts, call }: { blackouts: Blackout[]; call: Call }) {
  const blank = { id: '', title: '', kind: 'exam' as Blackout['kind'], start_date: CONFIG.rangeStart, end_date: CONFIG.rangeStart }
  const [f, setF] = useState(blank)
  const { run, busy, view } = useAction()
  return (
    <div className="admin-section">
      <p className="muted">Shown to everyone as a grey band. Events can still be added on these days.</p>
      <ul className="admin-list">
        {blackouts.map((b) => (
          <li key={b.id}>
            <span><strong>{b.title}</strong> <span className="muted">· {b.kind} · {fmtRange(b.start_date, b.end_date, true)}</span></span>
            <span className="row-actions">
              <button className="btn small" onClick={() => setF({ ...b })}><Icon name="edit" size={14} /> Edit</button>
              <button className="btn small danger" disabled={busy} onClick={() => {
                if (confirm(`Delete blackout "${b.title}"?`)) run(call('delete_blackout', { p_id: b.id }), 'Blackout deleted.')
              }}><Icon name="trash" size={14} /> Delete</button>
            </span>
          </li>
        ))}
        {!blackouts.length && <li className="muted">No blackouts yet.</li>}
      </ul>
      <form className="form inline-form" onSubmit={async (e) => {
        e.preventDefault()
        const ok = await run(call('upsert_blackout', { p_blackout: { ...f, id: f.id || null } }), f.id ? 'Blackout updated.' : 'Blackout added.')
        if (ok) setF(blank)
      }}>
        <h4 className="span-2">{f.id ? 'Edit blackout' : 'Add blackout'}</h4>
        <label className="span-2">Title<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required placeholder="e.g. End-semester exams" /></label>
        <label>Kind
          <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Blackout['kind'] })}>
            <option value="exam">Exam</option><option value="holiday">Holiday</option><option value="other">Other</option>
          </select>
        </label>
        <span />
        <label>Start<input type="date" value={f.start_date} required onChange={(e) => setF({ ...f, start_date: e.target.value, end_date: f.end_date < e.target.value ? e.target.value : f.end_date })} /></label>
        <label>End<input type="date" value={f.end_date} min={f.start_date} required onChange={(e) => setF({ ...f, end_date: e.target.value })} /></label>
        <div className="form-actions span-2">
          {f.id && <button type="button" className="btn" onClick={() => setF(blank)}>Cancel edit</button>}
          <button className="btn primary" disabled={busy}>{f.id ? 'Save' : 'Add'}</button>
        </div>
        {view && <div className="span-2">{view}</div>}
      </form>
    </div>
  )
}

function Clubs({ data, call }: { data: CalendarData; call: Call }) {
  const [edit, setEdit] = useState<Partial<SubClub> | null>(null)
  const { run, busy, view } = useAction()
  return (
    <div className="admin-section">
      <p className="muted">Rename, hide or add sub-clubs. Hidden clubs stay on existing events but can't be picked for new ones.</p>
      {view}
      {data.verticals.map((v) => (
        <details key={v.id} className="club-group">
          <summary>{v.name} <span className="muted">({data.subClubs.filter((c) => c.vertical_id === v.id).length})</span></summary>
          <ul className="admin-list">
            {data.subClubs.filter((c) => c.vertical_id === v.id).map((c) => (
              <li key={c.id} className={c.active ? '' : 'inactive'}>
                <span>{c.short_name && <strong>{c.short_name} · </strong>}{c.name}{!c.active && <span className="muted"> (hidden)</span>}</span>
                <span className="row-actions">
                  <button className="btn small" onClick={() => setEdit(c)}>Rename</button>
                  <button className="btn small" disabled={busy} onClick={() => run(call('upsert_sub_club', { p_club: { ...c, active: !c.active } }), c.active ? 'Hidden.' : 'Shown again.')}>{c.active ? 'Hide' : 'Show'}</button>
                </span>
              </li>
            ))}
          </ul>
          <button className="btn small" onClick={() => setEdit({ vertical_id: v.id, name: '', short_name: '', active: true })}><Icon name="plus" size={14} /> Add sub-club to {v.name}</button>
        </details>
      ))}
      {edit && (
        <form className="form inline-form" onSubmit={async (e) => {
          e.preventDefault()
          const ok = await run(call('upsert_sub_club', { p_club: { ...edit, id: edit.id ?? null } }), edit.id ? 'Sub-club saved.' : 'Sub-club added.')
          if (ok) setEdit(null)
        }}>
          <h4 className="span-2">{edit.id ? 'Rename sub-club' : `New ${roleLabel(edit.vertical_id ?? '', data.verticals)} sub-club`}</h4>
          <label>Full name<input value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required maxLength={120} data-autofocus /></label>
          <label><span className="label-text">Short name <span className="muted">(optional, e.g. CoC)</span></span><input value={edit.short_name ?? ''} onChange={(e) => setEdit({ ...edit, short_name: e.target.value })} maxLength={24} /></label>
          <div className="form-actions span-2">
            <button type="button" className="btn" onClick={() => setEdit(null)}>Cancel</button>
            <button className="btn primary" disabled={busy}>Save</button>
          </div>
        </form>
      )}
    </div>
  )
}

function Passcodes({ data, call }: { data: CalendarData; call: Call }) {
  const [role, setRole] = useState(data.verticals[0]?.id ?? 'admin')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const { run, busy, view } = useAction()
  return (
    <form className="form admin-section" onSubmit={async (e) => {
      e.preventDefault()
      if (a !== b) return
      const ok = await run(call('set_passcode', { p_role: role, p_new: a }),
        `Passcode for ${roleLabel(role, data.verticals)} changed. Share it with the club heads.${role === 'admin' ? ' Unlock again with the new admin passcode.' : ''}`)
      if (ok) { setA(''); setB('') }
    }}>
      <p className="muted span-2">Passcodes are stored only as bcrypt hashes. Changing one logs out anyone using the old passcode at their next save.</p>
      <label className="span-2">For
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          {data.verticals.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          <option value="admin">Admin</option>
        </select>
      </label>
      <label>New passcode<input type="password" autoComplete="new-password" minLength={8} value={a} onChange={(e) => setA(e.target.value)} required /></label>
      <label>Repeat<input type="password" autoComplete="new-password" minLength={8} value={b} onChange={(e) => setB(e.target.value)} required /></label>
      {b && a !== b && <p className="error span-2">Passcodes don't match.</p>}
      <div className="form-actions span-2"><button className="btn primary" disabled={busy || a !== b || a.length < 8}>Set passcode</button></div>
      {view && <div className="span-2">{view}</div>}
    </form>
  )
}

const DIFF_SKIP = new Set(['updated_at', 'created_at', 'id', 'updated_by_vertical'])

function summarise(a: AuditEntry): string {
  const o = (a.after ?? a.before ?? {}) as Record<string, unknown>
  const name = (o.title ?? o.name ?? a.entity_id ?? '') as string
  if (a.action === 'update' && a.before && a.after) {
    const changed = Object.keys(a.after).filter((k) => !DIFF_SKIP.has(k) && JSON.stringify(a.after![k]) !== JSON.stringify(a.before![k]))
    return `${name} — changed ${changed.join(', ') || 'nothing'}`
  }
  if (a.entity === 'passcodes') return `passcode for ${a.entity_id}`
  return name
}

function History({ data, call }: { data: CalendarData; call: Call }) {
  const [rows, setRows] = useState<AuditEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    const r = await call<AuditEntry[]>('get_audit_log', { p_limit: 500 })
    if (r.ok) setRows(r.data)
    else setError(r.error)
  }, [call])
  useEffect(() => { load() }, [load])
  if (error) return <p className="error">{error}</p>
  if (!rows) return <p className="muted">Loading…</p>
  return (
    <div className="admin-section">
      <div className="history-head"><span className="muted">Latest {rows.length} changes</span><button className="btn small" onClick={load}>Refresh</button></div>
      <div className="table-wrap">
        <table className="history">
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>What</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="nowrap">{format(new Date(a.at), 'd MMM, h:mm a')}</td>
                <td>{roleLabel(a.actor, data.verticals)}</td>
                <td><span className={`act act-${a.action}`}>{a.action.replace('_', ' ')}</span> <span className="muted">{a.entity.replace('_', '-')}</span></td>
                <td>
                  <details>
                    <summary>{summarise(a)}</summary>
                    <div className="diff">
                      {a.before && <div><strong>Before</strong><pre>{JSON.stringify(a.before, null, 1)}</pre></div>}
                      {a.after && <div><strong>After</strong><pre>{JSON.stringify(a.after, null, 1)}</pre></div>}
                    </div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
