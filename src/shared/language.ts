import en from '../../locale/en.json'
import ko from '../../locale/ko.json'
import zh from '../../locale/zh.json'
import hi from '../../locale/hi.json'
import es from '../../locale/es.json'
import fr from '../../locale/fr.json'

export const languages = { ko: '한국어', en: 'EN', zh: '简体中文', hi: 'हिन्दी', es: 'Español', fr: 'Français' }
export type Language = keyof typeof languages
export const translations = { ko, en, zh, hi, es, fr } satisfies Record<Language, typeof en>

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.hasOwn(languages, value)
}

export function supportedLanguage(tag: string): Language | undefined {
  const base = tag.trim().toLowerCase().split(/[-_.@]/)[0]
  return isLanguage(base) ? base : undefined
}

export function resolveLanguage(tag: string): Language {
  return supportedLanguage(tag) ?? 'en'
}
