import { supported, meteredIds, scheduleFor } from '../shared/billing.ts'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { commandCodePeak, evaluatePeak } from '../shared/pricing.ts'
import { createExceptions, type Agents } from './exceptions.ts'
import { createUpdates } from './updates.ts'
import { createQuota, type Profile } from './quota.ts'
import { isChangeMinutes, type Mutation, type Policy, type Snapshot } from '../shared/target.ts'
import { decide, type Permit, type Request, type Routes } from './guard.ts'

export interface WebScope {
  deepseekAuth: Routes
  get(name: 'profileContext'): Profile | undefined
  get(name: 'agents'): Agents | undefined
  on(name: 'session/disposed', fn: (session: { id: string }) => void): void
  on(name: 'session/event', fn: (session: { id: string }, event: { type: string }) => void): void
  on(name: 'settings/document-updated', fn: (ns: string) => void): void
  settings: { writable: boolean; describe(options: { redactSecrets: true }): { ns: string; revision: number }[] }
  webServer: { register(route: {
    path: string; kind: 'exact'; auth: 'required'
    handler(req: IncomingMessage, res: ServerResponse, peer?: { principal: { kind: string }; signal?: AbortSignal }): Promise<void>
  }): () => void }
  effect(setup: () => () => void): void
}


function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// Validate one complete operation before route lookup or any state changes.
function isMutation(value: unknown): value is Mutation {
  if (!isRecord(value)) return false
  const exact = (...fields: string[]) => Object.keys(value).length === fields.length &&
    fields.every(field => Object.hasOwn(value, field))
  const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0
  const natural = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
  if (!text(value.generation) || !Number.isSafeInteger(value.revision)) return false
  if (exact('generation', 'revision', 'quotaSerial', 'nextLimit')) {
    return natural(value.quotaSerial) && natural(value.nextLimit)
  }
  if (!natural(value.serial) || !natural(value.peakEnd)) return false
  const version = ['generation', 'revision', 'serial', 'peakEnd']
  if (exact(...version, 'revokeAll')) return value.revokeAll === true
  const { provider, minutes } = value
  return exact(...version, 'sessionId', 'provider', 'model', 'minutes') &&
    text(value.sessionId) && typeof value.model === 'string' && text(value.model) && typeof provider === 'string' && supported(provider, value.model) &&
    isChangeMinutes(minutes)
}

async function parse(req: IncomingMessage): Promise<Mutation | undefined> {
  const chunks: Buffer[] = []
  let size = 0
  try {
    for await (const chunk of req) {
      size += chunk.length
      if (size > 4096) return
      chunks.push(chunk)
    }
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString())
    if (isMutation(value)) return value
  } catch { /* Malformed or interrupted request. */ }
}

export function registerPolicy(ctx: WebScope, read: () => Policy, bind: (check?: (request: Request) => Permit) => void) {
  const profile = ctx.get?.('profileContext')
  const quota = profile && createQuota(profile)
  const generation = crypto.randomUUID()
  const exceptions = createExceptions()
  const encode = createUpdates()
  const revisionOf = () => ctx.settings.describe({ redactSecrets: true }).find(entry => entry.ns === 'peak-guard')?.revision
  const agents = () => ctx.settings.writable ? ctx.get('agents') : undefined
  ctx.on('session/disposed', session => exceptions.invalidate(session.id))
  ctx.on('session/event', (session, event) => {
    if (event.type === 'model/selection') exceptions.invalidate(session.id)
  })
  ctx.on('settings/document-updated', ns => {
    if (['peak-guard', ...meteredIds, 'llm-deepseek', 'llm-deepseek-account', 'deepseek-account'].includes(ns)) exceptions.invalidate()
  })
  let active = true
  ctx.effect(() => {
    bind(request => {
      try { return active && exceptions.permits(request, agents(), revisionOf, now => quota?.consume(now) ?? true) }
      catch { return false }
    })
    return () => { active = false; exceptions.invalidate(); bind() }
  })
  ctx.effect(() => ctx.webServer.register({
    path: '/peak-guard/decision', kind: 'exact', auth: 'required',
    async handler(req, res, peer) {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', 'application/json')
      const owner = () => active && peer?.principal.kind === 'owner' && !peer.signal?.aborted
      let change: Mutation | undefined
      if (req.method === 'POST') {
        const site = req.headers['sec-fetch-site']
        if (!owner() || (site && site !== 'same-origin') || req.headers['x-peak-guard'] !== '1' ||
          req.headers['content-type'] !== 'application/json') { res.writeHead(403).end(); return }
        change = await parse(req)
        if (!change) { res.writeHead(400).end(); return }
      } else if (req.method !== 'GET') { res.writeHead(405).end(); return }
      const live = owner() ? agents() : undefined
      const revision = revisionOf()
      if (revision === undefined) { res.writeHead(503).end(); return }
      const { mode } = read()
      const issuedAt = Date.now()
      const price = evaluatePeak(issuedAt)
      // The weekday schedule contains every official peak, with identical end times.
      const commandcode = commandCodePeak(issuedAt)
      const data: Snapshot = {
        commandcode,
        protocol: 1, generation, revision, mode, issuedAt, scope: 'profile', ...price,
        validUntil: Math.min(issuedAt + 60_000, price.nextChange ?? Infinity, commandcode.nextChange ?? Infinity),
        actions: {
          'deepseek-official': decide(ctx.deepseekAuth, 'deepseek-official', mode, price.state),
          'deepseek-account': decide(ctx.deepseekAuth, 'deepseek-account', mode, price.state),
        },
      }
      for (const id of meteredIds) {
        if (!Object.hasOwn(data.actions, id)) {
          const schedule = scheduleFor(data, id)
          if (schedule) data.actions[id] = decide(ctx.deepseekAuth, id, mode, schedule.state)
        }
      }
      if (change && 'revokeAll' in change) {
        if (!live) { res.writeHead(403).end(); return }
        // Prune stale entries before comparing the exact list the owner confirmed.
        const current = exceptions.project(live, revision, issuedAt)
        if (mode !== 'enforce' || commandcode.state !== 'peak' || change.peakEnd !== commandcode.nextChange ||
          change.generation !== generation || change.revision !== revision || change.serial !== current.serial) {
          res.writeHead(409).end()
          return
        }
        exceptions.invalidate()
        res.writeHead(204).end()
        return
      }
      if (change && 'nextLimit' in change) {
        const status = !live || !quota ? 403 :
          change.generation !== generation || change.revision !== revision ? 409 :
          quota.configure(issuedAt, change.quotaSerial, change.nextLimit)
        res.writeHead(status).end()
        return
      }
      if (live && quota) data.quota = quota.inspect(issuedAt)
      if (change) {
        const status = !live ? 403 : mode !== 'enforce' || commandcode.state !== 'peak' ? 409 :
          change.minutes !== 0 && data.actions[change.provider] !== 'deny' ? 409 :
          change.minutes !== 0 && data.quota?.remaining === 0 ? 409 :
          exceptions.change(change, live, generation, revision, issuedAt, commandcode.nextChange)
        res.writeHead(status).end()
        return
      }
      if (live && mode === 'enforce' && commandcode.state === 'peak') {
        data.revokeAll = true
        data.exceptions = exceptions.project(live, revision, issuedAt)
        for (const grant of data.exceptions.grants) data.validUntil = Math.min(data.validUntil, grant.until)
      }
      res.end(encode(data, req.headers?.['x-peak-guard-since']))
    },
  }))
}
