import { useState } from 'react'
import { Modal } from './Modal'

interface Props {
  title: string
  message: React.ReactNode
  confirmLabel: string
  onConfirm: () => Promise<string | null> // returns an error message or null
  onClose: () => void
}

export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <Modal title={title} onClose={onClose} footer={
      <>
        <button className="btn" onClick={onClose} data-autofocus>Cancel</button>
        <button className="btn danger" disabled={busy} onClick={async () => {
          setBusy(true)
          const err = await onConfirm()
          setBusy(false)
          if (err) setError(err)
          else onClose()
        }}>{busy ? 'Working…' : confirmLabel}</button>
      </>
    }>
      <p>{message}</p>
      {error && <p className="error" role="alert">{error}</p>}
    </Modal>
  )
}
