import { supported, meteredIds, builtins, scheduleFor } from '../shared/billing.ts'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { weekdayPeak, quotaWindow, evaluatePeak } from '../shared/pricing.ts'
import { createExceptions, type Agents } from './exceptions.ts'
import { createUpdates } from './updates.ts'
import { createQuota, type Profile } from './quota.ts'
import { isChangeMinutes, type Action, type Mutation, type Policy, type Snapshot } from '../shared/target.ts'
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


function requireBuiltins(actions: Record<string, Action>): asserts actions is Snapshot['actions'] {
  if (!builtins.every(id => Object.hasOwn(actions, id))) throw Error('Missing built-in decision')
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
    if (['peak-guard', ...meteredIds, 'llm-deepseek', 'llm-deepseek-account'].includes(ns)) exceptions.invalidate()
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
      function finish(status: number, reason?: 'session' | 'window' | 'limit' | 'storage' | 'conflict' | 'permission') {
        if (owner() && reason) res.setHeader('X-Peak-Guard-Reason', reason)
        res.writeHead(status).end()
      }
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
      const slot = quotaWindow(issuedAt)
      const commandcode = weekdayPeak(issuedAt) // Protocol 1 field name.
      const schedules = { ...price, commandcode }
      const actions = Object.fromEntries(meteredIds.map(id => {
        const schedule = scheduleFor(schedules, id)
        return [id, decide(ctx.deepseekAuth, id, mode, schedule.state)]
      }))
      requireBuiltins(actions)
      const data: Snapshot = {
        protocol: 1, generation, revision, mode, issuedAt, scope: 'profile', ...schedules,
        validUntil: Math.min(issuedAt + 60_000, price.nextChange ?? Infinity, commandcode.nextChange ?? Infinity),
        actions,
      }
      if (change) {
        if (!live) return finish(403, 'permission')
        const stale = change.generation !== generation || change.revision !== revision
        if ('nextLimit' in change) {
          if (!quota) return finish(403, 'permission')
          if (stale) return finish(409, 'conflict')
          const status = quota.configure(issuedAt, change.quotaSerial, change.nextLimit)
          return finish(status, status === 503 ? 'storage' : status === 409 ? 'conflict' : undefined)
        }
        if (stale || mode !== 'enforce') return finish(409, 'conflict')
        if (!slot || change.peakEnd !== slot.end) return finish(409, 'window')
        if ('revokeAll' in change) {
          // Prune expired entries before comparing the list the owner confirmed.
          if (exceptions.project(live, revision, issuedAt).serial !== change.serial) return finish(409, 'conflict')
          exceptions.invalidate()
          return finish(204)
        }
        const balance = quota?.inspect(issuedAt)
        if (change.minutes !== 0) {
          if (data.actions[change.provider] !== 'deny') return finish(409, 'conflict')
          if (balance?.remaining === 0) return finish(409, balance.unavailable ? 'storage' : 'limit')
        }
        const status = exceptions.change(change, live, generation, revision, issuedAt, slot.end)
        if (status === 'session') return finish(409, 'session')
        return finish(status, status === 409 ? 'conflict' : undefined)
      }
      if (live && quota) data.quota = quota.inspect(issuedAt)
      if (live && mode === 'enforce' && slot) {
        data.revokeAll = true
        data.exceptions = exceptions.project(live, revision, issuedAt)
        for (const grant of data.exceptions.grants) data.validUntil = Math.min(data.validUntil, grant.until)
      }
      res.end(encode(data, req.headers?.['x-peak-guard-since']))
    },
  }))
}
