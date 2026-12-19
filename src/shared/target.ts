export interface Selection {
  current: { provider: string; model: string } | null
  routable: boolean | null
  pending: unknown
}
export interface Settings {
  status: string
  error: string | null
  view?: { namespaces: readonly { ns: string; value: { baseURL?: unknown } | null }[] }
}

// Built-in adapter ids and settings namespaces in Harness 0.3.0-rc.4.
// A missing baseURL can still be overridden by the host launch environment.
export function officialRoute(provider: string) {
  if (provider === 'deepseek-official') return { namespace: 'llm-deepseek', kind: 'api-key' } as const
  if (provider === 'deepseek-account') return { namespace: 'llm-deepseek-account', kind: 'account' } as const
}

export function identifyTarget(selection: Selection, settings: Settings) {
  const { current, routable, pending } = selection
  if (!current || !routable || pending || !current.model) return 'none'
  const namespace = officialRoute(current.provider)?.namespace
  if (!namespace) return 'none'
  if (settings.status !== 'ready' || settings.error) return 'schedule'
  const endpoint = settings.view?.namespaces.find(row => row.ns === namespace)?.value?.baseURL
  if (endpoint == null || endpoint === '') return 'schedule'
  if (typeof endpoint !== 'string') return 'none'
  try {
    const url = new URL(endpoint)
    return url.origin === 'https://api.deepseek.com' && !url.username && !url.password &&
      !url.search && !url.hash && /^\/(?:anthropic\/?|v1\/?)?$/.test(url.pathname)
      ? 'official' : 'none'
  } catch {
    return 'none'
  }
}
