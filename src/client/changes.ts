import { useCallback, useSyncExternalStore } from 'react'
import { quotaWindow } from '../shared/pricing.ts'
import { grantExpiry, type Mutation, type Snapshot } from '../shared/target.ts'

const reasons = {
  conflict: 'changeConflict', permission: 'changePermission', session: 'changeSession',
  window: 'changeWindow', limit: 'changeLimit', storage: 'quotaError',
} as const
type Notice = typeof reasons[keyof typeof reasons] | 'changeError' | 'changeChecking' | 'changeUnknown' | 'changeMatched'
type Pending = { input: Mutation; hostTime?: number }
type State = { notice?: Notice; busy: boolean; awaitingRead?: true; pending?: Pending }

function rejection(response: Response): Notice {
  const code = response.headers?.get('X-Peak-Guard-Reason')
  return code && Object.hasOwn(reasons, code) ? reasons[code as keyof typeof reasons] : 'changeError'
}

// A matching projection confirms current state only, never who changed it.
function reconcile({ input, hostTime }: Pending, data: Snapshot): Notice {
  if (input.generation !== data.generation || input.revision !== data.revision) return 'changeUnknown'
  if ('nextLimit' in input) {
    const q = data.quota
    return q && !q.unavailable && q.serial === input.quotaSerial + 1 && q.next === input.nextLimit
      ? 'changeMatched' : 'changeUnknown'
  }
  if (quotaWindow(data.issuedAt)?.end !== input.peakEnd) return 'changeWindow'
  const extra = data.exceptions
  if (!extra || extra.serial !== input.serial + 1) return 'changeUnknown'
  const all = [...extra.grants, ...extra.once ?? []]
  if ('revokeAll' in input) return all.length ? 'changeUnknown' : 'changeMatched'
  if (!input.minutes) return all.some(g => g.sessionId === input.sessionId) ? 'changeUnknown' : 'changeMatched'
  const grants = input.minutes === 'once' ? extra.once : extra.grants
  const grant = grants?.find(g => g.sessionId === input.sessionId && g.provider === input.provider && g.model === input.model)
  if (!grant) return 'changeUnknown'
  const latest = grantExpiry(input.minutes, data.issuedAt, input.peakEnd)
  if (typeof input.minutes !== 'number') return grant.until === latest ? 'changeMatched' : 'changeUnknown'
  // A different window may have won the same serial with a shorter duration.
  // Bound the effective expiry by the two host samples, never the device clock.
  if (hostTime === undefined || hostTime > data.issuedAt) return 'changeUnknown'
  const earliest = grantExpiry(input.minutes, hostTime, input.peakEnd)
  return grant.until >= earliest && grant.until <= latest ? 'changeMatched' : 'changeUnknown'
}

export function createChanges(hostTime: () => number | undefined, refresh: (confirmed?: Mutation) => void) {
  const states = new Map<string, State>()
  const listeners = new Map<string, Set<() => void>>()
  // All approval controls write against one profile serial. Quota uses its own.
  let approvalBusy = false
  const busy = (key: string) => key === 'quota' ? !!states.get(key)?.busy : approvalBusy
  function update(key: string, state?: State) {
    const sharedChange = key !== 'quota' && !!states.get(key)?.busy !== !!state?.busy
    if (state && (state.busy || listeners.has(key))) states.set(key, state)
    else states.delete(key)
    if (sharedChange) {
      approvalBusy = !!state?.busy
      for (const [id, group] of listeners) {
        if (id !== 'quota') for (const fn of group) fn()
      }
    } else for (const fn of listeners.get(key) ?? []) fn()
  }
  async function submit(key: string, input: Mutation) {
    if (busy(key)) return
    let confirmed: Mutation | undefined
    const pending = { input, hostTime: hostTime() }
    update(key, { busy: true })
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 5000)
    try {
      const response = await fetch('./peak-guard/decision', {
        method: 'POST', redirect: 'error', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-Peak-Guard': '1' },
        body: JSON.stringify(input),
      })
      if (controller.signal.aborted) throw Error('Timed out')
      if (response.status === 204) {
        confirmed = input
        // The rendered controls still carry the pre-write serial until the next read.
        update(key, { busy: true, awaitingRead: true })
      } else if (response.status === 409) {
        update(key, { busy: true, awaitingRead: true, notice: rejection(response) })
      } else if ([400, 403, 503].includes(response.status)) update(key, { busy: false, notice: rejection(response) })
      else throw Error('Unexpected response')
    } catch {
      update(key, { busy: true, notice: 'changeChecking', pending })
    } finally {
      window.clearTimeout(timeout)
      refresh(confirmed)
    }
  }
  return {
    submit,
    subscribe(key: string, fn: () => void) {
      const group = listeners.get(key) ?? new Set()
      listeners.set(key, group)
      group.add(fn)
      return () => {
        group.delete(fn)
        if (group.size) return
        listeners.delete(key)
        if (!states.get(key)?.busy) states.delete(key)
      }
    },
    busy,
    notice: (key: string) => states.get(key)?.notice,
    dismiss(key: string) { if (!states.get(key)?.busy) update(key) },
    needsFull: () => [...states.values()].some(s => s.pending),
    settle(data?: Snapshot, partial = false) {
      for (const [key, state] of states) {
        if (state.awaitingRead) update(key, state.notice ? { busy: false, notice: state.notice } : undefined)
        else if (state.pending && !partial) update(key, { busy: false, notice: data ? reconcile(state.pending, data) : 'changeUnknown' })
      }
    },
  }
}

export function useChange(changes: ReturnType<typeof createChanges>, key: string) {
  const subscribe = useCallback((fn: () => void) => changes.subscribe(key, fn), [changes, key])
  const busy = useSyncExternalStore(subscribe, () => changes.busy(key), () => false)
  const notice = useSyncExternalStore(subscribe, () => changes.notice(key), () => undefined)
  return {
    busy, notice,
    submit: useCallback((input: Mutation) => changes.submit(key, input), [changes, key]),
    dismiss: () => changes.dismiss(key),
  }
}
