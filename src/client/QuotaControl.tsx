import { useState } from 'react'
import type { Quota, Snapshot } from '../shared/target.ts'
import type { Clock } from './clock.ts'

export function QuotaControl({ clock, data, quota, t }: {
  clock: Clock; data: Snapshot; quota: Quota; t: typeof import('../../locale/en.json')
}) {
  const [value, setValue] = useState(String(quota.next))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const nextLimit = Number(value)
  const valid = /^\d+$/.test(value) && Number.isSafeInteger(nextLimit)
  async function save() {
    setBusy(true)
    setError(!await clock.change({
      generation: data.generation, revision: data.revision, quotaSerial: quota.serial, nextLimit,
    }))
    setBusy(false)
  }
  if (quota.unavailable) return <small role="alert">{t.quotaError}</small>
  return <div className="peak-group">
    <label>
      {t.quota}
      <input type="number" min="0" step="1" value={value} disabled={busy}
        onChange={event => setValue(event.target.value)} />
    </label>
    <small>{t.quotaHint}</small>
    {data.state === 'peak' && <strong>{quota.remaining === null ? t.unlimited :
      t.balance.replace('{n}', String(quota.remaining)).replace('{max}', String(quota.limit))}</strong>}
    <button type="button" disabled={busy || !valid || nextLimit === quota.next} onClick={save}>{t.saveQuota}</button>
    {error && <small role="alert">{t.saveError}</small>}
  </div>
}
