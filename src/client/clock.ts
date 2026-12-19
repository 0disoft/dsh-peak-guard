import { useSyncExternalStore } from 'react'
import { evaluatePeak } from '../shared/pricing.ts'
import { preferences, subscribePreferences } from './settings.ts'

const minute = 60_000
const day = 24 * 60 * minute
const beijing = 8 * 60 * minute
const panels = new Set<() => void>()
const composers = new Set<() => void>()
let timer: number | undefined
let unsubscribe: (() => void) | undefined
let deadline = 0
let now = Date.now()
let zone = Intl.DateTimeFormat().resolvedOptions().timeZone
let sampledMinute = Math.floor(now / minute)
let price = evaluatePeak(now)
function isNextPeak() {
  return price.state === 'offPeak' && price.nextChange !== null && evaluatePeak(price.nextChange).state === 'peak'
}
let leadsToPeak = isNextPeak()

// Price boundaries and calendar days are minute-aligned. Share the calculation across renders.
function sample(time: number) {
  const key = Math.floor(time / minute)
  if (sampledMinute !== key) {
    sampledMinute = key
    price = evaluatePeak(time)
    leadsToPeak = isNextPeak()
  }
  return price
}

// A hidden window needs no wakeups. Its next visibility event samples wall time.
function schedule() {
  const price = sample(now)
  const { enabled, lead } = preferences()
  let next = price.nextChange ?? Infinity
  if (enabled && composers.size && price.nextChange !== null) {
    const warning = price.nextChange - (leadsToPeak ? lead * minute : 0)
    if (price.state === 'peak' || now >= warning) next = Math.floor(now / minute + 1) * minute
    else next = warning
  }
  // The panel distinguishes weekends and holidays even across long breaks.
  if (panels.size) next = Math.min(next, (Math.floor((now + beijing) / day) + 1) * day - beijing)
  if (document.hidden || !(panels.size + composers.size)) next = Infinity
  if (deadline === next && timer !== undefined) return
  window.clearTimeout(timer)
  deadline = next
  timer = Number.isFinite(next) ? window.setTimeout(() => {
    timer = undefined
    refreshClock()
  }, Math.max(1, next - Date.now())) : undefined
}

function refreshClock() {
  // The same wall-clock deadline can have a new remaining delay after sleep.
  deadline = 0
  now = Date.now()
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  schedule()
  for (const notify of [...panels, ...composers]) notify()
}

function subscribe(group: Set<() => void>, notify: () => void) {
  if (!panels.size && !composers.size) {
    unsubscribe = subscribePreferences(refreshClock)
    window.addEventListener('focus', refreshClock)
    window.addEventListener('pageshow', refreshClock)
    document.addEventListener('visibilitychange', refreshClock)
  }
  group.add(notify)
  now = Date.now()
  schedule()
  return () => {
    group.delete(notify)
    schedule()
    if (!panels.size && !composers.size) {
      unsubscribe?.()
      unsubscribe = undefined
      window.removeEventListener('focus', refreshClock)
      window.removeEventListener('pageshow', refreshClock)
      document.removeEventListener('visibilitychange', refreshClock)
    }
  }
}
const panel = (notify: () => void) => subscribe(panels, notify)
const composer = (notify: () => void) => subscribe(composers, notify)
const inactive = () => () => {}
const getNow = () => panels.size || composers.size ? now : Date.now()

// Keep snapshots referentially stable unless the displayed values change.
const beijingYear = (time: number) => new Date(time + beijing).getUTCFullYear()
let previous = { ...price, year: beijingYear(now) }
let previousZone = zone
function panelSnapshot() {
  const time = getNow()
  const price = sample(time)
  const year = beijingYear(time)
  if (previous.year !== year || previousZone !== zone || price.nextChange !== previous.nextChange || price.reason !== previous.reason) {
    previous = { ...price, year }
    previousZone = zone
  }
  return previous
}
export const useSchedule = () => useSyncExternalStore(panel, panelSnapshot, panelSnapshot)

type WarningTime = { upcoming: boolean; end: number; minutes: number; zone: string }
let last: WarningTime | null = null
function warningSnapshot() {
  const time = getNow()
  const { state, nextChange } = sample(time)
  if (nextChange === null) return null
  const upcoming = state !== 'peak'
  const minutes = Math.ceil((nextChange - time) / minute)
  if (upcoming && (minutes > preferences().lead || !leadsToPeak)) return null
  if (last?.end !== nextChange || last.minutes !== minutes || last.zone !== zone || last.upcoming !== upcoming)
    last = { upcoming, end: nextChange, minutes, zone }
  return last
}
const empty = () => null
export function useWarningTime(active: boolean) {
  return useSyncExternalStore(active ? composer : inactive, active ? warningSnapshot : empty, empty)
}
