import { references, supported, type Builtin, type Reference, type DisplayRoute, type Provider } from './billing.ts'
import type { Schedule } from './pricing.ts'
export type { Provider } from './billing.ts'

export interface Selection {
  current: { provider: string; model: string } | null
  routable: boolean | null
  pending: unknown
}
export type Policy = { schema: 1; mode: 'observe' | 'enforce' }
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
export function grantExpiry(minutes: typeof approvalDurations[number], now: number, peakEnd: number) {
  return typeof minutes === 'number' ? Math.min(peakEnd, now + minutes * 60_000) : peakEnd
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
  actions: Record<Builtin, Action> & Partial<Record<Provider, Action>>
  commandcode?: Schedule
}

export function decisionDeadline(issuedAt: number, schedules: Pick<Snapshot, 'nextChange' | 'commandcode'>) {
  return Math.min(issuedAt + 60_000, schedules.nextChange ?? Infinity, schedules.commandcode?.nextChange ?? Infinity)
}

export function referenceFor(route: Selection['current']) {
  return route && references.find(r => r.id === route.provider && r.models.some(id => id === route.model))
}

export function selected(selection: Selection, reminders: Partial<Record<Reference, boolean>>): DisplayRoute | undefined {
  const route = selection.current
  if (!selection.routable || selection.pending || !route) return
  if (supported(route.provider, route.model)) return route.provider
  const ref = referenceFor(route)
  if (ref && reminders[ref.id]) return 'reference'
}
