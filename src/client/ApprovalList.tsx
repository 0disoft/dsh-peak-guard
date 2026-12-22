import { useState } from 'react'
import type { Exceptions, Grant, Snapshot } from '../shared/target.ts'
import type { Clock } from './clock.ts'

export function ApprovalList({ clock, data, extra, peakEnd, t, lang }: {
  clock: Clock; data: Snapshot; extra: Exceptions; peakEnd: number
  t: typeof import('../../locale/en.json'); lang: string
}) {
  const [confirm, setConfirm] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(false)
  const { generation, revision } = data
  const version = { generation, revision, peakEnd, serial: extra.serial }
  const key = JSON.stringify(version)
  const rows = [
    ...(extra.once ?? []).map(grant => ({ grant, kind: t.onceOption })),
    ...extra.grants.map(grant => ({ grant, kind: t.timed })),
  ].sort((a, b) => a.grant.until - b.grant.until)
  const time = new Intl.DateTimeFormat(lang, { hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  async function revoke(grant?: Grant) {
    if (busy || (!grant && confirm !== key)) return
    setBusy(true)
    setFailure(false)
    setConfirm(undefined)
    const ok = await clock.change(grant
      ? { ...version, sessionId: grant.sessionId, provider: grant.provider, model: grant.model, minutes: 0 }
      : { ...version, revokeAll: true })
    setFailure(!ok)
    setBusy(false)
  }

  return <section className="peak-group" aria-label={t.approvals}>
    <div className="peak-kv peak-list-head">
      <strong>{t.approvals}</strong>
      <span className="peak-num peak-count">{rows.length}</span>
    </div>
    {rows.length === 0 ? <small className="peak-meta">{t.noApprovals}</small> : <>
      <small>
        {data.quota?.remaining === 0 && <><strong className="peak-inline-danger">{t.paused}</strong>{' · '}</>}
        {t.revokeHint}
      </small>
      <ul className="peak-approval-list">
        {rows.map(({ grant, kind }) => <li key={grant.sessionId}>
          <div className="peak-approval-info">
            <div className="peak-approval-top">
              <span>{kind}</span>
              <time className="peak-num" dateTime={new Date(grant.until).toISOString()}>{t.expiresAt.replace('{time}', time.format(grant.until))}</time>
            </div>
            <small className="peak-meta">{grant.provider} · {grant.model}</small>
            <code className="peak-session-id">{grant.sessionId}</code>
          </div>
          <button type="button" disabled={busy} aria-label={t.revoke + ' · ' + grant.sessionId}
            onClick={() => revoke(grant)}>{t.revoke}</button>
        </li>)}
      </ul>
      {data.revokeAll === true && rows.length > 1 && (confirm === key
        ? <div className="peak-confirm-row">
            <span role="status">{t.confirmAll.replace('{n}', String(rows.length))}</span>
            <button type="button" onClick={() => setConfirm(undefined)}>{t.cancel}</button>
            <button type="button" className="peak-btn-danger" disabled={busy} onClick={() => revoke()}>{t.revokeAll}</button>
          </div>
        : <div className="peak-actions">
            <button type="button" disabled={busy} onClick={() => setConfirm(key)}>{t.revokeAll}</button>
          </div>)}
    </>}
    {failure && <small className="peak-callout" data-tone="danger" role="alert">{t.changeError}</small>}
  </section>
}
