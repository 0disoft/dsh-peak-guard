import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateYear, checkCalendars, calendarReport } from '../scripts/calendar.mjs'
import { calendarYears, evaluatePeak } from '../dist/pricing.js'

test('all calendar files are validated and bundled in order', () => {
  assert.deepEqual(calendarYears, checkCalendars())
  const year = calendarYears.at(-1) + 1
  assert.equal(evaluatePeak(Date.parse(year + '-01-01T00:00:00+08:00')).state, 'unknown')
})

test('invalid provenance, missing periods and ambiguous dates fail the build', () => {
  const sample = JSON.parse(readFileSync('data/holidays/2026.json', 'utf8'))
  const [, ...rest] = sample.ranges
  for (const change of [
    { source: 'https://www.gov.cn.example.org/notice' }, { reviewed: '2026-02-30' },
    { year: 2027 }, { ranges: rest }, { ranges: [rest[0], ...rest] },
    { ranges: ['01-03/01-01', ...rest] }, { ranges: ['01-01/02-30', ...rest] },
    { ranges: ['01-01/02-16', ...rest] }, { ranges: ['01-01/01-01/01-03', ...rest] },
  ]) assert.throws(() => validateYear({ ...sample, ...change }, 2026))
})

test('calendar report lists review dates and gaps through the next Beijing year', () => {
  const records = [{ year: 2026, reviewed: '2026-12-19' }, { year: 2028, reviewed: '2027-12-17' }]
  assert.equal(calendarReport(records, 2028),
    'Calendars reviewed: 2026 (2026-12-19), 2028 (2027-12-17) | Missing years: 2027, 2029')
})
