// Data only, so the build can verify the exact catalog consumed by both bundles.
const flash = 'deepseek-v4.1-flash'
const dated = flash + '-1214'
const routed = ['deepseek/' + flash, 'deepseek/' + dated]
const reviewed = '2026-12-26'
const official = {
  tier: 'protected', calendar: 'china', timing: 'unspecified', models: null,
  source: 'https://api-docs.deepseek.com/quick_start/pricing/', reviewed,
} as const
const alibaba = {
  tier: 'protected', auth: null, calendar: 'china', timing: 'completion',
  models: [flash, dated, flash + '-1017'], reviewed,
} as const

// auth specifies which DeepSeek origin check is required. Null is an exact ID match.
export const metered = {
  'deepseek-official': { ...official, auth: 'api-key' },
  'deepseek-account': { ...official, auth: 'account' },
  commandcode: {
    tier: 'protected', auth: null, calendar: 'weekdays', timing: 'unspecified',
    models: ['deepseek/' + flash], source: 'https://commandcode.ai/models/deepseek-v4-1-flash-1214', reviewed,
  },
  alibaba: { ...alibaba, source: 'https://www.alibabacloud.com/help/en/model-studio/model-pricing' },
  'alibaba-cn': { ...alibaba, source: 'https://help.aliyun.com/zh/model-studio/model-pricing' },
} as const

// The reference calendar is for optional reminders only.
const reference = {
  tier: 'reference', auth: null, calendar: 'china', timing: 'unspecified', reviewed,
} as const
export const references = [
  { ...reference, id: 'opencode', source: 'https://opencode.ai/console/models', name: 'OpenCode Zen', models: [flash, flash + '-fast', flash + '-ultra-fast'] },
  { ...reference, id: 'opencode-go', source: 'https://opencode.ai/docs/console/go/', name: 'OpenCode Go', models: [flash, flash + '-fast'] },
  { ...reference, id: 'openrouter', source: 'https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214', name: 'OpenRouter', models: routed },
  { ...reference, id: 'vercel', source: 'https://vercel.com/ai-gateway/models/deepseek/deepseek-v4.1-flash-1214', name: 'Vercel AI Gateway', models: routed },
  { ...reference, id: 'deepinfra', source: 'https://deepinfra.com/deepseek-ai/DeepSeek-V4.1-Flash-1214', name: 'DeepInfra', models: ['deepseek-ai/DeepSeek-V4.1-Flash', 'deepseek-ai/DeepSeek-V4.1-Flash-1214'] },
] as const
