import type { Grant, Quota, Snapshot } from './target.ts'

// A cursor is meaningful only in one authenticated host generation.
export function cursor(data?: Snapshot) {
  if (data?.sequence !== undefined && data.exceptions?.once) return data.generation + ':' + data.sequence
}

export interface Delta {
  delta: 1
  base: string
  sequence: number
  issuedAt: number
  validUntil: number
  quota?: Quota
  serial: number
  count: number
  drop: string[]
  grants: [number, Grant][]
  once: [number, Grant][]
}

export function merge(base: Snapshot, patch: Delta): Snapshot {
  const old = base.exceptions
  if (patch.delta !== 1 || !old?.once || base.sequence === undefined || patch.base !== cursor(base) ||
    (patch.sequence !== base.sequence && patch.sequence !== base.sequence + 1) ||
    !Number.isSafeInteger(patch.serial) || patch.serial < old.serial ||
    !!patch.quota !== !!base.quota || (patch.quota?.serial ?? 0) < (base.quota?.serial ?? 0) ||
    !Array.isArray(patch.drop) || !Array.isArray(patch.grants) || !Array.isArray(patch.once)) {
    throw Error('Out of sequence')
  }
  const changed = patch.drop.length + patch.grants.length + patch.once.length
  if ((changed && patch.serial === old.serial) || (patch.sequence === base.sequence &&
    (patch.serial !== old.serial || JSON.stringify(base.quota) !== JSON.stringify(patch.quota)))) {
    throw Error('Inconsistent serial')
  }
  const drop = new Set(patch.drop)
  const keep = (g: Grant) => !drop.has(g.sessionId)
  function restore(source: Grant[], additions: [number, Grant][]) {
    const list = source.filter(keep)
    let previous = -1
    for (const [at, grant] of additions) {
      if (!Number.isSafeInteger(at) || at <= previous || at > list.length) throw Error('Invalid position')
      list.splice(at, 0, grant)
      previous = at
    }
    return list
  }
  const grants = restore(old.grants, patch.grants)
  const once = restore(old.once, patch.once)
  const size = grants.length + once.length
  if (patch.count !== size || new Set([...grants, ...once].map(g => g.sessionId)).size !== size ||
    old.grants.length + old.once.length + patch.grants.length + patch.once.length - size !== patch.drop.length) {
    throw Error('Incomplete grant update')
  }
  return {
    ...base, sequence: patch.sequence, issuedAt: patch.issuedAt, validUntil: patch.validUntil,
    quota: patch.quota, exceptions: { version: 1, serial: patch.serial, grants, once },
  }
}
