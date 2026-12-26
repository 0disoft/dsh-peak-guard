import { supported } from '../shared/billing.ts'
import type { Change, Grant, Target, Exceptions } from '../shared/target.ts'
import { isChangeMinutes } from '../shared/target.ts'
import type { Request } from './guard.ts'

interface Agent {
  session: { id: string; header: { id: string; origin?: unknown } }
  model: { current(): { provider: string; model: string } | undefined }
}
export interface Agents { get(id: string): Agent | undefined }

function match(agents: Agents, target: Target) {
  try {
    const agent = agents.get(target.sessionId)
    const session = agent?.session
    if (!session || session.id !== target.sessionId || session.header.id !== session.id ||
      session.header.origin !== undefined) return
    const current = agent.model.current()
    if (current?.provider === target.provider && current.model === target.model) return session
  } catch { /* No verified live session. */ }
}

export function createExceptions() {
  let serial = 0
  const entries = new Map<string, { grant: Grant; once: boolean; session: Agent['session']; revision: number; start: number; timer: NodeJS.Timeout }>()
  function invalidate(id?: string) {
    if (id === undefined) {
      for (const entry of entries.values()) clearTimeout(entry.timer)
      entries.clear()
    } else {
      const entry = entries.get(id)
      if (!entry) return
      clearTimeout(entry.timer)
      entries.delete(id)
    }
    serial++
  }
  function current(id: string, agents: Agents | undefined, revision: number | undefined, now: number) {
    const entry = entries.get(id)
    if (!entry) return
    if (agents && revision === entry.revision && now >= entry.start && now < entry.grant.until &&
      match(agents, entry.grant) === entry.session) return entry.grant
    invalidate(id)
  }
  function permits(request: Request, agents: Agents | undefined, revision: () => number | undefined, consume: (now: number) => boolean) {
    const id = request.sessionId
    if (!id || request.purpose !== undefined || !entries.has(id)) return false
    const rev = revision()
    const now = Date.now()
    const grant = current(id, agents, rev, now)
    if (!grant || request.provider !== grant.provider || request.model !== grant.model || request.signal?.aborted) return false
    // No asynchronous gap between validation, consumption and stream handoff.
    if (!consume(now)) return false
    if (!entries.get(id)?.once) return true
    invalidate(id)
    return 'once' as const
  }
  function project(agents: Agents, revision: number, now: number): Exceptions {
    const grants: Grant[] = []
    const once: Grant[] = []
    for (const id of entries.keys()) {
      const grant = current(id, agents, revision, now)
      if (grant) (entries.get(id)?.once ? once : grants).push(grant)
    }
    return { version: 1, serial, grants, once }
  }
  function change(input: Change, agents: Agents, generation: string, revision: number, now: number, end: number | null) {
    const { sessionId, provider, model, minutes } = input
    if (typeof sessionId !== 'string' || !sessionId.trim() || typeof model !== 'string' || !model.trim() ||
      !supported(provider, model) || !isChangeMinutes(minutes)) return 400
    if (generation !== input.generation || revision !== input.revision || serial !== input.serial ||
      end === null || input.peakEnd !== end) return 409
    const existing = current(sessionId, agents, revision, now)
    if (minutes === 0) {
      if (!existing || existing.provider !== provider || existing.model !== model) return 409
      invalidate(sessionId)
    } else {
      const session = match(agents, input)
      if (!session) return 'session'
      if (existing || serial !== input.serial) return 409
      const once = minutes === 'once'
      const until = once || minutes === 'peak' ? end : Math.min(end, now + minutes * 60000)
      const timer = setTimeout(() => invalidate(sessionId), until - now)
      timer.unref()
      entries.set(sessionId, { session, timer, once, start: now, revision, grant: Object.freeze({ sessionId, provider, model, until }) })
      serial++
    }
    return 204
  }
  return { invalidate, permits, project, change }
}
