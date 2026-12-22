import { commandCodePeak, evaluatePeak, type Schedule } from './pricing.ts'

const flash = 'deepseek-v4.1-flash'
const dated = flash + '-1214'
const routed = ['deepseek/' + flash, 'deepseek/' + dated]
const alibabaModels = [flash, dated, flash + '-1017']

// Only these routes can deny a stream or receive a grant. Built-in routes
// additionally require the exact origin check in the host.
export const metered = {
  'deepseek-official': { calendar: 'china', auth: 'api-key', models: null },
  'deepseek-account': { calendar: 'china', auth: 'account', models: null },
  commandcode: { calendar: 'weekdays', models: ['deepseek/' + flash] },
  alibaba: { calendar: 'china', models: alibabaModels },
  'alibaba-cn': { calendar: 'china', models: alibabaModels },
} as const
export type Provider = keyof typeof metered
export const meteredIds = Object.keys(metered) as Provider[]
export const builtins = ['deepseek-official', 'deepseek-account'] as const

export function supported(provider: string, model: string): provider is Provider {
  if (typeof model !== 'string' || !model || !Object.hasOwn(metered, provider)) return false
  const models = metered[provider as Provider].models
  return models === null || models.some(id => id === model)
}

function weekdaysOnly(id: DisplayRoute) {
  return id !== 'reference' && metered[id].calendar === 'weekdays'
}

export function evaluateFor(id: DisplayRoute, now: number) {
  return weekdaysOnly(id) ? commandCodePeak(now) : evaluatePeak(now)
}

// A client-only reference has no entry in the server's actions or grant types.
export const references = [
  { id: 'opencode', name: 'OpenCode Zen', models: [flash, flash + '-fast', flash + '-ultra-fast'] },
  { id: 'opencode-go', name: 'OpenCode Go', models: [flash, flash + '-fast'] },
  { id: 'openrouter', name: 'OpenRouter', models: routed },
  { id: 'vercel', name: 'Vercel AI Gateway', models: routed },
  { id: 'deepinfra', name: 'DeepInfra', models: ['deepseek-ai/DeepSeek-V4.1-Flash', 'deepseek-ai/DeepSeek-V4.1-Flash-1214'] },
] as const
export type Reference = typeof references[number]['id']
export type DisplayRoute = Provider | 'reference'
export function scheduleFor(data: Schedule & { commandcode?: Schedule }, id: DisplayRoute) {
  return weekdaysOnly(id) ? data.commandcode : data
}
