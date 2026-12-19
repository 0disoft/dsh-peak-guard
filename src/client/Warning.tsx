import { useEffect, useSyncExternalStore, useCallback } from 'react'
import { useWarningTime } from './clock.ts'
import { usePreferences } from './settings.ts'
import { useComposerLock } from './lock.ts'
import css from './composer.css'
import { placeholder, useTarget, type Host } from './harness.ts'

export function Warning({ host, sessionId, language, messages }: {
  host: Host
  sessionId: string
  language: () => 'en' | 'ko' | 'zh'
  messages: Record<'en' | 'ko' | 'zh', typeof import('../../locale/en.json')>
}) {
  const { enabled, block } = usePreferences()
  const target = useTarget(host, sessionId, enabled)
  const warning = useWarningTime(target !== 'none')
  const lang = useSyncExternalStore(useCallback(cb => host.locale.subscribe(cb), [host]), language)
  const t = messages[lang]
  const end = warning?.end ?? null
  const time = end === null ? '' : new Intl.DateTimeFormat(lang, {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(end)
  const template = warning?.upcoming
    ? target === 'official' ? t.advance : t.advanceSchedule
    : target === 'official' ? t.official : t.schedule
  const reason = warning && !warning.upcoming && target === 'official' && block
    ? t.locked.replace('{time}', time) : ''
  const status = useComposerLock(host.conversation?.blocks, sessionId, reason)
  const locked = status === 'locked'
  const text = locked ? reason : warning ? template.replace('{time}', time)
    + (status === 'unsupported' ? ' ' + t.unsupported : '') : ''

  // Register only while active. The chain selector must be pure and decline
  // every other session so the native fallback and other plugins still work.
  useEffect(() => {
    if (!text || locked || status === 'external') return
    return placeholder(host, sessionId, text)
  }, [host, sessionId, text, locked, status])

  if (!warning) return null
  const remaining = t.minutes.replace('{n}', String(warning.minutes))
  return <>
    <style>{css}</style>
    <span data-peak-guard={locked ? 'locked' : warning.upcoming && target === 'official' ? 'advance' : target} title={text} aria-label={text + ' · ' + remaining}>
      {locked ? t.lockBadge : warning.upcoming ? t.soon : target === 'official' ? '2×' : t.short}<span>· {remaining}</span>
    </span>
  </>
}
