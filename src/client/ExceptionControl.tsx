import { useRef, useState } from 'react'
import { approvalDurations, timedMinutes, type Change } from '../shared/target.ts'
import type { Clock } from './clock.ts'

export function ExceptionControl({ clock, target, supportsOnce, allowed, time, t }: {
  clock: Clock
  target: Omit<Change, 'minutes'>
  supportsOnce: boolean
  allowed: boolean
  time: string
  t: typeof import('../../locale/en.json')
}) {
  // Unrelated approvals can advance the global serial without rendering us.
  // Pin the version at dialog open so a stale confirmation cannot undo a revoke.
  const pinned = useRef<number>()
  const latest = () => clock.get()?.data.exceptions?.serial ?? target.serial
  function open() {
    pinned.current = latest()
    dialog.current?.showModal()
  }
  const dialog = useRef<HTMLDialogElement>(null)
  const [minutes, setMinutes] = useState<typeof approvalDurations[number]>(supportsOnce ? 'once' : timedMinutes[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function submit() {
    if (busy) return
    setBusy(true)
    setError(false)
    const ok = await clock.change({ ...target, serial: pinned.current ?? latest(), minutes: allowed ? 0 : minutes })
    setError(!ok)
    setBusy(false)
    if (ok) dialog.current?.close()
  }
  return <div className="peak-exception" onKeyDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
    <button type="button" disabled={busy} onClick={() => allowed ? void submit() : open()}>
      {allowed ? t.revoke : t.exception}
    </button>
    {allowed && error && <span role="alert">{t.changeError}</span>}
    {!allowed && <dialog ref={dialog} aria-label={t.exception}>
      <div className="peak-dialog-head">
        <strong>{t.exception}</strong>
        <div className="peak-dialog-target">{target.provider} · {target.model}</div>
      </div>
      <p className="peak-dialog-consent">{(minutes === 'once' ? t.onceConsent : t.consent).replace('{time}', time)}</p>
      <label className="peak-dialog-row">
        <span>{t.duration}</span>
        <select aria-label={t.duration} disabled={busy} value={minutes}
          onChange={e => {
            const duration = approvalDurations.find(value => String(value) === e.target.value)
            if (duration !== undefined) setMinutes(duration)
          }}>
          {supportsOnce && <option value="once">{t.onceOption}</option>}
          {timedMinutes.map(n => <option key={n} value={n}>{t.period.replace('{n}', String(n))}</option>)}
          <option value="peak">{t.untilEnd.replace('{time}', time)}</option>
        </select>
      </label>
      {error && <p className="peak-dialog-error" role="alert">{t.changeError}</p>}
      <footer>
        <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>{t.cancel}</button>
        <button type="button" disabled={busy} onClick={submit}>{minutes === 'once' ? t.onceConfirm : t.confirm}</button>
      </footer>
    </dialog>}
  </div>
}
