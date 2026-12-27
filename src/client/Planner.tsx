import { memo, useEffect, useMemo, useReducer, useState } from 'react'
import { dailyPeaks, routes, Track, type PlannerRoute } from './Timeline.tsx'
import { localFormatter } from '../shared/localTime.ts'
import type { Schedule } from '../shared/pricing.ts'
import { planWork, maxMinutes, horizonDays } from '../shared/planner.ts'

type Labels = typeof import('../../locale/en.json')
const maxInputYear = 9999
function localInput(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export const Planner = memo(function Planner({ t, lang, provider, onProvider }: {
  t: Labels; lang: string; hostZone?: string; provider: PlannerRoute; onProvider: (provider: PlannerRoute) => void
}) {
  const p = t.planner
  const [{ start, exactStart }, setStart] = useState<{ start: string; exactStart?: number }>(() => {
    const exactStart = Math.floor(Date.now() / 60000) * 60000
    return { start: localInput(new Date(exactStart)), exactStart }
  })
  const [duration, setDuration] = useState('90')
  const [previewRoute, setPreviewRoute] = useState<string>()
  const requested = previewRoute === provider.id
  // Offline, the host clock can stay null across focus changes.
  const [, refreshLocalTime] = useReducer((tick: number) => tick + 1, 0)
  useEffect(() => {
    function onVisibility() {
      if (!document.hidden) refreshLocalTime()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', refreshLocalTime)
    window.addEventListener('pageshow', refreshLocalTime)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', refreshLocalTime)
      window.removeEventListener('pageshow', refreshLocalTime)
    }
  }, [])
  // Keep the selected instant in the repeated hour of a DST fallback.
  const date = exactStart !== undefined && localInput(new Date(exactStart)) === start
    ? new Date(exactStart) : new Date(start)
  // Reject nonexistent local times normalized forward by Date during a DST gap.
  const valid = Number.isFinite(date.getTime()) && date.getFullYear() <= maxInputYear && localInput(date) === start &&
    /^\d+$/.test(duration) && Number(duration) >= 1 && Number(duration) <= maxMinutes
  // A device time-zone change can move the same local input to a different instant.
  const startMs = date.getTime()
  const result = useMemo(() => requested && valid
    ? planWork(provider.route, startMs, Number(duration)) : undefined,
  [requested, valid, provider.route, startMs, duration])
  const midnight = new Date(startMs).setHours(0, 0, 0, 0)
  const tomorrow = new Date(midnight).setHours(24)
  const day = useMemo(() => {
    const peaks = dailyPeaks(provider.route, midnight, tomorrow)
    return peaks && { start: midnight, end: tomorrow, peaks }
  }, [provider.route, midnight, tomorrow])
  function move(ms: number) {
    setStart({ start: localInput(new Date(ms)), exactStart: ms })
    setPreviewRoute(provider.id)
  }
  // Local input parsing already uses the device zone, even before a focus or host update.
  const zone = result ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined
  const time = useMemo(() => localFormatter(lang, zone).format, [lang, zone])
  const candidate = result?.candidate
  const state = (s: Schedule['state']) => s === 'peak' ? p.peak : s === 'offPeak' ? p.offPeak : t.unknown
  const at = (ms: number, s: Schedule['state']) => time(ms) + ' · ' + state(s)
  return <section className="peak-group peak-planner" aria-label={p.title}>
    <strong>{p.title}</strong>
    <div className="peak-plan-fields">
      <label className="peak-row">
        <span>{p.provider}</span>
        <select name="peak-provider" value={provider.id} onChange={e => {
          const next = routes.find(item => item.id === e.target.value)
          if (next) { onProvider(next); setPreviewRoute(undefined) }
        }}>
          {routes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="peak-row">
        <span>{p.start}</span>
        <input type="datetime-local" name="peak-start" value={start} onChange={e => {
          setStart({ start: e.target.value }); setPreviewRoute(undefined)
        }} />
      </label>
      <label className="peak-row">
        <span>{p.duration}</span>
        <input type="text" inputMode="numeric" name="peak-duration" value={duration} onChange={e => {
          setDuration(e.target.value); setPreviewRoute(undefined)
        }} />
      </label>
    </div>
    {!valid && <small role="alert">{p.invalid.replace('{max}', String(maxMinutes))}</small>}
    <div className="peak-presets" role="group" aria-label={p.duration}>
      {[30, 60, 90, 120].map(n => <button key={n} type="button"
        aria-current={duration === String(n) ? 'true' : undefined} onClick={() => {
          setDuration(String(n))
          setPreviewRoute(provider.id)
        }}>{t.period.replace('{n}', String(n))}</button>)}
      <button className="peak-primary" type="button" disabled={!valid} onClick={() => {
        if (requested) refreshLocalTime()
        else if (valid) setPreviewRoute(provider.id)
      }}>{p.preview}</button>
    </div>
    {result && <div className="peak-plan-result">
      <small>{p[result.timing]}</small>
      <div className="peak-scrub">
        <span className="peak-kv"><span>{t.ui.adjust}</span><b>{time(result.start)}</b></span>
        {day && <Track day={day} now={result.start} finish={result.end} />}
        <input type="range" min={midnight} max={tomorrow - 60000} step={60000}
          value={result.start} aria-label={t.ui.adjust} aria-valuetext={time(result.start)}
          onChange={e => move(e.currentTarget.valueAsNumber)} />
      </div>
      <div className="peak-kv"><span>{p.start}</span><strong>{at(result.start, result.atStart)}</strong></div>
      <div className="peak-kv"><span>{p.finish}</span>
        <strong className={result.timing === 'completion' && result.atEnd === 'peak' ? 'peak-inline-danger' : undefined}>
          {at(result.end, result.atEnd)}
        </strong>
      </div>
      <div className="peak-kv"><span>{p.first}</span><strong>{result.firstPeak !== null ? time(result.firstPeak)
        : result.overlapMinutes === null ? t.unknown : p.none}</strong></div>
      <div className="peak-kv" role="status"><span>{p.overlap}</span><strong>{result.overlapMinutes ?? t.unknown}</strong></div>
      <div className="peak-kv"><span>{p.candidate}</span><strong data-fit={result.candidate !== null}>{result.candidate !== null ? time(result.candidate)
        : p.noFit.replace('{days}', String(horizonDays))}</strong></div>
      {candidate != null && candidate > result.start && new Date(candidate).getFullYear() <= maxInputYear &&
        <button type="button" className="peak-use" onClick={() => move(candidate)}>{t.ui.use}</button>}
    </div>}
  </section>
})
