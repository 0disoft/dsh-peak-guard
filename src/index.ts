import z from '@deepseek-ai/schemastery'
import { installGuard, type GuardHost } from './host/guard.ts'

export const inject = ['deepseekAuth']
export const Config = z.object({ protectCalls: z.boolean().default(false).volatile() })

export function apply(ctx: GuardHost, config: { protectCalls: { get(): boolean } }) {
  installGuard(ctx, () => config.protectCalls.get() === true)
}
