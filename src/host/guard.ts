import { resolveLanguage, translations } from '../shared/language.ts'
import { commandCodePeak, evaluatePeak } from '../shared/pricing.ts'
import { supported, officialRoute, type Policy, type Action } from '../shared/target.ts'

const code = 'PEAK_GUARD_BLOCKED'
const origin = 'https://api.deepseek.com'
type Kind = 'account' | 'api-key'
export interface Routes {
  routeKind(route: string): Kind | undefined
  candidates(request: {
    consumer: string; accepts: Kind[]; billing: Kind; destination: { url: string }
  }): { kind: Kind; endpoint?: string }[]
}

export type Permit = boolean | 'once'
export interface Request { sessionId?: string; purpose?: unknown; provider: string; model: string; signal?: AbortSignal }
type Stream = AsyncIterable<unknown>
export interface GuardHost {
  deepseekAuth: Routes
  on(event: 'llm/stream', fn: (options: Request, next: () => Stream) => Stream, options: { prepend: true }): void
  on(event: 'agent/request-error', fn: (
    payload: { signal?: AbortSignal; failure: { code: string } }, next: () => Promise<unknown>
  ) => Promise<unknown>, options: { prepend: true }): void
}

// candidates checks whether the connected deployment serves an absolute URL.
// Never request a credential, resolve a candidate, or send a network probe.
export function decide(routes: Routes, provider: string, mode: Policy["mode"], state: string): Action {
  if (provider === 'commandcode') return mode === 'enforce' && state === 'peak' ? 'deny' : 'allow'
  const kind = officialRoute(provider)
  if (!kind) return 'bypass'
  try {
    if (routes.routeKind(provider) !== kind) return 'unknown'
    const [candidate] = routes.candidates({
      consumer: 'peak-guard', accepts: [kind], billing: kind, destination: { url: origin + '/anthropic' },
    })
    if (!candidate) return 'bypass'
    if (candidate.kind !== kind || candidate.endpoint !== origin + '/anthropic' || state === 'unknown') return 'unknown'
    return mode === 'enforce' && state === 'peak' ? 'deny' : 'allow'
  } catch { return 'unknown' }
}

export function installGuard(ctx: GuardHost, policy: () => Policy, permits: (request: Request) => Permit) {
  // The stream can run without a UI or be shared by several clients.
  const labels = translations[resolveLanguage(Intl.DateTimeFormat().resolvedOptions().locale)]
  const singleFailures = new WeakSet<AbortSignal>()
  // llm-retry's "always" policy ignores retryableCodes. End only our own
  // denials and failed single-use calls before it schedules another attempt.
  ctx.on('agent/request-error', async ({ failure, signal }, next) =>
    failure.code === code || (signal && singleFailures.delete(signal)) ? undefined : next(), { prepend: true })

  ctx.on('llm/stream', async function* (request, next) {
    if (supported(request.provider, request.model)) {
      const price = request.provider === 'commandcode' ? commandCodePeak(Date.now()) : evaluatePeak(Date.now())
      if (price.state === 'peak' && price.nextChange !== null && decide(ctx.deepseekAuth, request.provider, policy().mode, price.state) === 'deny') {
        request.signal?.throwIfAborted()
        const permit = permits(request)
        if (permit) {
          if (permit !== 'once') {
            yield* next()
            return
          }
          // A turn can reuse its signal. Suppress retries only for this failure.
          for await (const chunk of next()) {
            const event = chunk as { type?: string; reason?: { failure?: object } }
            if (event?.type === 'finish' && event.reason?.failure && request.signal) singleFailures.add(request.signal)
            yield chunk
          }
          return
        }
        const end = new Date(price.nextChange).toISOString().slice(11, 16)
        yield {
          type: 'finish',
          reason: { kind: 'error', failure: {
            code, message: labels.dispatch.replace('{time}', end + ' UTC'),
          } },
        }
        return
      }
    }
    yield* next()
  }, { prepend: true })
}
