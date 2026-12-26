import { useRef, useState } from 'react'
import { metered } from '../shared/billing.ts'
import { approvalDurations, timedMinutes, type Change } from '../shared/target.ts'
import type { useChange } from './changes.ts'
import type { Clock } from './clock.ts'

export function ExceptionControl({ clock, change, target, supportsOnce, allowed, time, t, lang }: {
  clock: Clock
  change: ReturnType<typeof useChange>
  target: Omit<Change, 'minutes'>
  supportsOnce: boolean
  allowed: boolean
  time: string
  lang: string
  t: typeof import('../../locale/en.json')
}) {
  // Unrelated approvals can advance the global serial without rendering us.
  // Pin the version at dialog open so a stale confirmation cannot undo a revoke.
  const pinned = useRef<number>()
  const latest = () => clock.get()?.data.exceptions?.serial ?? target.serial
  function open() {
    change.dismiss()
    pinned.current = latest()
    dialog.current?.showModal()
  }
  const dialog = useRef<HTMLDialogElement>(null)
  const [minutes, setMinutes] = useState<typeof approvalDurations[number]>(supportsOnce ? 'once' : timedMinutes[0])
  const { busy } = change
  async function submit() {
    if (busy) return
    await change.submit({ ...target, serial: allowed ? latest() : pinned.current ?? latest(), minutes: allowed ? 0 : minutes })
    dialog.current?.close()
  }
  return <div className="peak-exception" lang={lang} onKeyDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
    <button type="button" disabled={busy} onClick={() => allowed ? void submit() : open()}>
      {allowed ? t.revoke : t.exception}
    </button>
    {!allowed && <dialog ref={dialog} aria-label={t.exception}>
      <div className="peak-dialog-head">
        <strong>{t.exception}</strong>
        <div className="peak-dialog-target">{target.provider} · {target.model}</div>
      </div>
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
      <p className="peak-dialog-consent">{(minutes === 'once' ? t.onceConsent : t.consent).replace('{time}', time)}</p>
      <p className="peak-dialog-consent">{t.planner[metered[target.provider].timing]}</p>
      <footer>
        <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>{t.cancel}</button>
        <button type="button" disabled={busy} onClick={submit}>{minutes === 'once' ? t.onceConfirm : t.confirm}</button>
      </footer>
    </dialog>}
  </div>
}
