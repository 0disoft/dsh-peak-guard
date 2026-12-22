import { useMemo, useSyncExternalStore } from 'react'
import type { Clock, Reading } from './clock.ts'
import { scheduleFor, type DisplayRoute } from '../shared/billing.ts'
import type { Grant, Snapshot } from '../shared/target.ts'

const grants = new WeakMap<Snapshot, Map<string, { grant: Grant; once: boolean }>>()
function lookup(data: Snapshot, sessionId: string) {
  let index = grants.get(data)
  if (!index) {
    index = new Map()
    for (const grant of data.exceptions?.grants ?? []) index.set(grant.sessionId, { grant, once: false })
    for (const grant of data.exceptions?.once ?? []) index.set(grant.sessionId, { grant, once: true })
    grants.set(data, index)
  }
  return index.get(sessionId)
}

const inactive = () => () => {}
const empty = () => null

// Keep React's snapshot identity stable for unrelated profile updates. Only
// grants that can spend the balance need intermediate counts. Exhaustion and
// storage failure affect every denied route, including unopened approvals.
export function useSession(clock: Clock, sessionId: string, route?: DisplayRoute, model?: string) {
  const select = useMemo(() => {
    let last: Reading | null = null
    let key: string | undefined
    let view: { reading: Reading; held?: Grant; single?: Grant } | null = null
    return () => {
      const reading = clock.get()
      if (last === reading) return view
      last = reading
      if (!reading || !route) {
        key = undefined
        return view = null
      }
      const { data, time, zone } = reading
      const schedule = scheduleFor(data, route)
      const action = route === 'reference' ? 'unknown' : data.actions[route]
      const extra = action === 'deny' ? data.exceptions : undefined
      const entry = extra && lookup(data, sessionId)
      const held = entry?.grant.provider === route && entry.grant.model === model ? entry.grant : undefined
      const single = entry?.once ? held : undefined
      const quota = action === 'deny' ? data.quota : undefined
      const visible = held || quota?.remaining === 0 ? quota : undefined
      const minute = held && quota?.remaining !== 0
        ? Math.ceil((held.until - time) / 60000) : Math.floor(time / 60000)
      const next = JSON.stringify([zone, data.generation, data.revision, data.mode, action, schedule?.state,
        schedule?.reason, schedule?.nextChange, minute, !!extra, !!extra?.once, !!single,
        held?.until, visible?.limit, visible?.remaining, visible?.unavailable])
      if (next !== key) {
        key = next
        view = { reading, held, single }
      }
      return view
    }
  }, [clock, sessionId, route, model])
  return useSyncExternalStore(route ? clock.subscribe : inactive, select, empty)
}
