import test from 'node:test'
import assert from 'node:assert/strict'
import { planWork, evaluatePeak, formatLocal, quotaWindow, commandCodePeak } from '../dist/pricing.js'
import { readFileSync } from 'node:fs'

const bj = s => Date.parse(s + '+08:00')
for (const [hour, before, after] of [
  ['09', 'offPeak', 'peak'], ['12', 'peak', 'offPeak'],
  ['14', 'offPeak', 'peak'], ['18', 'peak', 'offPeak'],
]) {
  test('Beijing boundary ' + hour, () => {
    const time = bj('2026-12-18T' + hour + ':00')
    assert.equal(evaluatePeak(time - 1).state, before)
    assert.equal(evaluatePeak(time - 1).nextChange, time)
    for (const delta of [0, 1]) assert.equal(evaluatePeak(time + delta).state, after)
  })
}

test('Friday evening through Monday and the local date across midnight', () => {
  const next = evaluatePeak(bj('2026-12-18T18:00')).nextChange
  assert.equal(next, bj('2026-12-21T09:00'))
  assert.match(formatLocal(next, 'en', 'Asia/Seoul'), /Mon.*10:00/)
  assert.match(formatLocal(next, 'en', 'America/New_York'), /Sun.*20:00/)
  assert.match(formatLocal(bj('2026-07-06T09:00'), 'en', 'America/New_York'), /Sun.*21:00/)
})

test('holiday ranges, weekend make-up days and year boundaries', () => {
  for (const md of ['2026-02-14', '2026-05-09', '2027-01-31', '2027-10-09'])
    assert.equal(evaluatePeak(bj(md + 'T10:00')).reason, 'weekend')
  for (const [during, next] of [
    ['2026-02-16', '2026-02-24'], ['2026-10-07', '2026-10-08'],
    ['2027-02-05', '2027-02-15'], ['2027-06-09', '2027-06-10'],
    ['2027-09-15', '2027-09-16']
  ]) assert.deepEqual(evaluatePeak(bj(during + 'T15:00')), {
    state: 'offPeak', reason: 'holiday', nextChange: bj(next + 'T09:00'),
  })
  assert.equal(evaluatePeak(bj('2026-12-31T18:00')).nextChange, bj('2027-01-04T09:00'))
  assert.equal(evaluatePeak(bj('2027-12-31T18:00')).nextChange, bj('2028-01-01T00:00'))
  for (const year of [2025, 2028]) assert.deepEqual(evaluatePeak(bj(year + '-01-03T10:00')),
    { state: 'unknown', reason: 'calendar', nextChange: null })
  assert.throws(() => evaluatePeak(NaN), RangeError)
})

for (const year of [2026, 2027]) test('complete, ordered calendar ' + year, () => {
  const calendar = JSON.parse(readFileSync('data/holidays/' + year + '.json'))
  assert.equal(calendar.year, year)
  assert.match(new URL(calendar.source).hostname, /\.gov\.cn$/)
  assert.equal(calendar.ranges.length, 7)
  let previous = ''
  for (const range of calendar.ranges) {
    const [start, end] = range.split('/')
    assert.ok(previous < start && start <= end)
    previous = end
    for (const md of [start, end]) {
      const iso = year + '-' + md
      assert.equal(new Date(iso).toISOString().slice(0, 10), iso)
      assert.equal(evaluatePeak(bj(iso + 'T10:00')).reason, 'holiday')
    }
  }
  // Walk all transitions, including lunch breaks, to the next calendar year.
  let instant = bj(year + '-01-01T00:00')
  while (instant < bj((year + 1) + '-01-01T00:00')) {
    const { state, nextChange } = evaluatePeak(instant)
    assert.ok(nextChange > instant)
    assert.equal(evaluatePeak(nextChange - 1).state, state)
    assert.notEqual(evaluatePeak(nextChange).state, state)
    instant = nextChange
  }
})

