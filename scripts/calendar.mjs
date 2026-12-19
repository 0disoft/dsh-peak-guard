import { readdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

function validDate(iso) {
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

export function checkCalendars() {
  const files = readdirSync('data/holidays').filter(f => f.endsWith('.json')).sort()
  assert.ok(files.length)
  const years = files.map(file => {
    assert.match(file, /^\d{4}\.json$/)
    const data = JSON.parse(readFileSync('data/holidays/' + file, 'utf8'))
    validateYear(data, Number(file.slice(0, 4)))
    return data.year
  })
  for (let i = 1; i < years.length; i++) assert.equal(years[i], years[i - 1] + 1, 'Missing calendar year')
  return years
}
