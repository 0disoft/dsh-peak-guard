import { useEffect, useMemo, useReducer } from 'react'
import { calendarYears, evaluatePeak, weekdayPeak, formatLocal, type Schedule } from '../shared/pricing.ts'
import { evaluateFor, type DisplayRoute } from '../shared/billing.ts'
import type { Reading } from './clock.ts'

type Labels = typeof import('../../locale/en.json')

// Use the device's local day, including 23/25-hour days. The schedule itself
// stays anchored to Beijing. A partial day outside calendar coverage is omitted.
function dailyPeaks(route: DisplayRoute, start: number, end: number) {
  const peaks = []
  for (let time = start; time < end;) {
    const slot = evaluateFor(route, time)
    if (!slot.nextChange || slot.nextChange <= time) return []
    const until = Math.min(slot.nextChange, end)
    if (slot.state === 'peak') peaks.push({ time, until })
    time = until
  }
  return peaks
}

type Day = { start: number; end: number; peaks: ReturnType<typeof dailyPeaks> }

function DaySchedule({ now, day, lang, t }: { now?: number; day: Day; lang: string; t: Labels }) {
  const { start, end, peaks } = day
  if (!peaks.length) return null
  const percent = (ms: number) => 100 * ms / (end - start) + '%'
  const format = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const ranges = peaks.map(({ time, until }) => format.format(time) + '–' + (until === end ? '24:00' : format.format(until)))
  return <div className="peak-day">
    <div className="peak-track" aria-hidden="true">
      {peaks.map(({ time, until }) => <span key={time} style={{ left: percent(time - start), width: percent(until - time) }} />)}
      {now !== undefined && <i style={{ left: percent(now - start) }} title={format.format(now)} />}
    </div>
    <div className="peak-ranges">
      <span>{t.todayPeak}</span>
      {ranges.map((range, i) => <span key={i}>{range}</span>)}
    </div>
  </div>
}

function RateRow({ names, schedule, t, lang, zone, calendar, now, day }: {
  now?: number; day: Day
  names: string; calendar?: boolean; schedule: Schedule; t: Labels; lang: string; zone?: string
}) {
  const { state, reason, nextChange } = schedule
  const expiry = calendar && nextChange !== null && evaluatePeak(nextChange).state === 'unknown' && state !== 'peak'
  const label = state === 'peak' ? t.end : expiry ? t.expiry : t.start
  return <div className="peak-rate" data-state={state}>
    <div className="peak-rate-main">
      <strong>{t[state]}</strong>
      {(reason === 'holiday' || reason === 'weekend') && <span className="peak-reason">{t[reason]}</span>}
      {nextChange !== null && <div className="peak-transition">
        <span>{label}</span>
        <time className="peak-num" dateTime={new Date(nextChange).toISOString()}>{formatLocal(nextChange, lang, zone)}</time>
      </div>}
    </div>
    <span className="peak-providers">{names}</span>
    {state !== 'unknown' && <DaySchedule now={now} day={day} lang={lang} t={t} />}
  </div>
}

export function Rates({ reading, t, lang }: { reading: Reading | null; t: Labels; lang: string }) {
  const now = reading?.time ?? Date.now()
  const official = reading?.data ?? evaluatePeak(now)
  const cc = reading?.data.commandcode ?? weekdayPeak(now)
  const [refresh, tick] = useReducer((n: number) => n + 1, 0)
  const boundary = Math.min(official.nextChange ?? Infinity, cc.nextChange ?? Infinity, new Date(now).setHours(24, 0, 0, 0))
  useEffect(() => {
    if (reading) return
    let timer: number | undefined
    function sync() {
      window.clearTimeout(timer)
      if (!document.hidden && Number.isFinite(boundary)) {
        timer = window.setTimeout(tick, Math.max(1, boundary - Date.now()))
      }
    }
    sync()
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
    { start, end, peaks: dailyPeaks('deepseek-official', start, end) },
    { start, end, peaks: dailyPeaks('commandcode', start, end) },
  ], [start, end])
  // After a weekday holiday both routes can share tomorrow's boundary but
  // still have different peak periods in today's local day.
  const same = cc.state === official.state && cc.nextChange === official.nextChange &&
    china.peaks.length === weekday.peaks.length && china.peaks.every(({ time, until }, i) =>
      time === weekday.peaks[i].time && until === weekday.peaks[i].until)
  const year = new Date(now + 8 * 3600000).getUTCFullYear()
  const shared = { now: reading?.time, t, lang, zone: reading?.zone }
  const names = 'DeepSeek · Alibaba Cloud'
  const command = 'Command Code'
  return <div className="peak-rate-wrap">
    {!reading && <strong role="status">{t.diagnosis.unconfirmed} · {t.diagnosis.preview}</strong>}
    <div className="peak-rates" aria-live="polite">
      <RateRow {...shared} calendar day={china} schedule={official} names={same ? names + ' · ' + command : names} />
      {!same && <RateRow {...shared} day={weekday} schedule={cc} names={command} />}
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
}
