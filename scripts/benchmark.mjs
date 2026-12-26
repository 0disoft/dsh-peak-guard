import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { metered } from '../src/shared/catalog.ts'
import { cursor, merge } from '../src/shared/updates.ts'

// Bundle both versions identically, including their own merge implementation.
async function load(file, ref) {
  const source = path => ref ? execFileSync('git', ['show', ref + ':' + path], { encoding: 'utf8' }) : readFileSync(path, 'utf8')
  const result = await build({
    stdin: { contents: source('src/host/' + file + '.ts'), resolveDir: resolve('src/host'), loader: 'ts' },
    plugins: ref ? [{ name: 'baseline', setup(b) {
      b.onLoad({ filter: /updates\.ts$/ }, () => ({ contents: source('src/shared/updates.ts'), loader: 'ts' }))
    } }] : [],
    platform: 'node', format: 'esm', bundle: true, write: false,
  })
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'))
}
const variants = { current: (await load('updates')).createUpdates }
if (process.argv.includes('--compare')) variants.baseline = (await load('updates', '405eb47')).createUpdates
const start = Date.parse('2026-12-21T01:00Z')
const end = start + 10800000
const ids = Object.keys(metered)
const makeGrant = i => {
  const provider = ids[i % ids.length]
  return Object.freeze({ sessionId: 'session-' + i, provider, model: metered[provider].models?.[0] ?? 'deepseek-flash', until: end })
}
function snapshot(grants, step, serial) {
  const issuedAt = start + step * 2000
  const schedule = { state: 'peak', reason: 'window', nextChange: end }
  return {
    protocol: 1, generation: '832bc616-7413-49e3-ba4d-906edaf6b9a1', revision: 1,
    mode: 'enforce', issuedAt, scope: 'profile', ...schedule, commandcode: { ...schedule }, validUntil: issuedAt + 60000,
    actions: Object.fromEntries(ids.map(id => [id, 'deny'])),
    quota: { serial: 1, next: 100, limit: 100, remaining: 100 },
    revokeAll: true,
    exceptions: { version: 1, serial, grants: grants.filter((_, i) => !(i % 2)), once: grants.filter((_, i) => i % 2) },
  }
}
function stats(values) {
  const sorted = values.toSorted((a, b) => a - b)
  return [0.5, 0.95].map(q => Number((sorted[Math.ceil(q * sorted.length) - 1] * 1000).toFixed(2)))
}
function sample(count, windows, kind, create, delta, result) {
  const encode = create()
  const active = Array.from({ length: count }, (_, i) => makeGrant(i))
  const base = JSON.parse(encode(snapshot(active, 0, 1)))
  const token = delta ? cursor(base) : undefined
  if (kind === 'one') active[0] = Object.freeze({ ...active[0], until: end - 60000 })
  if (kind === 'clear') active.length = 0
  for (let w = 0; w < windows; w++) {
    const data = snapshot(active, 1, kind === 'same' ? 1 : 2)
    const t = performance.now()
    const raw = encode(data, token)
    result.encode.push(performance.now() - t)
    result.bytes += Buffer.byteLength(raw)
    const reply = JSON.parse(raw)
    const before = performance.now()
    const actual = reply.delta ? merge(base, reply) : reply
    if (reply.delta) result.merge.push(performance.now() - before)
    assert.deepEqual(actual, data)
  }
}
const empty = () => ({ encode: [], merge: [], bytes: 0 })
const rows = []
const totals = new Map()
const cases = []
for (const count of [1, 20, 100]) for (const windows of [1, 3]) for (const kind of ['same', 'one', 'clear']) {
  for (const [version, create] of Object.entries(variants)) for (const mode of ['full', 'cursor']) {
    cases.push({ count, windows, kind, version, create, mode, result: empty() })
  }
}
// Alternate order and discard two warm-up rounds. No wall-time assertions in CI.
for (let round = -2; round < 9; round++) {
  for (const c of cases.reverse()) for (let i = 0; i < 24; i++) {
    sample(c.count, c.windows, c.kind, c.create, c.mode === 'cursor', round < 0 ? empty() : c.result)
  }
}
for (const { count, windows, kind, version, mode, result } of cases) {
  const key = [version, mode, count].join('/')
  if (!totals.has(key)) totals.set(key, [])
  totals.get(key).push(...result.encode)
  rows.push({ version, mode, count, windows, kind, encodeUs: stats(result.encode), bytes: result.bytes,
    replies: result.encode.length, deltas: result.merge.length, mergeUs: result.merge.length ? stats(result.merge) : null })
}
const { createQuota } = await load('quota')
const dir = mkdtempSync(join(tmpdir(), 'peak-bench-'))
const ledger = []
try {
  const q = createQuota({ dir, name: 'bench' })
  assert.equal(q.configure(start, 0, 100), 204)
  const afternoon = start + 5 * 3600000
  for (let i = -5; i < 60; i++) {
    const t = performance.now()
    const ok = q.consume(afternoon)
    if (i >= 0) ledger.push(performance.now() - t)
    assert.equal(ok, true)
  }
} finally { rmSync(dir, { recursive: true, force: true }) }
console.log(JSON.stringify({ node: process.version, percentiles: [50, 95], ledgerUs: stats(ledger),
  encodeUs: Object.fromEntries([...totals].map(([k, v]) => [k, stats(v)])), rows }, null, 2))
