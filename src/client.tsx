import { references } from './shared/billing.ts'
import { useCallback, useSyncExternalStore } from 'react'
import { createClock, useReading, type Clock } from './client/clock.ts'
import { leads, setPreference, usePreferences } from './client/settings.ts'
import { calendarYears, quotaWindow, evaluatePeak, formatLocal } from './shared/pricing.ts'
import { languages, translations, type Language } from './shared/language.ts'
import settingsCss from './client/settings.css'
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
  const cc = reading?.data.commandcode
  const peakEnd = reading && quotaWindow(reading.time)?.end
  const year = new Date((reading?.time ?? Date.now()) + 8 * 3600000).getUTCFullYear()
  const label = state === 'peak' ? t.end
    : nextChange !== null && evaluatePeak(nextChange).state === 'unknown' ? t.expiry : t.start
  return <section lang={lang} className="peak-settings">
    <style>{settingsCss}</style>
    <header className="peak-header">
      <h3>{t.meta.title}</h3>
      <p className="peak-subtitle">{t.meta.description}</p>
      <div role="group" aria-label={t.language} className="peak-languages">
        {(['auto', ...Object.keys(languages)] as (Language | 'auto')[]).map(id => {
          const selected = (prefs.language ?? 'auto') === id
          return <button key={id} type="button" lang={id === 'auto' ? lang : id === 'zh' ? 'zh-Hans' : id}
            aria-pressed={selected} onClick={() => setPreference({ language: id === 'auto' ? undefined : id })}>
            {id === 'auto' ? t.auto : languages[id]}
          </button>
        })}
      </div>
    </header>
    <div className="peak-rate-wrap">
      <div className="peak-rate" data-state={state}>
        <div className="peak-rate-main">
          <strong aria-live="polite">DeepSeek · {!reading && t.checking + ' · '}{t[state]}</strong>
          {(reason === 'holiday' || reason === 'weekend') && <span className="peak-reason">{t[reason]}</span>}
        </div>
        {nextChange !== null && <div className="peak-kv">
          <span>{label}</span>
          <time className="peak-num" dateTime={new Date(nextChange).toISOString()}>{formatLocal(nextChange, lang)}</time>
        </div>}
        <small>{t.alibabaSchedule}</small>
        <small className="peak-meta">{t.coverage.replace('{years}', calendarYears.join(', '))}</small>
      </div>
      {cc && <div className="peak-group">
        <div className="peak-kv"><strong>Command Code · DeepSeek V4.1 Flash 1214</strong><strong>{t[cc.state]}</strong></div>
        {cc.nextChange !== null && <div className="peak-kv">
          <span>{cc.state === 'peak' ? t.end : t.start}</span>
          <time className="peak-num" dateTime={new Date(cc.nextChange).toISOString()}>{formatLocal(cc.nextChange, lang)}</time>
        </div>}
        <small>{t.commandCodeSchedule}</small>
      </div>}
      {state === 'unknown' ? <p className="peak-callout" data-tone="danger" role="status">DeepSeek · {t.expired}</p>
        : !calendarYears.includes(year + 1) && <p className="peak-callout" data-tone="warn" role="status">DeepSeek · {t.missing.replace('{year}', String(year + 1))}</p>}
    </div>
    <Protection host={context} t={t} />
    <div className="peak-group">
      <label className="peak-row">
        <span>{t.mode}</span>
        <select value={!prefs.enabled ? 'off' : prefs.block ? 'block' : 'warn'}
          onChange={e => setPreference({ enabled: e.target.value !== 'off', block: e.target.value === 'block' })}>
          <option value="warn">{t.warn}</option><option value="block">{t.block}</option><option value="off">{t.off}</option>
        </select>
      </label>
      <small>{t.scope}</small>
      <label className="peak-row peak-row-spaced">
        <span>{t.lead}</span>
        <select disabled={!prefs.enabled} value={prefs.lead} onChange={e => {
          const lead = leads.find(n => String(n) === e.target.value)
          if (lead !== undefined) setPreference({ lead })
        }}>
          {leads.map(n => <option key={n} value={n}>{n ? t.before.replace('{n}', String(n)) : t.noLead}</option>)}
        </select>
      </label>
      <div className="peak-group" role="group" aria-label={t.referenceTitle}>
        <strong>{t.referenceTitle}</strong>
        <small>{t.referenceHint}</small>
        {references.map(({ id, name }) => <label key={id} className="peak-row peak-row-check">
          <span>{name}</span>
          <input type="checkbox" aria-label={name} checked={!!prefs[id]} disabled={!prefs.enabled}
            onChange={event => setPreference({ [id]: event.target.checked })} />
        </label>)}
      </div>
      <small role="status" className={prefs.temporary ? 'peak-callout' : 'peak-meta'} data-tone={prefs.temporary ? 'warn' : undefined}>
        {prefs.temporary ? t.temporary : t.local}
      </small>
    </div>
    {(reading?.data.quota || reading?.data.exceptions) && <div className="peak-exceptions">
      {reading.data.quota && <QuotaControl key={reading.data.generation + ':' + reading.data.quota.next}
        clock={clock} data={reading.data} quota={reading.data.quota} t={t} />}
      {reading.data.exceptions && peakEnd != null &&
        <ApprovalList clock={clock} data={reading.data} extra={reading.data.exceptions}
          peakEnd={peakEnd} t={t} lang={lang} />}
    </div>}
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
