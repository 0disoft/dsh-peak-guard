import { readdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

export function validDate(iso) {
  assert.match(iso, /^\d{4}-\d{2}-\d{2}$/)
  const date = new Date(iso)
  assert.ok(Number.isFinite(date.valueOf()) && date.toISOString().startsWith(iso), 'Invalid date ' + iso)
}

// Seven national holiday periods. Order matters, including Dragon Boat and Mid-Autumn.
export function validateYear({ year, ranges, source, reviewed }, expected) {
  assert.equal(year, expected, 'Calendar year mismatch')
  const url = new URL(source)
  assert.ok(url.protocol === 'https:' && url.hostname.endsWith('.gov.cn') &&
    url.pathname.length > 1 && !url.username && !url.password, 'Expected government notice URL')
  validDate(reviewed)
  assert.equal(ranges.length, 7, 'Expected seven holiday periods')
  let last = ''
  const months = [[1], [1,2], [4], [4,5], [5,6], [9,10], [10]]
  for (const [index, range] of ranges.entries()) {
    assert.match(range, /^\d\d-\d\d\/\d\d-\d\d$/)
    const [start, end] = range.split('/')
    for (const md of [start, end]) validDate(year + '-' + md)
    assert.ok(start > last && end >= start, 'Reversed, overlapping or duplicate period ' + range)
    assert.ok(months[index].includes(Number(start.slice(0, 2))), 'Unexpected holiday month ' + range)
    last = end
  }
}

export function calendarReport(records, currentYear) {
  const present = new Set(records.map(row => row.year))
  const missing = []
  const first = Math.min(currentYear, ...present)
  const last = Math.max(currentYear + 1, ...present)
  for (let year = first; year <= last; year++) if (!present.has(year)) missing.push(year)
  const reviewed = records.map(row => row.year + ' (' + row.reviewed + ')').join(', ')
  return 'Calendars reviewed: ' + reviewed + ' | Missing years: ' + (missing.join(', ') || 'none')
}

export function checkCalendars(report) {
  const files = readdirSync('data/holidays').filter(f => f.endsWith('.json')).sort()
  assert.ok(files.length)
  const records = files.map(file => {
    assert.match(file, /^\d{4}\.json$/)
    const data = JSON.parse(readFileSync('data/holidays/' + file, 'utf8'))
    validateYear(data, Number(file.slice(0, 4)))
    return data
  })
  const years = records.map(row => row.year)
  const currentYear = new Date(Date.now() + 8 * 3600000).getUTCFullYear()
  report?.(calendarReport(records, currentYear))
  for (let i = 1; i < years.length; i++) assert.equal(years[i], years[i - 1] + 1, 'Missing calendar year ' + (years[i - 1] + 1))
  return years
}
