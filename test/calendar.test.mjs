import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateYear, checkCalendars } from '../scripts/calendar.mjs'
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
