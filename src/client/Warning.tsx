import { useEffect, useSyncExternalStore, useCallback } from 'react'
import { identifyTarget, type Selection, type Settings } from '../shared/target.ts'
import { evaluatePeak } from '../shared/pricing.ts'
import { subscribeClock, clockSnapshot } from './clock.ts'
import css from './composer.css'
import type { Host } from '../client.tsx'

interface Store<T> {
  subscribe(listener: () => void): () => void
  getSnapshot(): T
}
export interface ComposerServices {
  modelDirectories: { directoryFor(id: string): { store: Store<Selection> } }
  configForms: { describe(): Store<Settings> & { ensure(): Promise<unknown> } }
}

function useStore<T>(store: Store<T>) {
  return useSyncExternalStore(useCallback(cb => store.subscribe(cb), [store]), () => store.getSnapshot())
}

export function Warning({ host, sessionId, language, messages }: {
  host: Host
  sessionId: string
  language: () => 'en' | 'ko' | 'zh'
  messages: Record<'en' | 'ko' | 'zh', { official: string; schedule: string; minutes: string; short: string }>
}) {
  const selection = useStore(host.modelDirectories.directoryFor(sessionId).store)
  const settings = host.configForms.describe()
  const snapshot = useStore(settings)
  const target = identifyTarget(selection, snapshot)
  useEffect(() => {
    if (target === 'schedule' && snapshot.status === 'idle' && !snapshot.error) {
      void settings.ensure().catch(() => { /* Keep the unverified schedule. */ })
    }
  }, [settings, target, snapshot.status, snapshot.error])
  const now = useSyncExternalStore(subscribeClock, clockSnapshot)
  const lang = useSyncExternalStore(useCallback(cb => host.locale.subscribe(cb), [host]), language)
  const t = messages[lang]
  const price = evaluatePeak(now)
  const end = price.state === 'peak' && target !== 'none' ? price.nextChange : null
  const time = end === null ? '' : new Intl.DateTimeFormat(lang, {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(end)
  const text = end === null ? '' : (target === 'official' ? t.official : t.schedule).replace('{time}', time)

  // Register only while active. The chain selector must be pure and decline
  // every other session so the native fallback and other plugins still work.
  useEffect(() => {
    if (!text) return
    return host.slots.register({
      name: 'conversation.input.placeholder',
      select: (owner: { sessionId: string }) => owner.sessionId === sessionId ? text : null,
    }, ({ matched }: { matched: string }) => <>{matched}</>)
  }, [host, sessionId, text])

  if (end === null) return null
  const remaining = t.minutes.replace('{n}', String(Math.ceil((end - now) / 60000)))
  return <>
    <style>{css}</style>
    <span data-peak-guard={target} title={text} aria-label={text + ' · ' + remaining}>
      {target === 'official' ? '2×' : t.short}<span>· {remaining}</span>
    </span>
  </>
}
