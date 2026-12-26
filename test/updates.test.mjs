import test from 'node:test'
import assert from 'node:assert/strict'
import { createUpdates } from '../src/host/updates.ts'
import { metered } from '../src/shared/catalog.ts'
import { cursor, merge } from '../src/shared/updates.ts'

const start = Date.parse('2026-12-21T01:00Z')
const end = Date.parse('2026-12-21T04:00Z')
const target = i => ({
  sessionId: 'session-' + String(i).padStart(3, '0'),
  provider: 'deepseek-official', model: 'deepseek-flash', until: end,
})

function snapshot(step, grants, serial) {
  const issuedAt = start + 2000 * step
  return {
    protocol: 1, generation: '832bc616-7413-49e3-ba4d-906edaf6b9a1', revision: 1,
    mode: 'enforce', issuedAt, scope: 'profile', state: 'peak', reason: 'window',
    nextChange: end, validUntil: issuedAt + 60000,
    actions: { 'deepseek-official': 'deny', 'deepseek-account': 'deny' },
    quota: { serial: step, next: 100, limit: 100, remaining: 100 - step },
    exceptions: { version: 1, serial, grants: [...grants], once: [] },
  }
}

for (const count of [1, 20, 100]) test('wire comparison for ' + count + ' sessions', t => {
  let full = 0, incremental = 0
  for (let run = 0; run < 5; run++) {
    const encode = createUpdates()
    const active = Array.from({ length: count }, (_, i) => target(i))
    let previous
    for (let i = 0; i < 30; i++) {
      if (i && i % 5 === 0) active[0] = { ...active[0], until: end - i * 60000 }
      const data = snapshot(i, active, Math.floor(i / 5))
      // Protocol 1.3 sent this full JSON body before the optional sequence field.
      full += Buffer.byteLength(JSON.stringify(data))
      const raw = encode(data, cursor(previous))
      incremental += Buffer.byteLength(raw)
      const response = JSON.parse(raw)
      previous = response.delta ? merge(previous, response) : response
      assert.deepEqual(previous, data)
    }
  }
  t.diagnostic(JSON.stringify({ count, full, incremental, savedPercent: Math.round(100 * (1 - incremental / full)) }))
  assert.ok(incremental < full * 0.75)
})

test('a shadow mismatch turns off partial responses without dropping grants', () => {
  const encode = createUpdates()
  const a = target(0), b = target(1)
  const first = JSON.parse(encode(snapshot(0, [a, b], 1)))
  const fallback = JSON.parse(encode(snapshot(1, [b, a], 2), cursor(first)))
  assert.deepEqual(fallback, snapshot(1, [b, a], 2))
  assert.equal(encode(snapshot(2, [b, a], 2), cursor(first)), JSON.stringify(snapshot(2, [b, a], 2)))
})

test('three windows share two revisions of grants without reusing incompatible or guest state', () => {
  const encode = createUpdates()
  const providers = Object.keys(metered)
  const grants = Array.from({ length: 100 }, (_, i) => {
    const provider = providers[i % providers.length]
    return Object.freeze({ ...target(i), provider, model: metered[provider].models?.[0] ?? 'deepseek-flash' })
  })
  function view(step) {
    const data = snapshot(step, grants, step)
    data.exceptions.once = data.exceptions.grants.splice(50)
    data.actions = Object.fromEntries(providers.map(id => [id, 'deny']))
    return data
  }
  const first = JSON.parse(encode(view(0)))
  grants[51] = Object.freeze({ ...grants[51], model: 'deepseek-v4.1-flash' })
  let second
  for (let i = 0; i < 3; i++) {
    const data = view(1)
    const patch = JSON.parse(encode(data, cursor(first)))
    assert.equal(patch.delta, 1)
    second = merge(first, patch)
    assert.deepEqual(second, data)
  }
  const guest = view(1)
  delete guest.exceptions
  delete guest.quota
  assert.deepEqual(JSON.parse(encode(guest, cursor(second))), guest)
  grants.splice(55, 1)
  const third = view(2)
  assert.deepEqual(merge(second, JSON.parse(encode(third, cursor(second)))), third)
  assert.equal(JSON.parse(encode(view(2), cursor(first))).delta, undefined)
  const changed = view(2)
  changed.actions.commandcode = 'allow'
  assert.deepEqual(JSON.parse(encode(changed, cursor(third))), changed)
})

test('large shadow comparisons reject changed order, list membership and untracked metadata', () => {
  const grants = Array.from({ length: 100 }, (_, i) => Object.freeze(target(i)))
  for (const breakProjection of [
    data => data.exceptions.grants.reverse(),
    data => data.exceptions.once.push(data.exceptions.grants.pop()),
    data => { data.scope = 'other' },
  ]) {
    const encode = createUpdates()
    const first = JSON.parse(encode(snapshot(0, grants, 1)))
    const next = snapshot(0, grants, 1)
    breakProjection(next)
    const result = JSON.parse(encode(next, cursor(first)))
    assert.equal(result.sequence, undefined)
    assert.deepEqual(result, next)
    assert.equal(JSON.parse(encode(snapshot(1, grants, 2), cursor(first))).sequence, undefined)
  }
})
