import { useCallback, useSyncExternalStore } from 'react'
import { createClock, useReading, type Clock } from './client/clock.ts'
import { leads, setPreference, usePreferences } from './client/settings.ts'
import { calendarYears, evaluatePeak, formatLocal } from './shared/pricing.ts'
import { languages, translations, type Language } from './shared/language.ts'
import iconUrl from '../icon.svg'

import { Warning } from './client/Warning.tsx'
import { QuotaControl } from './client/QuotaControl.tsx'
import { ApprovalList } from './client/ApprovalList.tsx'
import { Protection } from './client/Protection.tsx'
import { language, mountComposer, optionalSlot, type Host } from './client/harness.ts'

export const inject = ['slots', 'locale', 'configForms']

function Panel({ context, clock }: { context: Host; clock: Clock }) {
  const host = context.locale
  const lang = useSyncExternalStore(useCallback(cb => host.subscribe(cb), [host]), () => language(host), () => language(host))
  const prefs = usePreferences()
  const t = translations[lang]
  const reading = useReading(clock)
  const { state, reason, nextChange } = reading?.data ?? evaluatePeak(Date.now())
  const year = new Date((reading?.time ?? Date.now()) + 8 * 3600000).getUTCFullYear()
  const label = state === 'peak' ? t.end
    : nextChange !== null && evaluatePeak(nextChange).state === 'unknown' ? t.expiry : t.start
  return <section lang={lang} style={{ padding: '12px 0', lineHeight: 1.6 }}>
    <h3>{t.meta.title}</h3>
    <div role="group" aria-label={t.language} style={{
      boxSizing: 'border-box', display: 'flex', flexWrap: 'wrap', width: 'fit-content', maxWidth: '100%', gap: 2,
      padding: 3, margin: '10px 0 14px', borderRadius: 10,
      background: 'color-mix(in srgb, currentColor 5%, transparent)',
      border: '1px solid color-mix(in srgb, currentColor 12%, transparent)',
    }}>
      {(['auto', ...Object.keys(languages)] as (Language | 'auto')[]).map(id => {
        const selected = (prefs.language ?? 'auto') === id
        return <button key={id} type="button" lang={id === 'auto' ? lang : id === 'zh' ? 'zh-Hans' : id}
          aria-pressed={selected} onClick={() => setPreference({ language: id === 'auto' ? undefined : id })}
          style={{
            cursor: 'pointer', border: 0, padding: '4px 10px', borderRadius: 7, fontSize: 13,
            lineHeight: 1.55, fontFamily: 'inherit', whiteSpace: 'nowrap',
            color: 'inherit', fontWeight: selected ? 600 : 500,
            background: selected ? 'color-mix(in srgb, currentColor 14%, transparent)' : 'transparent',
          }}>{id === 'auto' ? t.auto : languages[id]}</button>
      })}
    </div>
    <strong aria-live="polite">{!reading && t.checking + " · "}{t[state]}{reason === 'holiday' || reason === 'weekend' ? ' · ' + t[reason] : ''}</strong>
    {nextChange !== null && <div>{label} · <time dateTime={new Date(nextChange).toISOString()}>{formatLocal(nextChange, lang)}</time></div>}
    <p>{t.meta.description}</p>
    <p>{t.coverage.replace('{years}', calendarYears.join(', '))}</p>
    {state === 'unknown' ? <p role="status">{t.expired}</p>
      : !calendarYears.includes(year + 1) && <p role="status">{t.missing.replace('{year}', String(year + 1))}</p>}
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12, maxWidth: 480 }}>
      <label style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
        {t.mode}
        <select style={{ maxWidth: '100%' }} value={!prefs.enabled ? 'off' : prefs.block ? 'block' : 'warn'}
          onChange={e => setPreference({ enabled: e.target.value !== 'off', block: e.target.value === 'block' })}>
          <option value="warn">{t.warn}</option><option value="block">{t.block}</option><option value="off">{t.off}</option>
        </select>
      </label>
      {prefs.block && <small>{t.scope}</small>}
      <label style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
        {t.lead}
        <select style={{ maxWidth: '100%' }} disabled={!prefs.enabled} value={prefs.lead} onChange={e => {
          const lead = leads.find(n => String(n) === e.target.value)
          if (lead !== undefined) setPreference({ lead })
        }}>
          {leads.map(n => <option key={n} value={n}>{n ? t.before.replace('{n}', String(n)) : t.noLead}</option>)}
        </select>
      </label>
      <small role="status">{prefs.temporary ? t.temporary : t.local}</small>
      <Protection host={context} t={t} />
      {reading?.data.exceptions && reading.data.nextChange !== null &&
        <ApprovalList clock={clock} data={reading.data} extra={reading.data.exceptions}
          peakEnd={reading.data.nextChange} t={t} lang={lang} />}
      {reading?.data.quota && <QuotaControl key={reading.data.generation + ':' + reading.data.quota.next}
        clock={clock} data={reading.data} quota={reading.data.quota} t={t} />}
    </div>
  </section>
}

export function apply(host: Host) {
  const { slots, locale } = host
  const clock = createClock(host)
  mountComposer(host, (scope, sessionId) =>
    <Warning clock={clock} host={scope} sessionId={sessionId} language={() => language(locale)} />)
  optionalSlot(host, 'settings.section.icon', ({ size }: { size: number }) =>
    <img src={iconUrl} alt="" width={size} height={size} />)
  slots.inject('settings.section', () => slots.register({
    name: 'settings.section', id: 'peak-guard', order: 40,
    label: () => translations[language(locale)].meta.title,
  }, () => <Panel context={host} clock={clock} />))
}
