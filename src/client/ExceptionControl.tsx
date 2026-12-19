import { useRef, useState } from 'react'
import type { Change } from '../shared/target.ts'
import type { Clock } from './clock.ts'

export function ExceptionControl({ clock, target, allowed, time, t }: {
  clock: Clock
  target: Omit<Change, 'minutes'>
  allowed: boolean
  time: string
  t: typeof import('../../locale/en.json')
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [minutes, setMinutes] = useState<Change['minutes']>(5)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function submit() {
    if (busy) return
    setBusy(true)
    setError(false)
    const ok = await clock.change({ ...target, minutes: allowed ? 0 : minutes })
    setError(!ok)
    setBusy(false)
    if (ok) dialog.current?.close()
  }
  return <div className="peak-exception" onKeyDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
    <button type="button" disabled={busy} onClick={() => allowed ? void submit() : dialog.current?.showModal()}>
      {allowed ? t.revoke : t.exception}
    </button>
    {allowed && error && <span role="alert">{t.changeError}</span>}
    {!allowed && <dialog ref={dialog} aria-label={t.exception}>
      <strong>{t.exception}</strong>
      <p>{target.provider} · {target.model}</p>
      <p>{t.consent.replace('{time}', time)}</p>
      <select aria-label={t.duration} disabled={busy} value={minutes}
        onChange={e => setMinutes(e.target.value === 'peak' ? 'peak' : Number(e.target.value) as 5 | 15 | 30)}>
        {[5, 15, 30].map(n => <option key={n} value={n}>{t.period.replace('{n}', String(n))}</option>)}
        <option value="peak">{t.untilEnd.replace('{time}', time)}</option>
      </select>
      {error && <p role="alert">{t.changeError}</p>}
      <footer>
        <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>{t.cancel}</button>
        <button type="button" disabled={busy} onClick={submit}>{t.confirm}</button>
      </footer>
    </dialog>}
  </div>
}
