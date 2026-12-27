import { references } from './shared/billing.ts'
import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import { createClock, useReading, type Clock } from './client/clock.ts'
import { leads, setPreference, usePreferences } from './client/settings.ts'
import { quotaWindow } from './shared/pricing.ts'
import { languages, translations, type Language } from './shared/language.ts'
import noticeCss from './client/notice.css'
import settingsCss from './client/settings.css'
import iconUrl from '../icon.svg'

import { Planner } from './client/Planner.tsx'
import { routes, type PlannerRoute } from './client/Timeline.tsx'
import { Rates } from './client/Rates.tsx'
import { Warning } from './client/Warning.tsx'
import { useChange } from './client/changes.ts'
import { ChangeNotice } from './client/ChangeNotice.tsx'
import { QuotaControl } from './client/QuotaControl.tsx'
import { ApprovalList } from './client/ApprovalList.tsx'
import { Protection } from './client/Protection.tsx'
import { language, mountComposer, optionalSlot, type Host } from './client/harness.ts'

export const inject = ['slots', 'locale', 'configForms']

const styles = <style>{settingsCss + noticeCss}</style>

function Panel({ context, clock }: { context: Host; clock: Clock }) {
  const host = context.locale
  const lang = useSyncExternalStore(useCallback(cb => host.subscribe(cb), [host]), () => language(host), () => language(host))
  const prefs = usePreferences()
  const t = translations[lang]
  const reading = useReading(clock)
  const [page, setPage] = useState<'rates' | 'reminders' | 'plan' | 'access'>('rates')
  const [provider, setProvider] = useState(routes[0])
  const plannerLink = useRef<HTMLButtonElement>(null)
  const planWith = useCallback((next: PlannerRoute) => {
    setProvider(next)
    setPage('plan')
    plannerLink.current?.focus()
  }, [])
  const quotaChange = useChange(clock.changes, 'quota')
  const approvalChange = useChange(clock.changes, 'approvals')
  const peakEnd = reading && quotaWindow(reading.time)?.end
  const quota = reading?.data.quota
  // A hidden tab temporarily loses its reading. Only a confirmed change of
  // host, access or configured limit invalidates the unsaved input.
  const [draft, setDraft] = useState<{ generation: string; next: number; value: string }>()
  if (reading && draft && (draft.generation !== reading.data.generation || draft.next !== quota?.next)) {
    setDraft(undefined)
  }
  const hasAccess = !!(quota || reading?.data.exceptions || quotaChange.notice || approvalChange.notice)
  const current = page === 'access' && !hasAccess ? 'rates' : page
  return <section lang={lang} className="peak-settings">
    {styles}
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
    <nav className="peak-navigation" aria-label={t.meta.title}>
      {(['rates', 'reminders', 'access', 'plan'] as const).map(id => id !== 'access' || hasAccess
        ? <button key={id} type="button" ref={id === 'plan' ? plannerLink : undefined}
          aria-current={current === id ? 'page' : undefined} onClick={() => setPage(id)}>{t.ui[id]}</button> : null)}
    </nav>
    <div className="peak-overview" hidden={current === 'access' && !!reading}>
      {reading ? <b>{reading.data.mode === 'enforce' ? t.ui.on : t.ui.off}</b> : <b>{t.diagnosis.unconfirmed}</b>}
      {quota && (peakEnd || quota.unavailable) && <button type="button" onClick={() => setPage('access')}
        className={quota.unavailable || quota.remaining === 0 ? 'peak-inline-danger' : undefined}>
        {quota.unavailable ? t.paused : quota.remaining === null ? t.unlimited :
          t.balance.replace('{n}', String(quota.remaining)).replace('{max}', String(quota.limit))} →
      </button>}
    </div>
    <ChangeNotice change={quotaChange} t={t} />
    <ChangeNotice change={approvalChange} t={t} />
    <div className="peak-page" hidden={current !== 'rates'}>
      <Rates reading={reading} lang={lang} t={t} onPlan={planWith} />
      <div className="peak-group peak-policy">
        <strong>{t.diagnosis.profile}</strong>
        <Protection host={context} t={t} />
      </div>
    </div>
    <div className="peak-page" hidden={current !== 'reminders'}>
      <div className="peak-group peak-local">
        <strong>{t.diagnosis.address}</strong>
        <div className="peak-display-options">
          <div className="peak-mode">
            <label className="peak-row">
              <span>{t.mode}</span>
              <select value={!prefs.enabled ? 'off' : prefs.block ? 'block' : 'warn'}
                onChange={e => setPreference({ enabled: e.target.value !== 'off', block: e.target.value === 'block' })}>
                <option value="warn">{t.warn}</option><option value="block">{t.block}</option><option value="off">{t.off}</option>
              </select>
            </label>
            <small>{t.scope}</small>
          </div>
          <label className="peak-row">
            <span>{t.lead}</span>
            <select disabled={!prefs.enabled} value={prefs.lead} onChange={e => {
              const lead = leads.find(n => String(n) === e.target.value)
              if (lead !== undefined) setPreference({ lead })
            }}>
              {leads.map(n => <option key={n} value={n}>{n ? t.before.replace('{n}', String(n)) : t.noLead}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className="peak-group" role="group" aria-label={t.referenceTitle}>
        <strong>{t.referenceTitle}</strong>
        <small>{t.referenceHint}</small>
        <div className="peak-reminders">{references.map(({ id, name }) => <label key={id} className="peak-row peak-row-check">
          <span>{name}</span>
          <input type="checkbox" aria-label={name} checked={!!prefs[id]} disabled={!prefs.enabled}
            onChange={event => setPreference({ [id]: event.target.checked })} />
        </label>)}</div>
      </div>
    </div>
    {hasAccess && <div className="peak-exceptions" hidden={current !== 'access'}>
      {reading && quota && <QuotaControl change={quotaChange} data={reading.data} quota={quota} t={t}
        value={draft?.value ?? String(quota.next)}
        setValue={value => setDraft({ generation: reading.data.generation, next: quota.next, value })} />}
      {reading?.data.exceptions && peakEnd != null &&
        <ApprovalList change={approvalChange} zone={reading.zone} data={reading.data} extra={reading.data.exceptions}
          peakEnd={peakEnd} t={t} lang={lang} />}
    </div>}
    <div hidden={current !== 'plan'}>
      <Planner t={t} lang={lang} hostZone={reading?.zone} provider={provider} onProvider={setProvider} />
    </div>
    <small hidden={!prefs.temporary && current !== 'reminders'} role="status" className={prefs.temporary ? 'peak-callout' : 'peak-meta'} data-tone={prefs.temporary ? 'warn' : undefined}>
      {prefs.temporary ? t.temporary : t.local}
    </small>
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
