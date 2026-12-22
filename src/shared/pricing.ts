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

// Command Code publishes weekday windows without a Chinese holiday exclusion.
export function commandCodePeak(now: number): Schedule {
  return schedule(now, false)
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
    for (const [from, to] of windows) {
      const start = date - offset + from * hour
      const end = date - offset + to * hour
      if (now < start) return { state: 'offPeak', reason, nextChange: start }
      if (now < end) return { state: 'peak', reason: 'window', nextChange: end }
    }
  }
}

export function formatLocal(time: number, locale: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23', timeZone, timeZoneName: 'short',
  }).format(time)
}
