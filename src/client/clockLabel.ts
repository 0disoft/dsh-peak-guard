// All composers in this window share the clock's current time zone.
let cached: { lang: string; zone?: string; formatter: Intl.DateTimeFormat } | undefined
export function formatEnd(end: number, lang: string, zone?: string) {
  if (!cached || cached.lang !== lang || cached.zone !== zone) {
    const formatter = new Intl.DateTimeFormat(lang, {
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone,
    })
    cached = { lang, zone, formatter }
  }
  return cached.formatter.format(end)
}
