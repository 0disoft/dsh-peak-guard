import { quotaWindow } from '../shared/pricing.ts'
import { useState } from 'react'
import type { Quota, Snapshot } from '../shared/target.ts'
import type { useChange } from './changes.ts'

export function QuotaControl({ change, data, quota, t }: {
  change: ReturnType<typeof useChange>; data: Snapshot; quota: Quota; t: typeof import('../../locale/en.json')
}) {
  const [value, setValue] = useState(String(quota.next))
  const { busy } = change
  const nextLimit = Number(value)
  const valid = /^\d+$/.test(value) && Number.isSafeInteger(nextLimit)
  async function save() {
    if (busy || !valid || nextLimit === quota.next) return
    await change.submit({
      generation: data.generation, revision: data.revision, quotaSerial: quota.serial, nextLimit,
    })
  }
  if (quota.unavailable) return <div className="peak-group"><small className="peak-callout" data-tone="danger" role="alert">{t.quotaError}</small></div>
  return <div className="peak-group peak-limit">
    <div className="peak-limit-edit">
      <label className="peak-row">
        <span>{t.quota}</span>
        <input type="number" min="0" step="1" value={value} disabled={busy}
          onChange={event => setValue(event.target.value)} />
      </label>
      <div className="peak-actions">
        <button type="button" disabled={busy || !valid || nextLimit === quota.next} onClick={save}>{t.saveQuota}</button>
      </div>
    </div>
    <small>{t.quotaHint}</small>
    {quotaWindow(data.issuedAt) && <div className="peak-kv peak-balance" data-tone={quota.remaining === 0 ? 'danger' : undefined}>
      {quota.remaining === 0 && <span className="peak-balance-status">{t.paused}</span>}
      <strong>{quota.remaining === null ? t.unlimited :
        t.balance.replace('{n}', String(quota.remaining)).replace('{max}', String(quota.limit))}</strong>
    </div>}
  </div>
}
