import { cursor, merge, type Delta } from '../shared/updates.ts'
import type { Grant, Snapshot } from '../shared/target.ts'

function signature(data: Snapshot) {
  return JSON.stringify([data.generation, data.revision, data.mode, data.state, data.reason,
    data.nextChange, data.commandcode, data.actions, !!data.quota, data.revokeAll])
}

type Projection = { data: Snapshot; signature: string; index?: Map<string, Grant> }

// Only build an index when an owner actually requests a delta. The host
// projects fresh arrays of immutable grants, never the live session map.
function index(frame: Projection) {
  if (frame.index) return frame.index
  const map = new Map<string, Grant>()
  const extra = frame.data.exceptions!
  for (const g of extra.grants) map.set(g.sessionId, g)
  for (const g of extra.once!) map.set(g.sessionId, g)
  return frame.index = map
}

function difference(base: Projection, current: Projection): Delta {
  const data = current.data
  const extra = data.exceptions!
  const patch: Delta = {
    delta: 1, base: cursor(base.data)!, sequence: data.sequence!, issuedAt: data.issuedAt,
    validUntil: data.validUntil, quota: data.quota, serial: extra.serial,
    count: extra.grants.length + extra.once!.length, drop: [], grants: [], once: [],
  }
  // An unchanged serial proposes an empty patch. The shadow merge must
  // still verify every grant before it can be sent.
  if (base.data.exceptions?.serial === extra.serial) return patch
  const old = index(base)
  const next = index(current)
  for (const [id, grant] of old) if (grant !== next.get(id)) patch.drop.push(id)
  function additions(list: Grant[], added: [number, Grant][]) {
    for (let i = 0; i < list.length; i++) {
      const grant = list[i]
      if (old.get(grant.sessionId) !== grant) added.push([i, grant])
    }
  }
  additions(extra.grants, patch.grants)
  additions(extra.once!, patch.once)
  return patch
}

// The shadow merge runs on the original, immutable host grants. Check every
// position by identity and compare the rest of the wire object as JSON.
function equivalent(merged: Snapshot, data: Snapshot) {
  function same(a: Grant[], b: Grant[]) {
    return a.length === b.length && a.every((g, i) => g === b[i])
  }
  function metadata(s: Snapshot) {
    return JSON.stringify({ ...s, exceptions: { ...s.exceptions, grants: [], once: [] } })
  }
  const a = merged.exceptions!, b = data.exceptions!
  return same(a.grants, b.grants) && same(a.once!, b.once!) && metadata(merged) === metadata(data)
}

// Keep only two owner projections, never a dispatch decision or a mutable grant ledger.
export function createUpdates() {
  let latest: Projection | undefined
  let prior: Projection | undefined
  let sequence = 0
  let disabled = false
  return (data: Snapshot, token: string | string[] | undefined) => {
    if (disabled || !data.exceptions?.once) return JSON.stringify(data)
    const previous = latest
    const key = signature(data)
    const compatible = previous?.signature === key
    if (!compatible) {
      prior = undefined
      sequence++
    } else if (data.exceptions.serial !== previous.data.exceptions?.serial ||
      JSON.stringify(data.quota) !== JSON.stringify(previous.data.quota)) {
      prior = latest
      sequence++
    }
    data.sequence = sequence
    latest = { data, signature: key }
    const full = JSON.stringify(data)
    if (!token) return full
    const base = compatible && token === cursor(previous.data)
      ? previous : token === cursor(prior?.data) ? prior : undefined
    if (!base) return full
    try {
      const patch = difference(base, latest)
      const merged = merge(base.data, patch)
      if (patch.count > 20 ? equivalent(merged, data) : JSON.stringify(merged) === full) {
        const compact = JSON.stringify(patch)
        return compact.length < full.length ? compact : full
      }
    } catch { /* Keep the authoritative full response. */ }
    disabled = true
    delete data.sequence
    return JSON.stringify(data)
  }
}
