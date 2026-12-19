import { useSyncExternalStore } from 'react'

export const leads = [0, 5, 10, 30] as const
type Preferences = { enabled: boolean; block: boolean; lead: typeof leads[number] }
const key = 'dsh-peak-guard.preferences.v1'
const defaults: Preferences = { enabled: true, block: false, lead: 0 }
const listeners = new Set<() => void>()

function normalize(input: Partial<Preferences> | null): Preferences {
  return {
    enabled: typeof input?.enabled === 'boolean' ? input.enabled : defaults.enabled,
    block: input?.enabled === true && input.block === true,
    lead: input?.lead && leads.includes(input.lead) ? input.lead : 0,
  }
}

function read() {
  try { return normalize(JSON.parse(window.localStorage.getItem(key) ?? 'null')) }
  catch { return defaults }
}

let current = { ...read(), temporary: false }
function publish(prefs: Preferences, temporary: boolean) {
  if (prefs.enabled === current.enabled && prefs.block === current.block && prefs.lead === current.lead && temporary === current.temporary) return
  current = { ...prefs, temporary }
  for (const notify of listeners) notify()
}
function sync(event: StorageEvent) {
  if (event.key === key || event.key === null) publish(read(), false)
}
export function subscribePreferences(notify: () => void) {
  listeners.add(notify)
  if (listeners.size === 1) {
    window.addEventListener('storage', sync)
    if (!current.temporary) publish(read(), false)
  }
  return () => {
    listeners.delete(notify)
    if (!listeners.size) window.removeEventListener('storage', sync)
  }
}

export function setPreference(change: Partial<Preferences>) {
  const prefs = normalize({ ...current, ...change })
  try { window.localStorage.setItem(key, JSON.stringify(prefs)) }
  catch { publish(prefs, true); return }
  publish(prefs, false)
}

export const preferences = () => current
export const usePreferences = () => useSyncExternalStore(subscribePreferences, preferences, preferences)
