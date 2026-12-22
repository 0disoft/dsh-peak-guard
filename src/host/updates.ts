import { cursor, merge, type Delta } from '../shared/updates.ts'
import type { Grant, Snapshot } from '../shared/target.ts'

function signature(data: Snapshot) {
  return JSON.stringify([data.generation, data.revision, data.mode, data.state, data.reason,
    data.nextChange, data.commandcode, data.actions, !!data.quota, data.revokeAll])
}

function index(data: Snapshot) {
  const map = new Map<string, Grant>()
  for (const g of data.exceptions!.grants) map.set(g.sessionId, g)
  for (const g of data.exceptions!.once!) map.set(g.sessionId, g)
  return map
}

function difference(base: Snapshot, data: Snapshot): Delta {
  const old = index(base)
  const next = index(data)
  // Unmodified host grants retain their identity across projections.
  const additions = (list: Grant[]) => Array.from(list.entries()).filter(([, g]) => old.get(g.sessionId) !== g)
  return {
    delta: 1, base: cursor(base)!, sequence: data.sequence!, issuedAt: data.issuedAt,
    validUntil: data.validUntil, quota: data.quota, serial: data.exceptions!.serial,
    count: next.size,
    drop: [...old.keys()].filter(id => old.get(id) !== next.get(id)),
    grants: additions(data.exceptions!.grants), once: additions(data.exceptions!.once!),
  }
}

// Keep only two owner projections, never a dispatch decision or a mutable grant ledger.
export function createUpdates() {
  let latest: Snapshot | undefined
  let prior: Snapshot | undefined
  let sequence = 0
  let disabled = false
  return (data: Snapshot, token: string | string[] | undefined) => {
    if (disabled || !data.exceptions?.once) return JSON.stringify(data)
    const previous = latest
    if (!latest || signature(latest) !== signature(data)) {
      prior = undefined
      sequence++
    } else if (data.exceptions.serial !== latest.exceptions?.serial ||
      JSON.stringify(data.quota) !== JSON.stringify(latest.quota)) {
      prior = latest
      sequence++
    }
    data.sequence = sequence
    latest = data
    const full = JSON.stringify(data)
    if (!token) return full
    const base = token === cursor(previous) && signature(previous!) === signature(data)
      ? previous : token === cursor(prior) ? prior : undefined
    if (!base) return full
    try {
      const patch = difference(base, data)
      if (JSON.stringify(merge(base, patch)) === full) {
        const compact = JSON.stringify(patch)
        return compact.length < full.length ? compact : full
      }
    } catch { /* Keep the authoritative full response. */ }
    disabled = true
    delete data.sequence
    return JSON.stringify(data)
  }
}