test('shared Beijing slots use half-open weekday windows independently of tariff coverage', () => {
  for (const date of ['2026-12-31', '2027-02-05', '2027-12-31', '2028-01-03']) {
    for (const [from, to] of [['09', '12'], ['14', '18']]) {
      const start = bj(date + 'T' + from + ':00')
      const end = bj(date + 'T' + to + ':00')
      assert.equal(quotaWindow(start - 1), null)
      assert.deepEqual(quotaWindow(start), { start, end })
      assert.deepEqual(quotaWindow(end - 1), { start, end })
      assert.equal(quotaWindow(end), null)
      assert.equal(commandCodePeak(start).nextChange, end)
    }
  }
  assert.equal(evaluatePeak(bj('2027-02-05T09:00')).state, 'offPeak')
  assert.equal(evaluatePeak(bj('2028-01-03T09:00')).state, 'unknown')
  for (const date of ['2027-02-06', '2027-02-07', '2028-01-01']) {
    assert.equal(quotaWindow(bj(date + 'T10:00')), null)
  }
})

test('work previews count half-open intervals and search for a continuous gap', () => {
  const work = (time, minutes, route = 'deepseek-official') => planWork(route, bj('2026-12-21T' + time), minutes)
  const morning = work('11:30', 90)
  assert.equal(morning.firstPeak, morning.start)
  assert.equal(morning.overlapMinutes, 30)
  assert.equal(morning.candidate, bj('2026-12-21T12:00'))
  assert.equal(morning.end, bj('2026-12-21T13:00'))
  assert.equal(work('09:00', 180).overlapMinutes, 180)
  assert.equal(work('12:00', 120).candidate, bj('2026-12-21T12:00'))
  assert.equal(work('12:00', 121).candidate, bj('2026-12-21T18:00'))
  const both = work('08:30', 600)
  assert.equal(both.firstPeak, bj('2026-12-21T09:00'))
  assert.equal(both.overlapMinutes, 420)
  assert.equal(both.candidate, bj('2026-12-21T18:00'))
  for (const id of ['alibaba', 'alibaba-cn']) {
    const boundary = work('08:55', 5, id)
    assert.equal(boundary.firstPeak, null)
    assert.equal(boundary.overlapMinutes, 0)
    assert.equal(boundary.atStart, 'offPeak')
    assert.equal(boundary.atEnd, 'peak')
    assert.equal(boundary.timing, 'completion')
    assert.equal(boundary.candidate, bj('2026-12-21T12:00'))
    assert.equal(work('11:30', 30, id).atEnd, 'offPeak')
  }
  assert.equal(work('08:55', 5).candidate, bj('2026-12-21T08:55'))
})

test('work previews distinguish holiday rules, weekends, unsupported dates and real elapsed time', () => {
  const start = bj('2027-02-05T09:00')
  for (const id of ['deepseek-account', 'reference', 'alibaba']) assert.equal(planWork(id, start, 90).overlapMinutes, 0)
  assert.equal(planWork('reference', start, 90).timing, 'reference')
  assert.equal(planWork('commandcode', start, 90).overlapMinutes, 90)
  const sunday = planWork('deepseek-official', bj('2026-12-20T23:00'), 720)
  assert.equal(sunday.firstPeak, bj('2026-12-21T09:00'))
  assert.equal(sunday.overlapMinutes, 120)
  assert.equal(sunday.candidate, bj('2026-12-21T18:00'))
  const year = planWork('deepseek-official', bj('2027-12-31T23:00'), 90)
  assert.equal(year.atEnd, 'unknown')
  assert.equal(year.candidate, null)
  assert.equal(year.overlapMinutes, null)
  assert.equal(planWork('commandcode', bj('2028-01-03T09:00'), 30).overlapMinutes, 30)
  const dst = planWork('deepseek-official', Date.parse('2026-03-08T01:30-05:00'), 60)
  assert.match(formatLocal(dst.end, 'en', 'America/New_York'), /03:30/)
  assert.equal(dst.overlapMinutes, 0)
  assert.equal(planWork('deepseek-official', bj('2026-12-21T09:00'), 1440).candidate, bj('2026-12-25T18:00'))
  for (const minutes of [0, -1, 1.5, NaN, Infinity, 1441]) assert.throws(() => planWork('reference', start, minutes), RangeError)
  assert.throws(() => planWork('other', start, 30), RangeError)
  assert.throws(() => planWork('commandcode', NaN, 30), RangeError)
})
