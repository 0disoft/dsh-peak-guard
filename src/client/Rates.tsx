import { useEffect, useReducer } from 'react'
import { calendarYears, evaluatePeak, weekdayPeak, formatLocal, type Schedule } from '../shared/pricing.ts'
import type { Reading } from './clock.ts'

type Labels = typeof import('../../locale/en.json')

function RateRow({ names, schedule, t, lang, zone, calendar }: {
  names: string; calendar?: boolean; schedule: Schedule; t: Labels; lang: string; zone?: string
}) {
  const { state, reason, nextChange } = schedule
  const expiry = calendar && nextChange !== null && evaluatePeak(nextChange).state === 'unknown' && state !== 'peak'
  const label = state === 'peak' ? t.end : expiry ? t.expiry : t.start
  return <div className="peak-rate" data-state={state}>
    <div className="peak-rate-main">
      <strong>{names}</strong>
      <strong>{t[state]}</strong>
      {(reason === 'holiday' || reason === 'weekend') && <span className="peak-reason">{t[reason]}</span>}
    </div>
    {nextChange !== null && <div className="peak-kv">
      <span>{label}</span>
      <time className="peak-num" dateTime={new Date(nextChange).toISOString()}>{formatLocal(nextChange, lang, zone)}</time>
    </div>}
  </div>
}

export function Rates({ reading, t, lang }: { reading: Reading | null; t: Labels; lang: string }) {
  const now = reading?.time ?? Date.now()
  const official = reading?.data ?? evaluatePeak(now)
  const cc = reading?.data.commandcode ?? weekdayPeak(now)
  const [, tick] = useReducer((n: number) => n + 1, 0)
  const boundary = Math.min(official.nextChange ?? Infinity, cc.nextChange ?? Infinity)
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
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [reading, boundary])
  const same = cc.state === official.state && cc.nextChange === official.nextChange
  const year = new Date(now + 8 * 3600000).getUTCFullYear()
  const shared = { t, lang, zone: reading?.zone }
  const names = 'DeepSeek · Alibaba Cloud'
  const command = 'Command Code · DeepSeek V4.1 Flash 1214'
  return <div className="peak-rate-wrap">
    {!reading && <strong role="status">{t.diagnosis.unconfirmed} · {t.diagnosis.preview}</strong>}
    <div className="peak-group" aria-live="polite">
      <RateRow {...shared} calendar schedule={official} names={same ? names + ' · ' + command : names} />
      {!same && <RateRow {...shared} schedule={cc} names={command} />}
    </div>
    {reading && !reading.data.commandcode && <small>Command Code · {t.diagnosis.unreported}</small>}
    {official.state === 'unknown' ? <p className="peak-callout" data-tone="danger" role="status">{names} · {t.expired}</p>
      : !calendarYears.includes(year + 1) && <p className="peak-callout" data-tone="warn" role="status">{names} · {t.missing.replace('{year}', String(year + 1))}</p>}
    <small>{t.alibabaSchedule}</small>
    <small>Command Code · {t.commandCodeSchedule}</small>
    <small className="peak-meta">{t.coverage.replace('{years}', calendarYears.join(', '))}</small>
  </div>
}
