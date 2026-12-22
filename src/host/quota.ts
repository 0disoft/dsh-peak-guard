import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { commandCodePeak } from '../shared/pricing.ts'
import type { Quota } from '../shared/target.ts'

export interface Profile { dir: string; name: string }

// Protected providers share these slots. Only Command Code uses them on Chinese holidays.
// The scheduled Beijing peak end uniquely identifies its date and AM/PM slot.
// Keep a high-water mark instead of creating a new bucket on settings revisions.
type RecordV1 = {
  policy: string
  end: number
  limit: number
  used: number
  next: number
  serial: number
}
const natural = (n: number) => Number.isSafeInteger(n) && n >= 0
const encode = (record: RecordV1) => JSON.stringify({
  record, checksum: createHash('sha256').update(JSON.stringify(record)).digest('hex'),
})

export function createQuota(profile: Profile) {
  const dir = join(profile.dir, 'peak-guard')
  const path = join(dir, 'quota.json')
  const policy = 'peak-guard/v1/' + profile.name
  let state: RecordV1 = { policy, end: 0, limit: 0, used: 0, next: 0, serial: 0 }
  let saved: string | undefined
  let failed = false

  function disk() {
    // A directory without its ledger is not a fresh installation.
    if (!statSync(dir, { throwIfNoEntry: false })) return
    if (statSync(path).size > 4096) throw Error('Invalid quota size')
    return readFileSync(path, 'utf8')
  }
  try {
    saved = disk()
    if (saved !== undefined) {
      const row: RecordV1 = JSON.parse(saved).record
      const window = row.end ? commandCodePeak(row.end - 1) : undefined
      if (row.policy !== policy || encode(row) !== saved ||
        ![row.end, row.limit, row.used, row.next, row.serial].every(natural) ||
        row.used > row.limit || (row.end === 0 && row.limit !== 0) ||
        (window && (window.state !== 'peak' || window.nextChange !== row.end))) throw Error('Invalid quota')
      state = row
    }
  } catch { failed = true }

  function commit(update: Partial<RecordV1>) {
    const next = { ...state, ...update, serial: state.serial + 1 }
    const data = encode(next)
    // A visible quota directory must already contain its first complete ledger.
    const staging = saved === undefined ? dir + '-' + randomUUID() + '.tmp' : undefined
    const temp = staging ? join(staging, 'quota.json') : join(dir, randomUUID() + '.tmp')
    if (staging) mkdirSync(staging, { mode: 0o700 })
    try {
      writeFileSync(temp, data, { flag: 'wx', mode: 0o600, flush: true })
      if (staging) {
        if (statSync(dir, { throwIfNoEntry: false })) throw Error('Quota directory appeared during setup')
        renameSync(staging, dir)
      } else renameSync(temp, path)
    } catch (error) {
      try { unlinkSync(temp) } catch { /* No completed temporary file. */ }
      if (staging) {
        try { rmdirSync(staging) } catch { /* Never remove unrelated files. */ }
      }
      throw error
    }
    saved = data
    state = next
  }

  function inspect(now: number): Quota {
    if (!failed && saved === undefined) return { serial: 0, next: 0, limit: 0, remaining: null }
    const price = commandCodePeak(now)
    const end = price.state === 'peak' ? price.nextChange : null
    const unavailable = (): Quota => ({ serial: state.serial, next: state.next, limit: 0, remaining: 0, unavailable: true })
    if (failed || (state.end > now && state.end !== end)) return unavailable()
    try {
      if (saved !== disk()) throw Error('Ledger changed')
      if (saved && end && end > state.end && (state.next || state.limit)) {
        commit({ end, limit: state.next, used: 0 })
      }
      const limit = end === state.end ? state.limit : 0
      return { serial: state.serial, next: state.next, limit, remaining: limit ? limit - state.used : null }
    } catch { failed = true; return unavailable() }
  }
  function configure(now: number, serial: number, next: number) {
    if (!natural(next)) return 400
    const status = inspect(now)
    if (status.unavailable) return 503
    if (serial !== state.serial) return 409
    if (state.next === next) return 204
    const price = commandCodePeak(now)
    try {
      // A first opt-in during a peak records that window as unlimited.
      const end = price.state === 'peak' ? price.nextChange! : state.end
      commit(end > state.end ? { end, used: 0, limit: 0, next } : { next })
      return 204
    } catch { failed = true; return 503 }
  }
  function consume(now: number) {
    const status = inspect(now)
    if (status.remaining === 0) return false
    if (status.remaining === null) return true
    try { commit({ used: state.used + 1 }); return true }
    catch { failed = true; return false }
  }
  return { inspect, configure, consume }
}
