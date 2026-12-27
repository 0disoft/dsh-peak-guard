export function localFormatter(locale: string, timeZone?: string) {
  return new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23', timeZone, timeZoneName: 'short',
  })
}
