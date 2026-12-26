import { evaluateFor, metered, type DisplayRoute } from './billing.ts'

const minute = 60_000
const day = 1440 * minute
export const maxMinutes = 1440
export const horizonDays = 14

// Task intervals exclude their end. Completion billing checks that instant separately.
export function planWork(route: DisplayRoute, start: number, minutes: number) {
  if ((route !== 'reference' && !Object.hasOwn(metered, route)) ||
    !Number.isSafeInteger(start) || Math.abs(start) > 8.64e15 - (horizonDays + 2) * day ||
    !Number.isInteger(minutes) || minutes < 1 || minutes > maxMinutes) throw RangeError('Invalid work preview')
  const timing = route === 'reference' ? 'reference' : metered[route].timing
  const duration = minutes * minute
  const end = start + duration
  const horizon = start + horizonDays * day
  const initial = evaluateFor(route, start)
  let segment = initial
  let cursor = start
  let firstPeak: number | null = null
  let candidate: number | null = null
  let overlap = 0
  // At most four price changes per day plus a calendar boundary.
  for (let step = 0; step < horizonDays * 4 + 2 && cursor < horizon; step++) {
    const next = segment.nextChange
    if (segment.state === 'unknown' || next === null || next <= cursor) break
    if (segment.state === 'peak' && cursor < end) {
      firstPeak ??= cursor
      overlap += Math.min(end, next) - cursor
    }
    if (segment.state === 'offPeak' && candidate === null && cursor + duration <= horizon &&
      (timing === 'completion' ? cursor + duration < next : cursor + duration <= next)) {
      candidate = cursor
    }
    cursor = next
    if (cursor >= end && candidate !== null) break
    segment = evaluateFor(route, cursor)
  }
  return {
    timing, start, end, atStart: initial.state, atEnd: evaluateFor(route, end).state,
    firstPeak, overlapMinutes: cursor >= end ? overlap / minute : null, candidate,
  } as const
}
