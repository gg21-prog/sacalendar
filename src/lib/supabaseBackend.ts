import { createClient } from '@supabase/supabase-js'
import { CONFIG } from '../config'
import type { Blackout, CalEvent, RpcResult, SubClub, Vertical } from '../types'
import type { Backend } from './backend'

export function createSupabaseBackend(): Backend {
  const sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  async function all<T>(table: string, order: string): Promise<T[]> {
    const { data, error } = await sb.from(table).select('*').order(order)
    if (error) throw new Error(`${table}: ${error.message}`)
    return data as T[]
  }

  return {
    kind: 'supabase',
    async load() {
      const [verticals, subClubs, events, blackouts] = await Promise.all([
        all<Vertical>('verticals', 'sort'),
        all<SubClub>('sub_clubs', 'sort'),
        all<CalEvent>('events', 'start_date'),
        all<Blackout>('blackouts', 'start_date'),
      ])
      return { verticals, subClubs, events, blackouts }
    },
    async rpc<T>(fn: string, args: Record<string, unknown>) {
      const { data, error } = await sb.rpc(fn, args)
      if (error) return { ok: false, error: error.message } as RpcResult<T>
      return data as RpcResult<T>
    },
    subscribe(onChange, onStatus) {
      const channel = sb.channel('calendar-changes')
      for (const table of ['events', 'blackouts', 'sub_clubs']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange())
      }
      channel.subscribe((status) => onStatus(status === 'SUBSCRIBED'))
      return () => { sb.removeChannel(channel) }
    },
  }
}
