import { evaluatePeak } from '../shared/pricing.ts'
import { officialRoute } from '../shared/target.ts'

const code = 'PEAK_GUARD_BLOCKED'
const origin = 'https://api.deepseek.com'
type Kind = 'account' | 'api-key'
interface Routes {
  routeKind(route: string): Kind | undefined
  candidates(request: {
    consumer: string; accepts: Kind[]; billing: Kind; destination: { url: string }
  }): { kind: Kind; endpoint?: string }[]
}

interface Request { provider: string; model: string; signal?: AbortSignal }
type Stream = AsyncIterable<unknown>
export interface GuardHost {
  deepseekAuth: Routes
  on(event: 'llm/stream', fn: (options: Request, next: () => Stream) => Stream, options: { prepend: true }): void
  on(event: 'agent/request-error', fn: (
    payload: { failure: { code: string } }, next: () => Promise<unknown>
  ) => Promise<unknown>, options: { prepend: true }): void
}

// candidates checks whether the connected deployment serves an absolute URL.
// Never request a credential, resolve a candidate, or send a network probe.
function confirmed(routes: Routes, request: Request) {
  const kind = officialRoute(request.provider)?.kind
  if (!kind || !request.model) return false
  try {
    if (routes.routeKind(request.provider) !== kind) return false
    const [candidate] = routes.candidates({
      consumer: 'peak-guard', accepts: [kind], billing: kind, destination: { url: origin + '/anthropic' },
    })
    return candidate?.kind === kind && candidate.endpoint === origin + '/anthropic'
  } catch { return false }
}

export function installGuard(ctx: GuardHost, enabled: () => boolean) {
  // llm-retry's "always" policy ignores retryableCodes. End only our own
  // terminal failures before that handler can schedule another attempt.
  ctx.on('agent/request-error', async ({ failure }, next) =>
    failure.code === code ? undefined : next(), { prepend: true })

  ctx.on('llm/stream', async function* (request, next) {
    if (!request.signal?.aborted && enabled() && officialRoute(request.provider)) {
      const price = evaluatePeak(Date.now())
      if (price.state === 'peak' && price.nextChange !== null && confirmed(ctx.deepseekAuth, request)) {
        const end = new Date(price.nextChange).toISOString().slice(11, 16)
        yield {
          type: 'finish',
          reason: { kind: 'error', failure: {
            code, message: `Peak Guard stopped this model request before dispatch. Retry manually after ${end} UTC or turn off model protection in Settings → Peak Guard.`,
          } },
        }
        return
      }
    }
    yield* next()
  }, { prepend: true })
}
