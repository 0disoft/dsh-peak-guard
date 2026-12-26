import { useCallback, useState, useSyncExternalStore } from 'react'
import type { Host, ProtectionForm } from './harness.ts'

type Labels = typeof import('../../locale/en.json')
export function Protection({ host, t }: { host: Host; t: Labels }) {
  const form = host.configForms?.get?.('peak-guard')
  return form ? <Control form={form} t={t} /> : <small>{t.unavailable}</small>
}

function Control({ form, t }: { form: ProtectionForm; t: Labels }) {
  const state = useSyncExternalStore(useCallback(cb => form.subscribe(cb), [form]), () => form.getSnapshot())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  async function save(value: boolean) {
    setPending(true)
    setError(false)
    try {
      if (state.revision === undefined || !await form.mutate([{
        op: 'set', path: ['policy'], value: { schema: 1, mode: value ? 'enforce' : 'observe' },
      }], state.revision)) setError(true)
    }
    catch { setError(true) }
    finally { setPending(false) }
  }
  if (state.status !== 'ready' || state.value?.policy?.schema !== 1 || state.revision === undefined) {
    return state.status === 'loading' ? null : <small>{t.unavailable}</small>
  }
  return <div className="peak-policy-control">
    <label className="peak-row peak-row-check">
      <span>{t.protect}</span>
      <input type="checkbox" name="peak-guard-policy" checked={state.value.policy.mode === 'enforce'} disabled={!state.writable || pending}
        onChange={event => void save(event.target.checked)} />
    </label>
    <small>{t.protectionScope}</small>
    {!state.writable && <small className="peak-meta">{t.readOnly}</small>}
    {error && <small className="peak-callout" data-tone="danger" role="alert">{t.saveError}</small>}
  </div>
}
