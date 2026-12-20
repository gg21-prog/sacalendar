import { useCallback, useState } from 'react'
import type { Backend, RpcName } from '../lib/backend'
import type { Role, RpcResult } from '../types'

const KEY = 'vjti-cal-session'

interface Session { role: Role; passcode: string }

function read(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

/**
 * Editing session. The passcode is kept only in sessionStorage (cleared when the tab closes)
 * because the server re-verifies it on every write; the client never decides permissions.
 */
export function useSession(backend: Backend | null) {
  const [session, setSession] = useState<Session | null>(read)

  const lock = useCallback(() => {
    sessionStorage.removeItem(KEY)
    setSession(null)
  }, [])

  const unlock = useCallback(async (passcode: string): Promise<RpcResult<{ role: Role }>> => {
    if (!backend) return { ok: false, error: 'Still connecting, try again in a moment.' }
    const res = await backend.rpc<{ role: Role }>('unlock', { p_passcode: passcode })
    if (res.ok) {
      const s = { role: res.data.role, passcode }
      sessionStorage.setItem(KEY, JSON.stringify(s))
      setSession(s)
    }
    return res
  }, [backend])

  /** Calls a write RPC with the session passcode; locks the session if the passcode stopped working. */
  const call = useCallback(async <T,>(fn: RpcName, args: Record<string, unknown>): Promise<RpcResult<T>> => {
    if (!backend || !session) return { ok: false, error: 'Unlock editing first.' }
    const res = await backend.rpc<T>(fn, { p_passcode: session.passcode, ...args })
    if (!res.ok && /Wrong passcode/.test(res.error)) {
      lock()
      return { ok: false, error: 'Your passcode is no longer valid (it may have been changed). Please unlock again.' }
    }
    return res
  }, [backend, session, lock])

  return { role: session?.role ?? null, unlock, lock, call }
}
