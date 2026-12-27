import { memo, useState } from 'react'
import type { Exceptions, Grant, Snapshot } from '../shared/target.ts'
import type { useChange } from './changes.ts'

function sameGrants(a: Grant[] = [], b: Grant[] = []) {
  return a === b || (a.length === b.length && a.every((grant, i) => {
    const other = b[i]
    return grant === other || (grant.sessionId === other.sessionId && grant.provider === other.provider &&
      grant.model === other.model && grant.until === other.until)
  }))
}

export const ApprovalList = memo(function ApprovalList({ change, data, extra, peakEnd, t, lang, zone }: {
  zone?: string
  change: ReturnType<typeof useChange>; data: Snapshot; extra: Exceptions; peakEnd: number
  t: typeof import('../../locale/en.json'); lang: string
}) {
  const [confirm, setConfirm] = useState<string>()
  const { busy } = change
  const { generation, revision } = data
  const version = { generation, revision, peakEnd, serial: extra.serial }
  const key = JSON.stringify(version)
  const rows = [
    ...(extra.once ?? []).map(grant => ({ grant, kind: t.onceOption })),
    ...extra.grants.map(grant => ({ grant, kind: t.timed })),
  ].sort((a, b) => a.grant.until - b.grant.until)
  const time = new Intl.DateTimeFormat(lang, { timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  async function revoke(grant?: Grant) {
    if (busy || (!grant && confirm !== key)) return
    setConfirm(undefined)
    await change.submit(grant
      ? { ...version, sessionId: grant.sessionId, provider: grant.provider, model: grant.model, minutes: 0 }
      : { ...version, revokeAll: true })
  }

  return <section className="peak-group" aria-label={t.approvals}>
    <div className="peak-kv peak-list-head">
      <strong>{t.approvals}</strong>
      {rows.length > 0 && <span className="peak-num peak-count">{rows.length}</span>}
    </div>
    {rows.length === 0 ? <small className="peak-meta">{t.noApprovals}</small> : <>
      <small>
        {data.quota?.remaining === 0 && <><strong className="peak-inline-danger">{t.paused}</strong>{' · '}</>}
        {t.revokeHint}
      </small>
      <ul className="peak-approval-list">
        {rows.map(({ grant, kind }) => <li key={grant.sessionId}>
          <div className="peak-approval-info">
            <code className="peak-session-id"><span>{t.ui.session} · </span>{grant.sessionId}</code>
            <div className="peak-approval-top">
              <span>{kind}</span>
              <time className="peak-num" dateTime={new Date(grant.until).toISOString()}>{t.expiresAt.replace('{time}', time.format(grant.until))}</time>
            </div>
            <small className="peak-meta">{grant.provider} · {grant.model}</small>
          </div>
          <button type="button" disabled={busy} aria-label={t.revoke + ' · ' + grant.sessionId}
            onClick={() => revoke(grant)}>{t.revoke}</button>
        </li>)}
      </ul>
      {data.revokeAll === true && rows.length > 1 && (confirm === key
        ? <div className="peak-confirm-row" role="group" aria-label={t.revokeAll}>
            <span role="status">{t.confirmAll.replace('{n}', String(rows.length))}</span>
            <button type="button" onClick={() => setConfirm(undefined)}>{t.cancel}</button>
            <button type="button" className="peak-btn-danger" disabled={busy} onClick={() => revoke()}>{t.revokeAll}</button>
          </div>
        : <div className="peak-actions">
            <button type="button" disabled={busy} onClick={() => setConfirm(key)}>{t.revokeAll}</button>
          </div>)}
    </>}
  </section>
}, (a, b) => a.t === b.t && a.lang === b.lang && a.zone === b.zone && a.peakEnd === b.peakEnd &&
  a.change.busy === b.change.busy && a.change.submit === b.change.submit &&
  a.data.generation === b.data.generation && a.data.revision === b.data.revision &&
  a.data.revokeAll === b.data.revokeAll && (a.data.quota?.remaining === 0) === (b.data.quota?.remaining === 0) &&
  a.extra.serial === b.extra.serial && sameGrants(a.extra.grants, b.extra.grants) && sameGrants(a.extra.once, b.extra.once))
