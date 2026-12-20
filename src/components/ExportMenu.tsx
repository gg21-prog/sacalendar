import { useEffect, useRef, useState } from 'react'
import { CONFIG, DEMO_MODE } from '../config'
import { Icon } from './Icons'

interface Props {
  onDownloadIcs: (filteredOnly: boolean) => void
  onPrint: () => void
}

export function ExportMenu({ onDownloadIcs, onPrint }: Props) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const feed = new URL(`${import.meta.env.BASE_URL}${CONFIG.icsFeedPath}`, window.location.origin).href
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <div className="menu" ref={ref}>
      <button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="download" /> <span className="hide-sm">Export</span></button>
      {open && (
        <div className="popover menu-pop" role="menu">
          <button role="menuitem" onClick={() => { onPrint(); setOpen(false) }}><Icon name="printer" /> Print / save as PDF</button>
          <button role="menuitem" onClick={() => { onDownloadIcs(true); setOpen(false) }}><Icon name="calendar" /> Download .ics (current filters)</button>
          <button role="menuitem" onClick={() => { onDownloadIcs(false); setOpen(false) }}><Icon name="calendar" /> Download .ics (everything)</button>
          {!DEMO_MODE && (
            <div className="feed">
              <strong>Subscribe</strong>
              <p className="muted">Add this URL in Google Calendar (“From URL”) or Outlook. It refreshes every few hours.</p>
              <div className="feed-row">
                <input readOnly value={feed} onFocus={(e) => e.currentTarget.select()} aria-label="Calendar feed URL" />
                <button className="btn small" onClick={async () => { await navigator.clipboard.writeText(feed); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Copied' : 'Copy'}</button>
              </div>
              <a href={feed.replace(/^https?:/, 'webcal:')}>Open in calendar app</a>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
