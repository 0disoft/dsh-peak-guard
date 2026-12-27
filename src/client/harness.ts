import { useCallback, useSyncExternalStore, type ComponentType } from 'react'
import { selected, type Selection, type Policy } from '../shared/target.ts'
import { resolveLanguage, supportedLanguage } from '../shared/language.ts'
import { preferences } from './settings.ts'
import type { ComposerBlocks } from './lock.ts'

interface Store<T> {
  subscribe(listener: () => void): () => void
  getSnapshot(): T
}
export interface ProtectionForm extends Store<{
  status: 'ready' | 'loading' | 'unavailable'
  writable: boolean
  revision?: number
  value?: { policy?: Policy }
}> {
  mutate(ops: { op: 'set'; path: ['policy']; value: Policy }[], expectedRevision: number): Promise<boolean>
}

export interface ComposerServices {
  conversation?: { blocks?: ComposerBlocks }
  modelDirectories: { directoryFor(id: string): { store: Store<Selection> } }
  configForms: {
    describe(): Store<{ error: string | null }> & { ensure(): Promise<unknown> }
    get?(id: string): ProtectionForm
  }
}

function useStore<T>(store: Store<T>) {
  return useSyncExternalStore(useCallback(cb => store.subscribe(cb), [store]), () => store.getSnapshot())
}


export interface Host extends ComposerServices {
  inject?(services: string[], apply: (scope: Host) => void): void
  slots: {
    inject(name: string, register: () => () => void): void
    register<P>(options: Record<string, unknown>, component: ComponentType<P>): () => void
  }
  locale: {
    getLocale(): { active: string; locales: readonly { id: string }[] }
    subscribe(listener: () => void): () => void
  }
}


export function language(host: Host['locale']) {
  const manual = preferences().language
  if (manual) return manual
  const { active, locales } = host.getLocale()
  const browser = resolveLanguage(navigator.language)
  const current = supportedLanguage(active)
  if (!current) return 'en'
  return current === 'en' && !locales.some(l => resolveLanguage(l.id) === browser) ? browser : current
}


export function useTarget(host: Host, sessionId: string) {
  const selection = useStore(host.modelDirectories.directoryFor(sessionId).store)
  return { selection, route: selected(selection, preferences()), model: selection.current?.model }
}

// Optional slots can disappear or change kind independently of the settings UI.
export function optionalSlot<P>(host: Host, name: string, component: ComponentType<P>) {
  try {
    host.slots.inject(name, () => {
      try { return host.slots.register({ name, id: 'peak-guard' }, component) }
      catch { return () => {} }
    })
  } catch { /* The host has no such slot. */ }
}

export function mountComposer(host: Host, render: (scope: Host, sessionId: string) => React.ReactElement) {
  function mount(scope: Host) {
    optionalSlot(scope, 'conversation.input.right', ({ sessionId }: { sessionId: string }) => render(scope, sessionId))
  }
  // Defer the composer dependencies so a missing service cannot suppress settings.
  if (host.inject) host.inject(['slots', 'locale', 'modelDirectories', 'configForms', 'conversation'], mount)
  else if (host.modelDirectories && host.configForms) mount(host)
}

export function placeholder(host: Host, sessionId: string, text: string) {
  try {
    return host.slots.register({
      name: 'conversation.input.placeholder',
      select: (owner: { sessionId: string }) => owner.sessionId === sessionId ? text : null,
    }, ({ matched }: { matched: string }) => matched)
  } catch { /* Keep the badge and native prompt if the chain is unavailable. */ }
}
