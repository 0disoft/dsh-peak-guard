import z from '@deepseek-ai/schemastery'
import { installGuard, type Permit, type Request, type GuardHost } from './host/guard.ts'
import { registerPolicy, type WebScope } from './host/policy.ts'
import type { Policy } from './shared/target.ts'

export const inject = ['deepseekAuth']
export const Config = z.object({
  protectCalls: z.never(),
  policy: z.object({
    schema: z.const(1).required(),
    mode: z.union(['observe', 'enforce']).required(),
  }).default({ schema: 1, mode: 'observe' }).volatile(),
})

export function apply(ctx: GuardHost & {
  inject(services: string[], mount: (scope: WebScope) => void): void
}, config: { policy: { get(): Policy } }) {
  const read = () => config.policy.get()
  let permit: ((request: Request) => Permit) | undefined
  installGuard(ctx, read, request => permit?.(request) ?? false)
  ctx.inject(['webServer', 'settings', 'deepseekAuth'], scope => registerPolicy(scope, read, check => { permit = check }))
}
