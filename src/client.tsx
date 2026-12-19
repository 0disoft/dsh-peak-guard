import { useCallback, useSyncExternalStore } from 'react'
import { createClock, useReading, type Clock } from './client/clock.ts'
import { leads, setPreference, usePreferences } from './client/settings.ts'
import { calendarYears, evaluatePeak, formatLocal } from './shared/pricing.ts'
import en from '../locale/en.json'
import ko from '../locale/ko.json'
import zh from '../locale/zh.json'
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
  const t = { en, ko, zh }[lang]
  const reading = useReading(clock)
  const { state, reason, nextChange } = reading?.data ?? evaluatePeak(Date.now())
  const year = new Date((reading?.time ?? Date.now()) + 8 * 3600000).getUTCFullYear()
  const label = state === 'peak' ? t.end
    : nextChange !== null && evaluatePeak(nextChange).state === 'unknown' ? t.expiry : t.start
  return <section lang={lang} style={{ padding: '12px 0', lineHeight: 1.6 }}>
    <h3>{t.meta.title}</h3>
    <strong aria-live="polite">{!reading && t.checking + " · "}{t[state]}{reason === 'holiday' || reason === 'weekend' ? ' · ' + t[reason] : ''}</strong>
    {nextChange !== null && <div>{label} · <time dateTime={new Date(nextChange).toISOString()}>{formatLocal(nextChange, lang)}</time></div>}
    <p>{t.meta.description}</p>
    <p>{t.coverage.replace('{years}', calendarYears.join(', '))}</p>
    {state === 'unknown' ? <p role="status">{t.expired}</p>
      : !calendarYears.includes(year + 1) && <p role="status">{t.missing.replace('{year}', String(year + 1))}</p>}
    <div style={{ display: 'grid', gap: 12, maxWidth: 480 }}>
      <label style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        {t.mode}
        <select value={!prefs.enabled ? 'off' : prefs.block ? 'block' : 'warn'}
          onChange={e => setPreference({ enabled: e.target.value !== 'off', block: e.target.value === 'block' })}>
          <option value="warn">{t.warn}</option><option value="block">{t.block}</option><option value="off">{t.off}</option>
        </select>
      </label>
      {prefs.block && <small>{t.scope}</small>}
      <label style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        {t.lead}
        <select disabled={!prefs.enabled} value={prefs.lead} onChange={e => {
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

const translations = { en, ko, zh }
export function apply(host: Host) {
  const { slots, locale } = host
  const clock = createClock(host)
  mountComposer(host, (scope, sessionId) =>
    <Warning clock={clock} host={scope} sessionId={sessionId} language={() => language(locale)} messages={translations} />)
  optionalSlot(host, 'settings.section.icon', ({ size }: { size: number }) =>
    <img src={iconUrl} alt="" width={size} height={size} />)
  slots.inject('settings.section', () => slots.register({
    name: 'settings.section', id: 'peak-guard', order: 40,
    label: () => ({ en, ko, zh })[language(locale)].meta.title,
  }, () => <Panel context={host} clock={clock} />))
}
