import type { useChange } from './changes.ts'

export function ChangeNotice({ change, t }: {
  change: ReturnType<typeof useChange>; t: typeof import('../../locale/en.json')
}) {
  const { notice, busy, dismiss } = change
  if (!notice) return null
  const alert = !busy && notice !== 'changeMatched'
  return <small className="peak-change-notice" role={alert ? 'alert' : 'status'}>
    {t[notice]}
    {!busy && <button type="button" onClick={dismiss}>{t.diagnosis.close}</button>}
  </small>
}
