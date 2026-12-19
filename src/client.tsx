import { useCallback, useSyncExternalStore, type ComponentType } from 'react'
import { useSchedule } from './client/clock.ts'
import { leads, setPreference, usePreferences } from './client/settings.ts'
import { evaluatePeak, formatLocal } from './shared/pricing.ts'
import en from '../locale/en.json'
import ko from '../locale/ko.json'
import zh from '../locale/zh.json'
import iconUrl from '../icon.svg'

import { Warning, type ComposerServices } from './client/Warning.tsx'

export const inject = ['slots', 'locale', 'modelDirectories', 'configForms', 'conversation']
export interface Host extends ComposerServices {
  slots: {
    inject(name: string, register: () => () => void): void
    register<P>(options: Record<string, unknown>, component: ComponentType<P>): () => void
  }
  locale: {
    getLocale(): { active: string; locales: readonly { id: string }[] }
    subscribe(listener: () => void): () => void
  }
}

function language(host: Host['locale']) {
  const { active, locales } = host.getLocale()
  const browser = navigator.language.split('-')[0]
  const code = active.startsWith('en') && !locales.some(l => l.id.startsWith(browser))
    ? browser : active.split(/[-_]/)[0]
  return code === 'ko' || code === 'zh' ? code : 'en'
}

function Panel({ host }: { host: Host['locale'] }) {
  const lang = useSyncExternalStore(useCallback(cb => host.subscribe(cb), [host]), () => language(host), () => language(host))
  const prefs = usePreferences()
  const t = { en, ko, zh }[lang]
  const { state, reason, nextChange } = useSchedule()
  const label = state === 'peak' ? t.end
    : nextChange !== null && evaluatePeak(nextChange).state === 'unknown' ? t.expiry : t.start
  return <section lang={lang} style={{ padding: '12px 0', lineHeight: 1.6 }}>
    <h3>{t.meta.title}</h3>
    <strong aria-live="polite">{t[state]}{reason === 'holiday' || reason === 'weekend' ? ' · ' + t[reason] : ''}</strong>
    {nextChange !== null && <div>{label} · <time dateTime={new Date(nextChange).toISOString()}>{formatLocal(nextChange, lang)}</time></div>}
    <p>{t.meta.description}</p>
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
          {leads.map(n => <option key={n} value={n}>{n ? t.before.replace('{n}', String(n)) : t.off}</option>)}
        </select>
      </label>
      <small role="status">{prefs.temporary ? t.temporary : t.local}</small>
    </div>
  </section>
}

const translations = { en, ko, zh }
export function apply(host: Host) {
  const { slots, locale } = host
  slots.inject('conversation.input.right', () => slots.register({
    name: 'conversation.input.right', id: 'peak-guard',
  }, ({ sessionId }: { sessionId: string }) =>
    <Warning host={host} sessionId={sessionId} language={() => language(locale)} messages={translations} />))
  slots.inject('settings.section.icon', () => slots.register({
    name: 'settings.section.icon', id: 'peak-guard',
  }, ({ size }: { size: number }) => <img src={iconUrl} alt="" width={size} height={size} />))
  slots.inject('settings.section', () => slots.register({
    name: 'settings.section', id: 'peak-guard', order: 40,
    label: () => ({ en, ko, zh })[language(locale)].meta.title,
  }, () => <Panel host={locale} />))
}
