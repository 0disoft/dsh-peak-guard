import { useEffect, useMemo, useReducer, useState } from 'react'
import { references, type DisplayRoute } from '../shared/billing.ts'
import { formatLocal, type Schedule } from '../shared/pricing.ts'
import { planWork, maxMinutes, horizonDays } from '../shared/planner.ts'

type Labels = typeof import('../../locale/en.json')
const routes: { id: string; name: string; route: DisplayRoute }[] = [
  { id: 'deepseek', name: 'DeepSeek', route: 'deepseek-official' },
  { id: 'commandcode', name: 'Command Code · Flash 1214', route: 'commandcode' },
  { id: 'alibaba', name: 'Alibaba Cloud · Flash', route: 'alibaba' },
  ...references.map(({ id, name }) => ({ id, name, route: 'reference' as const })),
]

function localInput(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function Planner({ t, lang }: { t: Labels; lang: string }) {
  const p = t.planner
  const [provider, setProvider] = useState(routes[0])
  const [start, setStart] = useState(() => localInput(new Date(Date.now())))
  const [duration, setDuration] = useState('90')
  const [requested, setRequested] = useState(false)
  // Offline, the host clock can stay null across focus changes.
  const [, refreshLocalTime] = useReducer((tick: number) => tick + 1, 0)
  useEffect(() => {
    window.addEventListener('focus', refreshLocalTime)
    window.addEventListener('pageshow', refreshLocalTime)
    return () => {
      window.removeEventListener('focus', refreshLocalTime)
      window.removeEventListener('pageshow', refreshLocalTime)
    }
  }, [])
  const date = new Date(start)
  // Reject nonexistent local times normalized forward by Date during a DST gap.
  const valid = Number.isFinite(date.getTime()) && date.getFullYear() <= 9999 && localInput(date) === start &&
    /^\d+$/.test(duration) && Number(duration) >= 1 && Number(duration) <= maxMinutes
  // A device time-zone change can move the same local input to a different instant.
  const startMs = date.getTime()
  const result = useMemo(() => requested && valid
    ? planWork(provider.route, startMs, Number(duration)) : undefined,
  [requested, valid, provider.route, startMs, duration])
  const time = (ms: number) => formatLocal(ms, lang)
  const state = (s: Schedule['state']) => s === 'peak' ? p.peak : s === 'offPeak' ? p.offPeak : t.unknown
  const at = (ms: number, s: Schedule['state']) => time(ms) + ' · ' + state(s)
  return <section className="peak-group peak-planner" aria-label={p.title}>
    <strong>{p.title}</strong>
    <div className="peak-plan-fields">
      <label className="peak-row">
        <span>{p.provider}</span>
        <select name="peak-provider" value={provider.id} onChange={e => {
          const next = routes.find(item => item.id === e.target.value)
          if (next) { setProvider(next); setRequested(false) }
        }}>
          {routes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="peak-row">
        <span>{p.start}</span>
        <input type="datetime-local" name="peak-start" value={start} onChange={e => {
          setStart(e.target.value); setRequested(false)
        }} />
      </label>
      <label className="peak-row">
        <span>{p.duration}</span>
        <input type="text" inputMode="numeric" name="peak-duration" value={duration} onChange={e => {
          setDuration(e.target.value); setRequested(false)
        }} />
      </label>
    </div>
    {!valid && <small role="alert">{p.invalid.replace('{max}', String(maxMinutes))}</small>}
    <button className="peak-primary" type="button" disabled={!valid} onClick={() => {
      if (requested) refreshLocalTime()
      else if (valid) setRequested(true)
    }}>{p.preview}</button>
    {result && <div className="peak-plan-result" aria-live="polite">
      <small>{p[result.timing]}</small>
      <div className="peak-kv"><span>{p.start}</span><strong>{at(result.start, result.atStart)}</strong></div>
      <div className="peak-kv"><span>{p.finish}</span>
        <strong className={result.timing === 'completion' && result.atEnd === 'peak' ? 'peak-inline-danger' : undefined}>
          {at(result.end, result.atEnd)}
        </strong>
      </div>
      <div className="peak-kv"><span>{p.first}</span><strong>{result.firstPeak !== null ? time(result.firstPeak)
        : result.overlapMinutes === null ? t.unknown : p.none}</strong></div>
      <div className="peak-kv"><span>{p.overlap}</span><strong>{result.overlapMinutes ?? t.unknown}</strong></div>
      <div className="peak-kv"><span>{p.candidate}</span><strong data-fit={result.candidate !== null}>{result.candidate !== null ? time(result.candidate)
        : p.noFit.replace('{days}', String(horizonDays))}</strong></div>
    </div>}
  </section>
}
