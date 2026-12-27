import { createChanges } from './changes.ts'
import { cursor, type Delta } from '../shared/updates.ts'
import { decodeDecision, validateDecision } from './decision.ts'
import { useSyncExternalStore } from 'react'
import type { Host } from './harness.ts'
import { evaluateFor, meteredIds, scheduleFor, type DisplayRoute } from '../shared/billing.ts'
import type { Grant, Snapshot } from '../shared/target.ts'

// One read for the whole profile. Bind its provider decision to the current
// session selection at render time; only explicit owner changes submit a target.
export type Reading = { data: Snapshot; time: number; zone?: string }
const empty = () => null
const inactive = () => () => {}

// Peak boundaries fall on whole minutes. A timed approval can end at any
// millisecond, so its rounded countdown changes on a separate minute grid.
function nextTick(data: Snapshot, time: number) {
  let delay = 60000 - time % 60000
  if (data.quota?.remaining !== 0) {
    for (const grant of data.exceptions?.grants ?? []) {
      const offset = (grant.until - time) % 60000
      if (offset > 0) delay = Math.min(delay, offset)
    }
  }
  return time + delay
}

export function createClock(host: Host) {
  let reading: Reading | null = null
  let request: AbortController | undefined
  let focusLoading = false
  let timer: number | undefined
  let remove: (() => void) | undefined
  let previous: Snapshot | undefined
  let serials: { quota?: number; exceptions?: number } = {}
  let fullOnly = false
  let zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  let expires = 0
  const channelName = 'peak-guard-v1'
  let channel: BroadcastChannel | undefined
  // Cross-window notifications are optional. Host reads remain authoritative.
  function closeChannel() {
    const current = channel
    channel = undefined
    try { current?.close() } catch { /* Continue removing local subscriptions. */ }
  }
  const changes = createChanges(() => previous?.issuedAt, confirmed => {
    // Drop confirmed revocations from the view only. Keep the original delta
    // base intact and never revoke a newer grant received during the POST.
    const extra = reading?.data.exceptions
    if (reading && extra && confirmed && 'serial' in confirmed &&
      ('revokeAll' in confirmed || confirmed.minutes === 0) &&
      reading.data.generation === confirmed.generation && reading.data.revision === confirmed.revision &&
      extra.serial === confirmed.serial) {
      const keep = (grant: Grant) => 'sessionId' in confirmed && grant.sessionId !== confirmed.sessionId
      const exceptions = { ...extra, grants: extra.grants.filter(keep), once: extra.once?.filter(keep) }
      publish({ ...reading, data: { ...reading.data, exceptions } }, true)
    }
    refresh(undefined, true)
    // The last subscriber may have left while the POST was in flight.
    try {
      if (!listeners.size && typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(channelName)
      channel?.postMessage('refresh')
    } catch { closeChannel() }
    finally { if (!listeners.size) closeChannel() }
  })
  const listeners = new Set<() => void>()
  function publish(next: Reading | null, force = false) {
    if (next === reading) return
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (!force && reading && next && zone === localZone && reading.data.generation === next.data.generation &&
      reading.data.revokeAll === next.data.revokeAll &&
      reading.data.quota?.serial === next.data.quota?.serial &&
      reading.data.quota?.unavailable === next.data.quota?.unavailable &&
      reading.data.exceptions?.serial === next.data.exceptions?.serial &&
      reading.data.revision === next.data.revision && reading.data.mode === next.data.mode &&
      reading.data.nextChange === next.data.nextChange && reading.data.reason === next.data.reason &&
      nextTick(next.data, reading.time) === nextTick(next.data, next.time) &&
      reading.data.commandcode?.nextChange === next.data.commandcode?.nextChange &&
      meteredIds.every(p => reading?.data.actions[p] === next.data.actions[p])) return
    zone = localZone
    reading = next && { ...next, zone }
    for (const fn of listeners) fn()
  }
  function stop() {
    window.clearTimeout(timer)
    request?.abort()
    request = undefined
    focusLoading = false
  }
  function refresh(event?: Event, retain = false) {
    // Only duplicate focus reads can share an in-flight request. Mutations,
    // cross-window notifications and invalidations must supersede it.
    if (event?.type === 'focus' && focusLoading && !request?.signal.aborted &&
      !document.hidden && navigator.onLine !== false && Date.now() < expires) return
    stop()
    if ((!retain && event?.type !== 'focus') || Date.now() >= expires || document.hidden || navigator.onLine === false) publish(null)
    if (!listeners.size || event?.type === 'offline' || navigator.onLine === false) {
      changes.settle()
      return
    }
    if (document.hidden) return
    focusLoading = event?.type === 'focus'
    void load(!retain && !focusLoading)
  }
  async function load(forceFull = false, recovering = false) {
    const base = previous
    const token = !fullOnly && !forceFull && reading && !changes.needsFull() ? cursor(base) : undefined
    const controller = new AbortController()
    request = controller
    const start = Date.now()
    const leaseLeft = reading ? expires - start : Infinity
    function retryExpiredLease() {
      window.clearTimeout(timer)
      publish(null)
      if (request === controller) void load(true, true)
    }
    timer = window.setTimeout(() => {
      if (request !== controller) return
      controller.abort()
      if (!recovering && leaseLeft <= 5000) return retryExpiredLease()
      publish(null)
    }, Math.max(1, Math.min(5000, leaseLeft)))
    try {
      const response = await fetch('./peak-guard/decision', {
        headers: token ? { 'X-Peak-Guard-Since': token } : undefined,
        cache: 'no-store', signal: controller.signal, redirect: 'error',
      })
      if (!response.ok) throw Error('decision unavailable')
      const reply: Snapshot | Delta = await response.json()
      if (request !== controller) return
      if (controller.signal.aborted) throw Error('Timed out')
      const { data, partial } = decodeDecision(reply, base, !!token, serials)
      const form = host.configForms.get?.('peak-guard')?.getSnapshot()
      const time = data.issuedAt + Math.max(0, Date.now() - start)
      // A short lease can expire in transit at a price or grant boundary.
      // Never publish it. Allow one fresh read before ordinary error backoff.
      if (!recovering && Number.isSafeInteger(data.issuedAt) && Number.isSafeInteger(data.validUntil) &&
        data.issuedAt < data.validUntil && data.validUntil <= time) return retryExpiredLease()
      if (controller.signal.aborted) throw Error('stale decision')
      validateDecision(data, previous, time, form, partial)
      // A discarded optional record must not erase the last verified serial
      // or reintroduce an old approval into the delta base.
      if (base?.generation !== data.generation || data.sequence === undefined) serials = {}
      serials.quota = data.quota?.serial ?? serials.quota
      serials.exceptions = data.exceptions?.serial ?? serials.exceptions
      previous = data
      expires = start + data.validUntil - data.issuedAt
      window.clearTimeout(timer)
      publish({ data, time })
      if (!partial) changes.settle(data)
      // One timer per window, even when several sessions share the balance.
      const spending = data.quota?.limit && data.exceptions?.grants.length
      const pollAt = data.quota?.remaining !== 0 && (spending || data.exceptions?.once?.length)
        ? Date.now() + 2000 : Infinity
      const advance = () => {
        if (request !== controller) return
        const current = data.issuedAt + Math.max(0, Date.now() - start)
        if (current >= data.validUntil || Date.now() < start) return refresh()
        if (reading && current >= nextTick(data, reading.time)) publish({ data, time: current })
        // Renew a still-valid projection before its lease ends. Never extend it
        // beyond a pricing boundary or leave the composer unlocked between reads.
        const renew = data.validUntil !== data.nextChange && data.validUntil !== data.commandcode?.nextChange && !data.exceptions?.grants.some(g => g.until === data.validUntil) ? 5000 : 0
        if (Date.now() >= pollAt || (renew && data.validUntil - current <= renew)) {
          void load()
          return
        }
        timer = window.setTimeout(advance, Math.min(pollAt - Date.now(), data.validUntil - current - renew, nextTick(data, current) - current))
      }
      advance()
    } catch {
      if (request !== controller) return
      window.clearTimeout(timer)
      if (!recovering && token && !controller.signal.aborted) {
        fullOnly = true
        publish(null)
        return void load(true, true)
      }
      publish(null)
      changes.settle()
      timer = window.setTimeout(refresh, 15000)
    } finally {
      if (request === controller) focusLoading = false
    }
  }
  function subscribe(fn: () => void) {
    listeners.add(fn)
    if (listeners.size === 1) {
      const form = host.configForms.get?.('peak-guard')
      const off = form?.subscribe(refresh)
      const offSettings = host.configForms.describe().subscribe(refresh)
      const events = ['focus', 'pageshow', 'online', 'offline']
      for (const event of events) window.addEventListener(event, refresh)
      document.addEventListener('visibilitychange', refresh)
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          channel = new BroadcastChannel(channelName)
          channel.onmessage = () => refresh(undefined, true)
        }
      } catch { closeChannel() }
      remove = () => {
        closeChannel()
        off?.()
        offSettings()
        for (const event of events) window.removeEventListener(event, refresh)
        document.removeEventListener('visibilitychange', refresh)
        stop()
        reading = null
        previous = undefined
        serials = {}
        changes.settle()
      }
      refresh()
    }
    return () => {
      listeners.delete(fn)
      if (!listeners.size) remove?.()
    }
  }
  return { changes, subscribe, get: () => reading }
}
export type Clock = ReturnType<typeof createClock>
export function useReading(clock: Clock, active = true) {
  return useSyncExternalStore(active ? clock.subscribe : inactive, active ? clock.get : empty, empty)
}

export function warningAt(reading: Reading | null, route: DisplayRoute | undefined, enabled: boolean, lead: number) {
  if (!reading || !route) return null
  const { data, time } = reading
  const action = route === 'reference' ? 'unknown' : data.actions[route]
  const schedule = scheduleFor(data, route)
  if (!schedule || !action || action === 'bypass' || (!enabled && action !== 'deny') || schedule.nextChange === null) return null
  const minutes = Math.ceil((schedule.nextChange - time) / 60000)
  const upcoming = schedule.state !== 'peak'
  if (upcoming && (minutes > lead || evaluateFor(route, schedule.nextChange).state !== 'peak')) return null
  return { end: schedule.nextChange, minutes, upcoming, action }
}
