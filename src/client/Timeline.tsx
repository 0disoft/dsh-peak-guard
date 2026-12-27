import { references, evaluateFor, type DisplayRoute } from '../shared/billing.ts'

export const protectedRoutes = [
  { id: 'deepseek', name: 'DeepSeek', route: 'deepseek-official' },
  { id: 'alibaba', name: 'Alibaba Cloud · Flash', route: 'alibaba' },
  { id: 'commandcode', name: 'Command Code · Flash 1214', route: 'commandcode' },
] as const
export type PlannerRoute = { id: string; name: string; route: DisplayRoute }
export const routes: PlannerRoute[] = [
  ...protectedRoutes,
  ...references.map(({ id, name }) => ({ id, name, route: 'reference' as const })),
]

// Use the device's local day, including 23/25-hour days. The schedule itself
// stays anchored to Beijing. A partial day outside calendar coverage is omitted.
export function dailyPeaks(route: DisplayRoute, start: number, end: number) {
  const peaks = []
  for (let time = start; time < end;) {
    const slot = evaluateFor(route, time)
    if (slot.nextChange === null || slot.nextChange <= time) return null
    const until = Math.min(slot.nextChange, end)
    if (slot.state === 'peak') peaks.push({ time, until })
    time = until
  }
  return peaks
}

export type Day = { start: number; end: number; peaks: NonNullable<ReturnType<typeof dailyPeaks>> }

export function Track({ day, now, finish }: { day: Day; now?: number; finish?: number }) {
  const { start, end, peaks } = day
  const percent = (ms: number) => 100 * ms / (end - start) + '%'
  return <div className="peak-track" aria-hidden="true">
    {peaks.map(({ time, until }) => <span key={time} style={{ left: percent(time - start), width: percent(until - time) }} />)}
    {now !== undefined && <i style={{ left: percent(now - start) }} />}
    {now !== undefined && finish !== undefined && <b style={{
      left: percent(now - start), width: percent(Math.min(finish, end) - now),
    }} />}
  </div>
}
