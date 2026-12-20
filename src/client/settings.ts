import { useSyncExternalStore } from 'react'
import { isLanguage, type Language } from '../shared/language.ts'

export const leads = [0, 5, 10, 30] as const
type Preferences = { language?: Language; enabled: boolean; block: boolean; lead: typeof leads[number] }
const legacyKey = 'dsh-peak-guard.preferences.v1'
const key = 'dsh-peak-guard.preferences.v2'
const defaults: Preferences = { enabled: true, block: false, lead: 0 }
const listeners = new Set<() => void>()

function normalize(input: Partial<Preferences> | null): Preferences {
  return {
    language: isLanguage(input?.language) ? input.language : undefined,
    enabled: typeof input?.enabled === 'boolean' ? input.enabled : defaults.enabled,
    block: input?.enabled === true && input.block === true,
    lead: input?.lead && leads.includes(input.lead) ? input.lead : 0,
  }
}

function encode(prefs: Preferences) {
  return JSON.stringify({ display: prefs.enabled ? 'warn' : 'quiet', lockWhenDenied: prefs.block, lead: prefs.lead, language: prefs.language })
}

function read(forEdit = false) {
  let prefs = defaults
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) {
      prefs = normalize(JSON.parse(window.localStorage.getItem(legacyKey) ?? 'null'))
      // Leave the old key intact for rollback. Never publish a host setting here.
      if (!forEdit) window.localStorage.setItem(key, encode(prefs))
    } else {
      const value = JSON.parse(raw)
      prefs = normalize({ enabled: value?.display !== 'quiet', block: value?.lockWhenDenied === true, lead: value?.lead, language: value?.language })
    }
    return { ...prefs, temporary: false }
  } catch (error) {
    // An explicit edit can replace malformed JSON, but never an unreadable value.
    return { ...prefs, temporary: !(forEdit && error instanceof SyntaxError) }
  }
}

let current = read()
let pending: Partial<Preferences> = {}
function reload() {
  const prefs = read()
  pending = {}
  publish(prefs, prefs.temporary)
}
function publish(prefs: Preferences, temporary: boolean) {
  if (prefs.language === current.language && prefs.enabled === current.enabled && prefs.block === current.block && prefs.lead === current.lead && temporary === current.temporary) return
  current = { ...prefs, temporary }
  for (const notify of listeners) notify()
}
function sync(event: StorageEvent) {
  if (event.key === key || event.key === null) reload()
}
export function subscribePreferences(notify: () => void) {
  listeners.add(notify)
  if (listeners.size === 1) {
    window.addEventListener('storage', sync)
    if (!current.temporary) reload()
  }
  return () => {
    listeners.delete(notify)
    if (!listeners.size) window.removeEventListener('storage', sync)
  }
}

export function setPreference(change: Partial<Preferences>) {
  // A different window's write is visible before its storage event arrives.
  // Merge only the edited fields, keeping unsaved window-local choices intact.
  const latest = read(true)
  pending = { ...pending, ...change }
  const prefs = normalize({ ...(latest.temporary ? current : latest), ...pending })
  if (latest.temporary) return publish(prefs, true)
  try { window.localStorage.setItem(key, encode(prefs)) }
  catch { publish(prefs, true); return }
  pending = {}
  publish(prefs, false)
}

export const preferences = () => current
export const usePreferences = () => useSyncExternalStore(subscribePreferences, preferences, preferences)
