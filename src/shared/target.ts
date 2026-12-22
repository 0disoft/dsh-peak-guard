import type { Schedule } from './pricing.ts'

export interface Selection {
  current: { provider: string; model: string } | null
  routable: boolean | null
  pending: unknown
}
export type Policy = { schema: 1; mode: 'observe' | 'enforce' }
export const providers = ['deepseek-official', 'deepseek-account'] as const
export type Provider = typeof providers[number] | 'commandcode'
export const commandCodeModel = 'deepseek/deepseek-v4.1-flash'
export function supported(provider: string, model: string): provider is Provider {
  return typeof model === 'string' && model.length > 0 && (!!officialRoute(provider) || (provider === 'commandcode' && model === commandCodeModel))
}
export type Action = 'allow' | 'deny' | 'unknown' | 'bypass'
export type Target = { sessionId: string; provider: Provider; model: string }
export type Grant = Target & { until: number }
export type Exceptions = { version: 1; serial: number; grants: Grant[]; once?: Grant[] }
type ApprovalVersion = { generation: string; revision: number; serial: number; peakEnd: number }
export type RevokeAll = ApprovalVersion & { revokeAll: true }
export const timedMinutes = [5, 15, 30] as const
export const approvalDurations = ['once', ...timedMinutes, 'peak'] as const
export type Change = Target & ApprovalVersion & {
  minutes: 0 | typeof approvalDurations[number] // zero revokes
}
export function isChangeMinutes(value: unknown): value is Change['minutes'] {
  return value === 0 || approvalDurations.some(duration => duration === value)
}
export type Quota = {
  serial: number; next: number; limit: number; remaining: number | null; unavailable?: boolean
}
export type SetQuota = { generation: string; revision: number; quotaSerial: number; nextLimit: number }
export type Mutation = Change | SetQuota | RevokeAll
export type Snapshot = Schedule & {
  revokeAll?: true
  sequence?: number
  quota?: Quota
  exceptions?: Exceptions
  protocol: 1
  generation: string
  revision: number
  mode: Policy['mode']
  issuedAt: number
  validUntil: number
  scope: 'profile'
  actions: Record<typeof providers[number], Action> & { commandcode?: Action }
  commandcode?: Schedule
}

export function officialRoute(provider: string) {
  if (provider === 'deepseek-official') return 'api-key'
  if (provider === 'deepseek-account') return 'account'
}

export function selected(selection: Selection): Provider | undefined {
  const route = selection.current
  if (!selection.routable || selection.pending || !route || !supported(route.provider, route.model)) return
  return route.provider
}
