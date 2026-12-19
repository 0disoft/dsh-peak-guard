import type { IncomingMessage, ServerResponse } from 'node:http'
import { evaluatePeak } from '../shared/pricing.ts'
import type { Policy, Snapshot } from '../shared/target.ts'
import { decide, type Routes } from './guard.ts'

export interface WebScope {
  deepseekAuth: Routes
  settings: { describe(options: { redactSecrets: true }): { ns: string; revision: number }[] }
  webServer: { register(route: {
    path: string; kind: 'exact'; auth: 'required'
    handler(req: IncomingMessage, res: ServerResponse): Promise<void>
  }): () => void }
  effect(setup: () => () => void): void
}

// Profile-wide projection only. Never send session data, settings or endpoints.
export function registerPolicy(ctx: WebScope, read: () => Policy) {
  const generation = crypto.randomUUID()
  ctx.effect(() => ctx.webServer.register({
    path: '/peak-guard/decision', kind: 'exact', auth: 'required',
    async handler(req, res) {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', 'application/json')
      if (req.method !== 'GET') { res.writeHead(405).end(); return }
      const revision = ctx.settings.describe({ redactSecrets: true }).find(entry => entry.ns === 'peak-guard')?.revision
      if (revision === undefined) { res.writeHead(503).end(); return }
      const { mode } = read()
      const issuedAt = Date.now()
      const price = evaluatePeak(issuedAt)
      const data: Snapshot = {
        protocol: 1, generation, revision, mode, issuedAt, scope: 'profile', ...price,
        validUntil: Math.min(issuedAt + 60_000, price.nextChange ?? Infinity),
        actions: {
          'deepseek-official': decide(ctx.deepseekAuth, 'deepseek-official', mode, price.state),
          'deepseek-account': decide(ctx.deepseekAuth, 'deepseek-account', mode, price.state),
        },
      }
      res.end(JSON.stringify(data))
    },
  }))
}
