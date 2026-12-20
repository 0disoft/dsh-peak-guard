import { cursor, merge, type Delta } from '../shared/updates.ts'
import { useSyncExternalStore } from 'react'
import type { Host } from './harness.ts'
import { providers, type Mutation, type Provider, type Snapshot } from '../shared/target.ts'
import { evaluatePeak } from '../shared/pricing.ts'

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
  let timer: number | undefined
  let remove: (() => void) | undefined
  let previous: Snapshot | undefined
  let fullOnly = false
  let zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  let expires = 0
  let channel: BroadcastChannel | undefined
  async function change(input: Mutation) {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 5000)
    try {
      const response = await fetch('./peak-guard/decision', {
        method: 'POST', redirect: 'error', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-Peak-Guard': '1' },
        body: JSON.stringify(input),
      })
      return response.status === 204
    } catch { return false }
    finally {
      window.clearTimeout(timeout)
      channel?.postMessage('refresh')
      refresh(undefined, true)
    }
  }
  const listeners = new Set<() => void>()
  function publish(next: Reading | null) {
    if (next === reading) return
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (reading && next && zone === localZone && reading.data.generation === next.data.generation &&
      reading.data.revokeAll === next.data.revokeAll &&
      reading.data.quota?.serial === next.data.quota?.serial &&
      reading.data.quota?.unavailable === next.data.quota?.unavailable &&
      reading.data.exceptions?.serial === next.data.exceptions?.serial &&
      reading.data.revision === next.data.revision && reading.data.mode === next.data.mode &&
      reading.data.nextChange === next.data.nextChange && reading.data.reason === next.data.reason &&
      nextTick(next.data, reading.time) === nextTick(next.data, next.time) &&
      providers.every(p => reading?.data.actions[p] === next.data.actions[p])) return
    zone = localZone
    reading = next && { ...next, zone }
    for (const fn of listeners) fn()
  }
  function stop() {
    window.clearTimeout(timer)
    request?.abort()
    request = undefined
  }
  function refresh(event?: Event, retain = false) {
    stop()
    if ((!retain && event?.type !== 'focus') || Date.now() >= expires || document.hidden || navigator.onLine === false) publish(null)
    if (!listeners.size || event?.type === 'offline' || document.hidden || navigator.onLine === false) return
    void load(!retain && event?.type !== 'focus')
  }
  async function load(forceFull = false, recovering = false) {
    const base = previous
    const token = !fullOnly && !forceFull && reading ? cursor(base) : undefined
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
      const partial = 'delta' in reply
      if (partial && (!base || !token)) throw Error('Missing base')
      const data = partial ? merge(base!, reply) : reply
      if (data.sequence !== undefined && (!Number.isSafeInteger(data.sequence) || data.sequence < 1 ||
        (base?.generation === data.generation && (data.sequence < (base.sequence ?? 0) ||
          (data.quota?.serial ?? 0) < (base.quota?.serial ?? 0) ||
          (data.exceptions?.serial ?? 0) < (base.exceptions?.serial ?? 0))))) throw Error('Out of order')
      const form = host.configForms.get?.('peak-guard')?.getSnapshot()
      const time = data.issuedAt + Math.max(0, Date.now() - start)
      // A short lease can expire in transit at a price or grant boundary.
      // Never publish it. Allow one fresh read before ordinary error backoff.
      if (!recovering && Number.isSafeInteger(data.issuedAt) && Number.isSafeInteger(data.validUntil) &&
        data.issuedAt < data.validUntil && data.validUntil <= time) return retryExpiredLease()
      const schedule = evaluatePeak(time)
      if (controller.signal.aborted || data.protocol !== 1 || typeof data.generation !== 'string' || !data.generation || data.scope !== 'profile'
        || !Number.isSafeInteger(data.revision) || !Number.isSafeInteger(data.issuedAt)
        || !Number.isSafeInteger(data.validUntil) || data.validUntil <= time || data.validUntil > data.issuedAt + 60000
        || !['observe', 'enforce'].includes(data.mode)
        || !form || form.status !== 'ready' || form.revision !== data.revision
        || form.value?.policy?.schema !== 1 || form.value.policy.mode !== data.mode
        || (previous?.generation === data.generation && previous.revision > data.revision)
        || !providers.every(p => ['allow', 'deny', 'unknown', 'bypass'].includes(data.actions[p]))
        || data.state !== schedule.state || data.nextChange !== schedule.nextChange || data.reason !== schedule.reason
        || (data.nextChange !== null && data.validUntil > data.nextChange)
        || providers.some(p => data.actions[p] === 'deny' && (data.mode !== 'enforce' || data.state !== 'peak'))) {
        throw Error('stale decision')
      }
      const quota = data.quota
      if (quota && (![quota.serial, quota.limit, quota.next].every(n => Number.isSafeInteger(n) && n >= 0) ||
        (quota.remaining === null ? quota.limit !== 0 || quota.unavailable :
          !Number.isSafeInteger(quota.remaining) || quota.remaining < 0 || quota.remaining > quota.limit))) {
        if (partial) throw Error('Invalid balance')
        delete data.exceptions
        delete data.quota
      }
      const extra = data.exceptions
      if (extra && (extra.version !== 1 || !Number.isSafeInteger(extra.serial) ||
        (previous?.generation === data.generation && (previous.exceptions?.serial ?? 0) > extra.serial) ||
        !Array.isArray(extra.grants) || (extra.once !== undefined && !Array.isArray(extra.once)) ||
        [...extra.grants, ...extra.once ?? []].some(g => !g.sessionId || !g.model ||
          !providers.includes(g.provider) || !Number.isSafeInteger(g.until) ||
          g.until < data.validUntil || g.until > (data.nextChange ?? 0)))) {
        if (partial) throw Error('Invalid exception')
        delete data.exceptions
      }
      previous = data
      expires = start + data.validUntil - data.issuedAt
      window.clearTimeout(timer)
      publish({ data, time })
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
        const renew = data.validUntil !== data.nextChange && !data.exceptions?.grants.some(g => g.until === data.validUntil) ? 5000 : 0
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
      timer = window.setTimeout(refresh, 15000)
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
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('peak-guard-v1')
        channel.onmessage = () => refresh(undefined, true)
      }
      remove = () => {
        channel?.close()
        channel = undefined
        off?.()
        offSettings()
        for (const event of events) window.removeEventListener(event, refresh)
        document.removeEventListener('visibilitychange', refresh)
        stop()
        reading = null
        previous = undefined
      }
      refresh()
    }
    return () => {
      listeners.delete(fn)
      if (!listeners.size) remove?.()
    }
  }
  return { change, subscribe, get: () => reading }
}
export type Clock = ReturnType<typeof createClock>
export function useReading(clock: Clock, active = true) {
  return useSyncExternalStore(active ? clock.subscribe : inactive, active ? clock.get : empty, empty)
}

export function warningAt(reading: Reading | null, route: Provider | undefined, enabled: boolean, lead: number) {
  if (!reading || !route) return null
  const { data, time } = reading
  const action = data.actions[route]
  if (action === 'bypass' || (!enabled && action !== 'deny') || data.nextChange === null) return null
  const minutes = Math.ceil((data.nextChange - time) / 60000)
  const upcoming = data.state !== 'peak'
  if (upcoming && (minutes > lead || evaluatePeak(data.nextChange).state !== 'peak')) return null
  return { end: data.nextChange, minutes, upcoming, action }
}
