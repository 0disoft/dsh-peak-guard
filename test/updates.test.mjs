import test from 'node:test'
import assert from 'node:assert/strict'
import { createUpdates } from '../src/host/updates.ts'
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
