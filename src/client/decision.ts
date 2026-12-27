import type { ProtectionForm } from './harness.ts'
import { supported, scheduledAction, builtins, meteredIds, scheduleFor } from '../shared/billing.ts'
import { decisionDeadline, type Exceptions, type Snapshot } from '../shared/target.ts'
import { merge, type Delta } from '../shared/updates.ts'
import { weekdayPeak, evaluatePeak } from '../shared/pricing.ts'

// An explicit malformed record is discarded by validateOptionalFields.
// Only an actual serial can establish that a record went backwards.
function regressed(record: { serial: number } | undefined, previous = 0) {
  if (record === undefined) return previous > 0
  return Number.isSafeInteger(record?.serial) && record.serial >= 0 && record.serial < previous
}

export function decodeDecision(reply: Snapshot | Delta, base: Snapshot | undefined, requestedDelta: boolean,
  serials: { quota?: number; exceptions?: number }) {
  let data: Snapshot
  if ('delta' in reply) {
    if (!base || !requestedDelta) throw Error('Missing base')
    data = merge(base, reply)
  } else data = reply
  if (data.sequence !== undefined && (!Number.isSafeInteger(data.sequence) || data.sequence < 1 ||
    (base?.generation === data.generation && (data.sequence < (base.sequence ?? 0) ||
      regressed(data.quota, serials.quota) ||
      regressed(data.exceptions, serials.exceptions))))) throw Error('Out of order')
  return { data, partial: 'delta' in reply }
}

export function validateDecision(
  data: Snapshot, previous: Snapshot | undefined, time: number,
  form: ReturnType<ProtectionForm['getSnapshot']> | undefined, partial: boolean,
) {
  const schedule = evaluatePeak(time)
  if (data.protocol !== 1 || typeof data.generation !== 'string' || !data.generation || data.scope !== 'profile'
    || !Number.isSafeInteger(data.revision) || !Number.isSafeInteger(data.issuedAt)
    || !Number.isSafeInteger(data.validUntil) || data.validUntil <= time
    || !['observe', 'enforce'].includes(data.mode)
    || !form || form.status !== 'ready' || form.revision !== data.revision
    || form.value?.policy?.schema !== 1 || form.value.policy.mode !== data.mode
    || (previous?.generation === data.generation && previous.revision > data.revision)
    || !builtins.every(p => ['allow', 'deny', 'unknown', 'bypass'].includes(data.actions[p]))
    || data.state !== schedule.state || data.nextChange !== schedule.nextChange || data.reason !== schedule.reason
    || builtins.some(p => data.actions[p] === 'deny' && (data.mode !== 'enforce' || data.state !== 'peak'))) {
    throw Error('stale decision')
  }
  if (data.commandcode !== undefined || data.actions.commandcode !== undefined) {
    const cc = weekdayPeak(time)
    if (data.commandcode?.state !== cc.state || data.commandcode.nextChange !== cc.nextChange ||
      data.commandcode.reason !== cc.reason || data.actions.commandcode === undefined) throw Error('Invalid Command Code decision')
  }
  if (data.validUntil > decisionDeadline(data.issuedAt, data)) throw Error('stale decision')
  for (const id of meteredIds) {
    const action = data.actions[id]
    if (action === undefined || builtins.some(p => p === id)) continue
    const state = scheduleFor(data, id)?.state
    if (!state || action !== scheduledAction(data.mode, state)) throw Error('Invalid provider decision')
  }
  validateOptionalFields(data, previous, partial)
}

// Bad optional fields on a full read leave the base decision usable.
// A broken delta must instead trigger recovery from a fresh full read.
function validateOptionalFields(data: Snapshot, previous: Snapshot | undefined, partial: boolean) {
  const quota = data.quota
  // A paused ledger cannot authorize a call, even if a stale balance is present.
  if (quota?.unavailable === true && quota.remaining !== 0) {
    if (partial) throw Error('Inconsistent paused balance')
    quota.remaining = 0
  }
  if (quota !== undefined && (quota === null ||
    (quota.unavailable !== undefined && typeof quota.unavailable !== 'boolean') ||
    ![quota.serial, quota.limit, quota.next].every(n => Number.isSafeInteger(n) && n >= 0) ||
    (quota.remaining === null ? quota.limit !== 0 || quota.unavailable :
      !Number.isSafeInteger(quota.remaining) || quota.remaining < 0 || quota.remaining > quota.limit))) {
    if (partial) throw Error('Invalid balance')
    delete data.exceptions
    delete data.quota
  }
  const extra = data.exceptions
  if (extra !== undefined && (extra === null || extra.version !== 1 || !Number.isSafeInteger(extra.serial) || extra.serial < 0 ||
    (previous?.generation === data.generation && (previous.exceptions?.serial ?? 0) > extra.serial) ||
    !Array.isArray(extra.grants) || (extra.once !== undefined && !Array.isArray(extra.once)) ||
    !validGrants(extra, data))) {
    if (partial) throw Error('Invalid exception')
    delete data.exceptions
  }
}

function validGrants(extra: Exceptions, data: Snapshot) {
  const sessions = new Set<string>()
  for (const list of [extra.grants, extra.once ?? []]) {
    for (const grant of list) {
      if (!grant || typeof grant.sessionId !== 'string' || !grant.sessionId.trim() ||
        sessions.has(grant.sessionId) || typeof grant.provider !== 'string' ||
        !supported(grant.provider, grant.model) || !Number.isSafeInteger(grant.until) ||
        grant.until < data.validUntil || grant.until > (scheduleFor(data, grant.provider)?.nextChange ?? 0)) return false
      sessions.add(grant.sessionId)
    }
  }
  return true
}
