import { DEMO_MODE } from '../config'
import type { CalendarData, RpcResult } from '../types'

export type RpcName =
  | 'unlock' | 'create_event' | 'update_event' | 'delete_event'
  | 'upsert_blackout' | 'delete_blackout' | 'upsert_sub_club' | 'set_passcode' | 'get_audit_log'

export interface Backend {
  kind: 'supabase' | 'demo'
  load(): Promise<CalendarData>
  /** Args are passed by name, in the order the SQL function declares them. */
  rpc<T = unknown>(fn: RpcName, args: Record<string, unknown>): Promise<RpcResult<T>>
  /** Calls onChange whenever calendar data changes (on any device). Returns unsubscribe. */
  subscribe(onChange: () => void, onStatus: (live: boolean) => void): () => void
}

let backendPromise: Promise<Backend> | null = null

export function getBackend(): Promise<Backend> {
  if (!backendPromise) {
    backendPromise = __DEMO_BUILD__ && DEMO_MODE
      ? import('./demoBackend').then((m) => m.createDemoBackend())
      : import('./supabaseBackend').then((m) => m.createSupabaseBackend())
  }
  return backendPromise
}
