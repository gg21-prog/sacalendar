import { useCallback, useEffect, useRef, useState } from 'react'
import { getBackend, type Backend } from '../lib/backend'
import { cleanDescription } from '../lib/ics'
import type { CalendarData } from '../types'

const EMPTY: CalendarData = { verticals: [], subClubs: [], events: [], blackouts: [] }

export function useCalendarData() {
  const [data, setData] = useState<CalendarData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState(false)
  const [backend, setBackend] = useState<Backend | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const seq = useRef(0)

  const refresh = useCallback(async () => {
    const b = await getBackend()
    const mine = ++seq.current
    try {
      const d = await b.load()
      d.events = d.events.map((e) => ({ ...e, description: cleanDescription(e.description) }))
      if (mine === seq.current) { setData(d); setError(null) }
    } catch (e) {
      if (mine === seq.current) setError((e as Error).message)
    } finally {
      if (mine === seq.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    let unsub = () => {}
    let cancelled = false
    getBackend().then((b) => {
      if (cancelled) return
      setBackend(b)
      refresh()
      unsub = b.subscribe(() => {
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(refresh, 250)
      }, setLive)
    }).catch((e) => { setError((e as Error).message); setLoading(false) })
    // Fallback for flaky realtime connections: refresh when the tab becomes visible again.
    const onVis = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', onVis)
    return () => { cancelled = true; unsub(); document.removeEventListener('visibilitychange', onVis) }
  }, [refresh])

  return { data, loading, error, live, backend, refresh }
}
