import { scheduleFor } from '../shared/billing.ts'
import { useEffect, useSyncExternalStore, useCallback } from 'react'
import { translations, type Language } from '../shared/language.ts'
import { useSession } from './session.ts'
import { warningAt, type Clock } from './clock.ts'
import { usePreferences } from './settings.ts'
import { useComposerLock } from './lock.ts'
import { ExceptionControl } from './ExceptionControl.tsx'
import { useChange } from './changes.ts'
import { ChangeNotice } from './ChangeNotice.tsx'
import { Diagnosis } from './Diagnosis.tsx'
import css from './composer.css'
import { placeholder, useTarget, type Host } from './harness.ts'

// All composers in this window share the clock's current time zone.
let cached: { lang: Language; zone?: string; formatter: Intl.DateTimeFormat } | undefined
function formatEnd(end: number, lang: Language, zone?: string) {
  if (!cached || cached.lang !== lang || cached.zone !== zone) {
    const formatter = new Intl.DateTimeFormat(lang, {
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone,
    })
    cached = { lang, zone, formatter }
  }
  return cached.formatter.format(end)
}

export function Warning({ clock, host, sessionId, language }: {
  clock: Clock
  host: Host
  sessionId: string
  language: () => Language
}) {
  const { enabled, block, lead } = usePreferences()
  const { selection, route, model } = useTarget(host, sessionId)
  const session = useSession(clock, sessionId, route, model)
  const reading = session?.reading ?? null
  const warning = warningAt(reading, route, enabled, lead)
  const target = warning?.action === 'unknown' ? 'schedule' : 'official'
  const data = warning?.action === 'deny' ? reading?.data : undefined
  const extra = data?.exceptions
  const quota = data?.quota
  const stopped = quota?.remaining === 0
  const { single, held } = session ?? {}
  const once = !stopped && single
  const grant = stopped ? undefined : held
  const denied = warning?.action === 'deny' && !grant
  const lang = useSyncExternalStore(useCallback(cb => host.locale.subscribe(cb), [host]), language)
  const t = translations[lang]
  const end = grant?.until ?? warning?.end ?? null
  const time = end === null ? '' : formatEnd(end, lang, reading?.zone)
  const template = warning?.upcoming
    ? target === 'official' ? t.advance : t.advanceSchedule
    : target === 'official' ? t.official : t.schedule
  const balance = quota?.unavailable ? t.quotaError : quota && (grant || stopped) && quota.remaining !== null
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

  const schedule = reading && route ? scheduleFor(reading.data, route) : undefined
  const change = useChange(clock.changes, "session:" + sessionId)
  const diagnosis = <><ChangeNotice change={change} t={t} /><Diagnosis selection={selection} route={route} reading={reading} t={t} lang={lang}
    grant={grant} once={!!once} locked={locked} external={status === 'external'} unsupported={status === 'unsupported'} /></>
  if (route && route !== 'reference' && (!reading || schedule?.state === 'unknown')) return <>
    <style>{css}</style>{diagnosis}<span lang={lang} data-peak-guard="schedule" title={reading ? t.expired : t.checking}>{reading ? t.unknown : t.checking}</span>
  </>
  if (!warning) return <><style>{css}</style>{diagnosis}</>
  const remaining = t.minutes.replace('{n}', String(grant && reading ? Math.ceil((grant.until - reading.time) / 60000) : warning.minutes))
  return <>
    <style>{css}</style>{diagnosis}
    <span lang={lang} data-peak-guard={locked ? 'locked' : warning.upcoming && target === 'official' ? 'advance' : target} title={text} aria-label={text + ' · ' + remaining}>
      {stopped ? quota?.unavailable ? t.paused : t.empty : once ? t.onceBadge : grant ? t.allowedBadge : locked ? t.lockBadge : denied ? t.deniedBadge : route === 'reference' ? t.referenceBadge : warning.upcoming ? t.soon : target === 'official' ? '2×' : t.short}<span>· {balance && !stopped ? balance : remaining}</span>
    </span>
    {data && extra && (!stopped || held) && sessionId && route && route !== 'reference' && model && <ExceptionControl
      key={JSON.stringify([sessionId, route, model, data.generation, data.revision, warning.end, held?.until, !!single])}
      clock={clock} change={change} lang={lang} supportsOnce={!!extra.once} t={t} allowed={!!held} time={time}
      target={{ sessionId, provider: route, model, generation: data.generation, revision: data.revision,
        serial: extra.serial, peakEnd: warning.end }} />}
  </>
}
