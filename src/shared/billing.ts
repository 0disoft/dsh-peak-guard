import { metered, references } from './catalog.ts'
import { evaluatePeak, weekdayPeak, type Schedule } from './pricing.ts'

export { metered, references }
export type Provider = keyof typeof metered
export type Builtin = { [K in Provider]: typeof metered[K]['auth'] extends null ? never : K }[Provider]
export const meteredIds = Object.keys(metered) as Provider[]
export const builtins = meteredIds.filter((id): id is Builtin => metered[id].auth !== null)
export type Reference = typeof references[number]['id']
export type DisplayRoute = Provider | 'reference'

export function scheduledAction(mode: 'observe' | 'enforce', state: Schedule['state']) {
  if (state === 'unknown') return 'unknown'
  return mode === 'enforce' && state === 'peak' ? 'deny' : 'allow'
}

export function supported(provider: string, model: string): provider is Provider {
  if (typeof model !== 'string' || !model || !Object.hasOwn(metered, provider)) return false
  const models = metered[provider as Provider].models
  return models === null || models.some(id => id === model)
}

function weekdaysOnly(id: DisplayRoute) {
  return id !== 'reference' && metered[id].calendar === 'weekdays'
}

export function evaluateFor(id: DisplayRoute, now: number) {
  return weekdaysOnly(id) ? weekdayPeak(now) : evaluatePeak(now)
}

export function scheduleFor(data: Schedule & { commandcode: Schedule }, id: DisplayRoute): Schedule
export function scheduleFor(data: Schedule & { commandcode?: Schedule }, id: DisplayRoute): Schedule | undefined
export function scheduleFor(data: Schedule & { commandcode?: Schedule }, id: DisplayRoute) {
  return weekdaysOnly(id) ? data.commandcode : data
}
