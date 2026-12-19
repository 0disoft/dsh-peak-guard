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

  return <section style={{ display: 'grid', gap: 8, minWidth: 0 }} aria-label={t.approvals}>
    <strong>{t.approvals} · {rows.length}</strong>
    {rows.length === 0 ? <small>{t.noApprovals}</small> : <>
      <small>{data.quota?.remaining === 0 ? t.paused + ' · ' : ''}{t.revokeHint}</small>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 260, overflowY: 'auto' }}>
        {rows.map(({ grant, kind }) => <li key={grant.sessionId}
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            <div>{kind} · <time dateTime={new Date(grant.until).toISOString()}>{t.expiresAt.replace('{time}', time.format(grant.until))}</time></div>
            <small>{grant.provider} · {grant.model}</small>
            <div><code style={{ whiteSpace: 'normal' }}>{grant.sessionId}</code></div>
          </div>
          <button type="button" disabled={busy} aria-label={t.revoke + ' · ' + grant.sessionId}
            onClick={() => revoke(grant)}>{t.revoke}</button>
        </li>)}
      </ul>
      {data.revokeAll === true && rows.length > 1 && (confirm === key
        ? <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <span role="status">{t.confirmAll.replace('{n}', String(rows.length))}</span>
            <button type="button" onClick={() => setConfirm(undefined)}>{t.cancel}</button>
            <button type="button" disabled={busy} onClick={() => revoke()}>{t.revokeAll}</button>
          </div>
        : <button type="button" disabled={busy} onClick={() => setConfirm(key)}>{t.revokeAll}</button>)}
    </>}
    {failure && <small role="alert">{t.changeError}</small>}
  </section>
}
