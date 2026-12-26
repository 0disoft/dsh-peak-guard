import y2026 from '../../data/holidays/2026.json'
import y2027 from '../../data/holidays/2027.json'

// Beijing is UTC+8 throughout the supported calendars. Never use the device's weekday.
const hour = 3_600_000
const offset = 8 * hour
const day = 24 * hour
const windows = [[9, 12], [14, 18]] as const
const holidays = new Set<number>()
const years = new Set<number>()
for (const { year, ranges } of [y2026, y2027]) {
  years.add(year)
  for (const range of ranges) {
    const [start, end] = range.split('/').map(md => Date.parse(`${year}-${md}T00:00:00Z`))
    for (let date = start; date <= end; date += day) holidays.add(date)
  }
}

export const calendarYears = Object.freeze([...years])

export type Schedule = {
  state: 'peak' | 'offPeak' | 'unknown'
  reason: 'window' | 'holiday' | 'weekend' | 'outside' | 'calendar'
  nextChange: number | null
}

/** UTC milliseconds in and out. nextChange can also be the edge of calendar coverage. */
export function evaluatePeak(now: number): Schedule {
  return schedule(now, true)
}

export function weekdayPeak(now: number): Schedule {
  return schedule(now, false)
}

// Preserve the public pricing export used by v1.7 and v1.8.
export const commandCodePeak = weekdayPeak

function windowAtOrAfter(date: number, now: number) {
  for (const [from, to] of windows) {
    const start = date - offset + from * hour
    const end = date - offset + to * hour
    if (now < end) return { start, end }
  }
}

// Ledger slots cover weekdays, even on holidays when only some routes can spend.
export function quotaWindow(now: number) {
  const local = new Date(now + offset)
  if (!Number.isFinite(local.getTime()) || [0, 6].includes(local.getUTCDay())) return null
  const slot = windowAtOrAfter(local.setUTCHours(0, 0, 0, 0), now)
  return slot && now >= slot.start ? slot : null
}

function schedule(now: number, useCalendar: boolean): Schedule {
  const local = new Date(now + offset)
  if (!Number.isFinite(local.getTime())) throw new RangeError('Invalid timestamp')
  const midnight = local.setUTCHours(0, 0, 0, 0)
  let reason: Schedule['reason'] = 'outside'
  for (let date = midnight; ; date += day) {
    const wall = new Date(date)
    if (!Number.isFinite(wall.getTime()) || (useCalendar && !years.has(wall.getUTCFullYear()))) {
      return date === midnight
        ? { state: 'unknown', reason: 'calendar', nextChange: null }
        : { state: 'offPeak', reason, nextChange: date - offset }
    }
    const holiday = useCalendar && holidays.has(date)
    if (holiday || [0, 6].includes(wall.getUTCDay())) {
      if (date === midnight) reason = holiday ? 'holiday' : 'weekend'
      continue
    }
    const slot = windowAtOrAfter(date, now)
    if (!slot) continue
    if (now < slot.start) return { state: 'offPeak', reason, nextChange: slot.start }
    return { state: 'peak', reason: 'window', nextChange: slot.end }
  }
}

export function formatLocal(time: number, locale: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23', timeZone, timeZoneName: 'short',
  }).format(time)
}
