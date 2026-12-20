import { useState } from 'react'
import { DEMO_MODE } from '../config'
import type { Role, RpcResult } from '../types'
import { Modal } from './Modal'

interface Props {
  onClose: () => void
  unlock: (passcode: string) => Promise<RpcResult<{ role: Role }>>
}

export function UnlockDialog({ onClose, unlock }: Props) {
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pass) return
    setBusy(true)
    setError(null)
    const res = await unlock(pass)
    setBusy(false)
    if (res.ok) onClose()
    else setError(res.error)
  }
  return (
    <Modal title="Unlock editing" onClose={onClose}>
      <form onSubmit={submit} className="form">
        <p className="muted">Enter your vertical's passcode (or the admin passcode). It's checked on the server and kept only until you close this tab.</p>
        <label>
          Passcode
          <input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} data-autofocus required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        {DEMO_MODE && <p className="hint">Demo passcodes: <code>admin-demo</code>, <code>academic-demo</code>, <code>technical-demo</code>, <code>sports-demo</code>, <code>cultural-demo</code></p>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy || !pass}>{busy ? 'Checking…' : 'Unlock'}</button>
        </div>
      </form>
    </Modal>
  )
}
