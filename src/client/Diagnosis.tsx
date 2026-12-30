import { useLayoutEffect, useRef, useState } from 'react'
import { scheduleFor, metered, type DisplayRoute } from '../shared/billing.ts'
import { referenceFor, type Grant, type Selection } from '../shared/target.ts'
import { formatLocal } from '../shared/pricing.ts'
import type { Reading } from './clock.ts'
import { preferences } from './settings.ts'

type Props = {
  badge?: { kind: string, label: string, title: string, description?: string, detail?: string }
  selection: Selection
  route?: DisplayRoute
  reading: Reading | null
  t: typeof import('../../locale/en.json')
  lang: string
  grant?: Grant
  once: boolean
  locked: boolean
  external: boolean
  unsupported: boolean
}

function explain({ selection, route, reading, t, lang, grant, once }: Props) {
  const d = t.diagnosis
  if (selection.pending || !selection.current?.model) return d.pending
  if (!selection.routable) return d.unroutable
  if (referenceFor(selection.current)) return d.reference
  if (!route || route === 'reference') return d.unmatched
  if (!reading) return d.unconfirmed

  const { data, zone } = reading
  const action = data.actions[route]
  const schedule = scheduleFor(data, route)
  if (!action || !schedule) return d.unreported
  if (action === 'bypass') return d.bypass
  if (schedule.state === 'unknown') return t.expired
  if (action === 'unknown') return d.unconfirmed
  const until = (time: number) => formatLocal(time, lang, zone)
  if (action === 'deny') {
    if (grant) return (once ? t.onceAllowed : t.allowed).replace('{time}', until(grant.until))
    if (schedule.nextChange === null) return d.unconfirmed
    const reason = data.quota?.unavailable ? t.quotaError : data.quota?.remaining === 0 ? t.empty : ''
    return [t.denied.replace('{time}', until(schedule.nextChange)), reason].filter(Boolean).join(' · ')
  }
  return schedule.state === 'peak' ? d.observe : d.offPeak
}

export function Diagnosis(props: Props) {
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const { badge, selection, t, lang, locked, external, unsupported } = props
  const d = t.diagnosis
  const current = selection.current
  const prefs = preferences()
  const ref = referenceFor(current)
  const local = !prefs.enabled ? t.off : prefs.block ? t.block : t.warn
  useLayoutEffect(() => {
    if (open) dialog.current?.showModal()
  }, [open])

  return <div className="peak-exception peak-diagnosis" lang={lang}
    onKeyDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
    {badge ? <span role="status" lang={lang} data-peak-guard={badge.kind} title={badge.title} aria-label={badge.description}>
      <button type="button" aria-label={badge.label + ' · ' + d.title} aria-haspopup="dialog"
        onClick={() => setOpen(true)}>{badge.label}</button>
      {badge.detail && <span>· {badge.detail}</span>}
    </span> : <input type="button" value={t.meta.title} title={d.title} aria-label={d.title}
      aria-haspopup="dialog" onClick={() => setOpen(true)} />}
    {open && <dialog className="peak-session-report" ref={dialog} aria-label={d.title} onClose={() => setOpen(false)}>
      <div className="peak-dialog-head">
        <strong>{d.title}</strong>
      </div>
      <div aria-live="polite">
        <p className="peak-decision">{explain(props)}</p>
        {current && <div className="peak-dialog-target">{current.provider} · {current.model}</div>}
        <p className="peak-diagnosis-mode">{t.mode} · {local}</p>
        {props.route && props.route !== 'reference' && metered[props.route].timing === 'completion' &&
          <p><strong>Alibaba Cloud</strong> · {t.alibabaSchedule}</p>}
        {props.route && props.route !== 'reference' && metered[props.route].timing === 'unspecified' &&
          props.reading?.data.actions[props.route] && props.reading.data.actions[props.route] !== 'bypass' && <p>{t.planner.unspecified}</p>}
        {ref && <p>{ref.name} · {prefs.enabled && prefs[ref.id] ? d.referenceOn : t.off}</p>}
        {locked && <p>{t.lockBadge}</p>}
        {external && <p>{d.external}</p>}
        {unsupported && <p>{t.unsupported}</p>}
      </div>
      <input type="button" value={d.close} onClick={() => dialog.current?.close()} />
    </dialog>}
  </div>
}
