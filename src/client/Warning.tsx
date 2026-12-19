import { useEffect, useSyncExternalStore, useCallback } from 'react'
import { useReading, warningAt, type Clock } from './clock.ts'
import { usePreferences } from './settings.ts'
import { useComposerLock } from './lock.ts'
import { ExceptionControl } from './ExceptionControl.tsx'
import css from './composer.css'
import { placeholder, useTarget, type Host } from './harness.ts'

export function Warning({ clock, host, sessionId, language, messages }: {
  clock: Clock
  host: Host
  sessionId: string
  language: () => 'en' | 'ko' | 'zh'
  messages: Record<'en' | 'ko' | 'zh', typeof import('../../locale/en.json')>
}) {
  const { enabled, block, lead } = usePreferences()
  const { route, model } = useTarget(host, sessionId)
  const reading = useReading(clock, !!route)
  const warning = warningAt(reading, route, enabled, lead)
  const target = warning?.action === 'unknown' ? 'schedule' : 'official'
  const data = warning?.action === 'deny' ? reading?.data : undefined
  const extra = data?.exceptions
  const quota = data?.quota
  const stopped = quota?.remaining === 0
  const single = extra?.once?.find(g => g.sessionId === sessionId && g.provider === route && g.model === model)
  const held = single ?? extra?.grants.find(g => g.sessionId === sessionId && g.provider === route && g.model === model)
  const once = !stopped && single
  const grant = stopped ? undefined : held
  const denied = warning?.action === 'deny' && !grant
  const lang = useSyncExternalStore(useCallback(cb => host.locale.subscribe(cb), [host]), language)
  const t = messages[lang]
  const end = grant?.until ?? warning?.end ?? null
  const time = end === null ? '' : new Intl.DateTimeFormat(lang, {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(end)
  const template = warning?.upcoming
    ? target === 'official' ? t.advance : t.advanceSchedule
    : target === 'official' ? t.official : t.schedule
  const balance = quota?.unavailable ? t.quotaError : quota && quota.remaining !== null
    ? t.balance.replace('{n}', String(quota.remaining)).replace('{max}', String(quota.limit)) : ''
  const reason = denied && block
    ? [t.locked.replace('{time}', time), balance].filter(Boolean).join(' · ') : ''
  const status = useComposerLock(host.conversation?.blocks, sessionId, reason)
  const locked = status === 'locked'
  const prompt = once ? t.onceAllowed : grant ? t.allowed : denied ? t.denied : template
  const text = locked ? reason : warning
    ? [prompt.replace('{time}', time), balance].filter(Boolean).join(' · ') + (status === 'unsupported' ? ' ' + t.unsupported : '')
    : ''

  // Register only while active. The chain selector must be pure and decline
  // every other session so the native fallback and other plugins still work.
  useEffect(() => {
    if (!text || locked || status === 'external') return
    return placeholder(host, sessionId, text)
  }, [host, sessionId, text, locked, status])

  if (route && (!reading || reading.data.state === 'unknown')) return <>
    <style>{css}</style><span data-peak-guard="schedule" title={reading ? t.expired : t.checking}>{reading ? t.unknown : t.checking}</span>
  </>
  if (!warning) return null
  const remaining = t.minutes.replace('{n}', String(grant && reading ? Math.ceil((grant.until - reading.time) / 60000) : warning.minutes))
  return <>
    <style>{css}</style>
    <span data-peak-guard={locked ? 'locked' : warning.upcoming && target === 'official' ? 'advance' : target} title={text} aria-label={text + ' · ' + remaining}>
      {stopped ? quota?.unavailable ? t.paused : t.empty : once ? t.onceBadge : grant ? t.allowedBadge : locked ? t.lockBadge : denied ? t.deniedBadge : warning.upcoming ? t.soon : target === 'official' ? '2×' : t.short}<span>· {balance && !stopped ? balance : remaining}</span>
    </span>
    {data && extra && (!stopped || held) && sessionId && route && model && <ExceptionControl
      key={JSON.stringify([sessionId, route, model, data.generation, data.revision, extra.serial])}
      clock={clock} supportsOnce={!!extra.once} t={t} allowed={!!held} time={time}
      target={{ sessionId, provider: route, model, generation: data.generation, revision: data.revision,
        serial: extra.serial, peakEnd: warning.end }} />}
  </>
}
