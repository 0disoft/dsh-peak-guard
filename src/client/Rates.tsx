import { memo, useEffect, useMemo, useReducer } from 'react'
import { calendarYears, evaluatePeak, weekdayPeak, type Schedule } from '../shared/pricing.ts'
import { dailyPeaks, protectedRoutes, Track, type Day, type PlannerRoute } from './Timeline.tsx'
import { localFormatter } from '../shared/localTime.ts'
import type { Reading } from './clock.ts'

type Labels = typeof import('../../locale/en.json')

function DaySchedule({ now, day, format }: { now?: number; day: Day; format: Intl.DateTimeFormat }) {
  const { end, peaks } = day
  if (!peaks.length) return <span>—</span>
  const ranges = peaks.map(({ time, until }) => format.format(time) + '–' + (until === end ? '24:00' : format.format(until)))
  return <div className="peak-day">
    <Track day={day} now={now} />
    <div className="peak-ranges">
      {ranges.map((range, i) => <span key={i}>{range}</span>)}
    </div>
  </div>
}

function Transition({ schedule, rows, t, full, calendar }: {
  schedule: Schedule; rows: number; t: Labels; full: Intl.DateTimeFormat; calendar?: boolean
}) {
  const { state, nextChange } = schedule
  if (nextChange === null) return <td rowSpan={rows}>—</td>
  const expired = calendar && evaluatePeak(nextChange).state === 'unknown'
  return <td rowSpan={rows} className="peak-transition">
    <small>{state === 'peak' ? t.end : expired ? t.expiry : t.start}</small>
    <time dateTime={new Date(nextChange).toISOString()}>{full.format(nextChange)}</time>
  </td>
}

export const Rates = memo(function Rates({ reading, t, lang, onPlan }: {
  reading: Reading | null; t: Labels; lang: string; onPlan: (provider: PlannerRoute) => void
}) {
  const now = reading?.time ?? Date.now()
  const official = reading?.data ?? evaluatePeak(now)
  const cc = reading?.data.commandcode ?? weekdayPeak(now)
  const [refresh, tick] = useReducer((n: number) => n + 1, 0)
  // Weekend and holiday labels can change before the next price transition.
  const offset = 8 * 3600000
  const beijing = new Date(now + offset)
  const year = beijing.getUTCFullYear()
  const boundary = Math.min(official.nextChange ?? Infinity, cc.nextChange ?? Infinity,
    new Date(now).setHours(24, 0, 0, 0), beijing.setUTCHours(24, 0, 0, 0) - offset)
  useEffect(() => {
    if (reading) return
    let timer: number | undefined
    function sync() {
      if (document.hidden) window.clearTimeout(timer)
      else tick()
    }
    if (!document.hidden && Number.isFinite(boundary)) {
      timer = window.setTimeout(tick, Math.max(1, boundary - Date.now()))
    }
    window.addEventListener('focus', tick)
    window.addEventListener('pageshow', tick)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', tick)
      window.removeEventListener('pageshow', tick)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [reading, boundary, refresh])
  const start = new Date(now).setHours(0, 0, 0, 0)
  const end = new Date(start).setHours(24)
  const [china, weekday] = useMemo(() => [
    { start, end, peaks: dailyPeaks('deepseek-official', start, end) ?? [] },
    { start, end, peaks: dailyPeaks('commandcode', start, end) ?? [] },
  ], [start, end])
  // After a weekday holiday both routes can share tomorrow's boundary but
  // still have different peak periods in today's local day.
  const same = cc.state === official.state && cc.nextChange === official.nextChange &&
    china.peaks.length === weekday.peaks.length && china.peaks.every(({ time, until }, i) =>
      time === weekday.peaks[i].time && until === weekday.peaks[i].until)
  const zone = reading?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const [full, format] = useMemo(() => [
    localFormatter(lang, zone),
    new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone }),
  ], [lang, zone])
  const shared = { t, full }
  const common = <DaySchedule now={reading?.time} day={china} format={format} />
  const weekdays = same ? common : <DaySchedule now={reading?.time} day={weekday} format={format} />
  const names = 'DeepSeek · Alibaba Cloud'
  return <div className="peak-rate-wrap">
    {!reading && <strong role="status">{t.diagnosis.preview}</strong>}
    <table className="peak-rates" aria-label={t.ui.rates}>
      <thead><tr>
        <th scope="col">{t.planner.provider}</th><th scope="col">{t.ui.price}</th>
        <th scope="col">{t.ui.next}</th><th scope="col">{t.todayPeak}</th>
      </tr></thead>
      <tbody>{protectedRoutes.map((provider, i) => {
        const { id } = provider
        const isCC = id === 'commandcode'
        const schedule = isCC ? cc : official
        const { state, reason } = schedule
        return <tr key={id} data-state={state}>
          <th scope="row"><button type="button" title={t.ui.withProvider}
            aria-label={provider.name + ' · ' + t.ui.withProvider} onClick={() => onPlan(provider)}>
            {provider.name.split(' · ')[0]}<span aria-hidden="true"> →</span>
          </button></th>
          <td><strong>{t[state]}</strong>
            {(reason === 'holiday' || reason === 'weekend') && <small>{t[reason]}</small>}
          </td>
          {i === 0 && <Transition {...shared} schedule={official} rows={same ? protectedRoutes.length : protectedRoutes.length - 1} calendar />}
          {isCC && !same && <Transition {...shared} schedule={cc} rows={1} />}
          <td>{state === 'unknown' ? '—' : isCC ? weekdays : common}</td>
        </tr>
      })}</tbody>
    </table>
    <div className="peak-mobile-day">
      <b>{t.todayPeak}</b>
      {official.state !== 'unknown' && china.peaks.length > 0 && <>
        {!same && <small>{names}</small>}{common}
      </>}
      {!same && weekday.peaks.length > 0 && <><small>Command Code</small>{weekdays}</>}
      {!china.peaks.length && !weekday.peaks.length && (official.state === 'unknown' ? t.unknown : t.planner.none)}
    </div>
    {reading && !reading.data.commandcode && <small>Command Code · {t.diagnosis.unreported}</small>}
    {official.state === 'unknown' ? <p className="peak-callout" data-tone="danger" role="status">{names} · {t.expired}</p>
      : !calendarYears.includes(year + 1) && <p className="peak-callout" data-tone="warn" role="status">{names} · {t.missing.replace('{year}', String(year + 1))}</p>}
    <div className="peak-conditions">
      <small><b>Alibaba Cloud</b><span>{t.alibabaSchedule}</span></small>
      <small><b>Command Code</b><span>{t.commandCodeSchedule}</span></small>
    </div>
    <small className="peak-meta">{t.coverage.replace('{years}', calendarYears.join(', '))}</small>
  </div>
}, (a, b) => {
  if (a.lang !== b.lang || a.t !== b.t || a.onPlan !== b.onPlan) return false
  if (!a.reading || !b.reading) return a.reading === b.reading
  // Verified price boundaries fall on whole minutes. Changes to approvals
  // and quota between ticks do not change the schedule or the minute marker.
  return a.reading.zone === b.reading.zone &&
    !!a.reading.data.commandcode === !!b.reading.data.commandcode &&
    Math.floor(a.reading.time / 60000) === Math.floor(b.reading.time / 60000)
})
