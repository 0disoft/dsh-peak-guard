import { useEffect, useState, type ComponentType } from 'react'
import { evaluatePeak, formatLocal } from './shared/pricing.ts'
import en from '../locale/en.json'
import ko from '../locale/ko.json'
import zh from '../locale/zh.json'
import iconUrl from '../icon.svg'

import { Warning, type ComposerServices } from './client/Warning.tsx'

export const inject = ['slots', 'locale', 'modelDirectories', 'configForms']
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
  const [revision, refresh] = useState(0)
  const lang = language(host)
  const t = { en, ko, zh }[lang]
  const { state, reason, nextChange } = evaluatePeak(Date.now())
  useEffect(() => {
    const update = () => refresh(n => n + 1)
    const unsubscribe = host.subscribe(update)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      unsubscribe()
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [host])
  useEffect(() => {
    if (nextChange === null) return
    // Re-arm on early wakeups or clock adjustments even if the boundary is unchanged.
    const timer = window.setTimeout(() => refresh(n => n + 1), Math.max(1, nextChange - Date.now()))
    return () => window.clearTimeout(timer)
  }, [nextChange, revision])
  const label = state === 'peak' ? t.end
    : nextChange !== null && evaluatePeak(nextChange).state === 'unknown' ? t.expiry : t.start
  return <section lang={lang} style={{ padding: '12px 0', lineHeight: 1.6 }}>
    <h3>{t.meta.title}</h3>
    <strong aria-live="polite">{t[state]}{reason === 'holiday' || reason === 'weekend' ? ' · ' + t[reason] : ''}</strong>
    {nextChange !== null && <div>{label} · <time dateTime={new Date(nextChange).toISOString()}>{formatLocal(nextChange, lang)}</time></div>}
    <p>{t.meta.description}</p>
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
