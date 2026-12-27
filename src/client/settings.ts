import { references, type Reference } from '../shared/billing.ts'
import { useSyncExternalStore } from 'react'
import { isLanguage, type Language } from '../shared/language.ts'

export const leads = [0, 5, 10, 30] as const
type Preferences = Partial<Record<Reference, boolean>> & { language?: Language; enabled: boolean; block: boolean; lead: typeof leads[number] }
const legacyKey = 'dsh-peak-guard.preferences.v1'
const key = 'dsh-peak-guard.preferences.v2'
const defaults: Preferences = { enabled: true, block: false, lead: 0 }
const listeners = new Set<() => void>()

function reminders(input?: Partial<Preferences> | null) {
  const active: Partial<Record<Reference, boolean>> = {}
  for (const { id } of references) if (input?.[id] === true) active[id] = true
  return active
}

function normalize(input: Partial<Preferences> | null): Preferences {
  return {
    ...reminders(input),
    language: isLanguage(input?.language) ? input.language : undefined,
    enabled: typeof input?.enabled === 'boolean' ? input.enabled : defaults.enabled,
    block: input?.enabled === true && input.block === true,
    lead: input?.lead && leads.includes(input.lead) ? input.lead : 0,
  }
}

function encode(prefs: Preferences) {
  return JSON.stringify({ display: prefs.enabled ? 'warn' : 'quiet', lockWhenDenied: prefs.block, lead: prefs.lead, language: prefs.language, ...reminders(prefs) })
}

function read(editFallback?: Preferences) {
  let prefs = defaults
  let stored = false
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) {
      prefs = normalize(JSON.parse(window.localStorage.getItem(legacyKey) ?? 'null'))
      // Leave the old key intact for rollback. Never publish a host setting here.
      if (!editFallback) window.localStorage.setItem(key, encode(prefs))
    } else {
      const value = JSON.parse(raw)
      stored = value?.display === 'warn' || value?.display === 'quiet'
      prefs = normalize({ ...reminders(value), enabled: value?.display !== 'quiet', block: value?.lockWhenDenied === true, lead: value?.lead, language: value?.language })
    }
    return { prefs, stored, temporary: false }
  } catch (error) {
    // An explicit edit can replace malformed JSON, but never an unreadable value.
    if (editFallback && error instanceof SyntaxError) {
      return { prefs: editFallback, stored, temporary: false }
    }
    return { prefs, stored, temporary: true }
  }
}

const initial = read()
let current = { ...initial.prefs, temporary: initial.temporary }
let pending: Partial<Preferences> = {}
function reload(fromStorageEvent: boolean) {
  const { prefs, stored, temporary } = read()
  if (temporary) return publish(current, true)
  // A storage event is not confirmation that this window's edits were saved.
  // Clear local overrides on reset, or when the stored values catch up.
  if (fromStorageEvent && !stored) pending = {}
  if (pending.enabled === prefs.enabled && pending.block === prefs.block) {
    delete pending.enabled
    delete pending.block
  }
  for (const { id } of references) if (pending[id] !== undefined && pending[id] === !!prefs[id]) delete pending[id]
  if (pending.language === prefs.language) delete pending.language
  if (pending.lead === prefs.lead) delete pending.lead
  publish(normalize({ ...prefs, ...pending }), Object.keys(pending).length > 0)
}
function publish(prefs: Preferences, temporary: boolean) {
  if (references.every(({ id }) => prefs[id] === current[id]) && prefs.language === current.language && prefs.enabled === current.enabled && prefs.block === current.block && prefs.lead === current.lead && temporary === current.temporary) return
  current = { ...prefs, temporary }
  for (const notify of listeners) notify()
}
function sync(event: StorageEvent) {
  if (event.key === key || event.key === null) reload(true)
}
export function subscribePreferences(notify: () => void) {
  listeners.add(notify)
  if (listeners.size === 1) {
    window.addEventListener('storage', sync)
    reload(false)
  }
  return () => {
    listeners.delete(notify)
    if (!listeners.size) window.removeEventListener('storage', sync)
  }
}

export function setPreference(change: Partial<Preferences>) {
  // A different window's write is visible before its storage event arrives.
  // Merge only the edited fields, keeping unsaved window-local choices intact.
  const latest = read(current)
  pending = { ...pending, ...change }
  const prefs = normalize({ ...(latest.temporary ? current : latest.prefs), ...pending })
  if (latest.temporary) return publish(prefs, true)
  try { window.localStorage.setItem(key, encode(prefs)) }
  catch { publish(prefs, true); return }
  pending = {}
  publish(prefs, false)
}

export const preferences = () => current
export const usePreferences = () => useSyncExternalStore(subscribePreferences, preferences, preferences)
