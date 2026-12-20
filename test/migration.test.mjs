import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'

function profile(t, config) {
  const dir = mkdtempSync(join(tmpdir(), 'peak-guard-migration-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'cordis.patch.yml')
  const write = field => writeFileSync(path, '# saved\n- id: peak-guard\n  config:\n    ' + field + '\n- id: other\n  config: { value: 9 }\n')
  write(config)
  return {
    write,
    read: () => readFileSync(path, 'utf8'),
    run(command, ok = true) {
      const result = spawnSync(process.execPath, ['dist/migrate.cjs', command, path], { encoding: 'utf8' })
      assert.equal(result.status, ok ? 0 : 1, result.stderr)
    },
  }
}

for (const enabled of [true, false]) test('dry run, repeat and rollback for protectCalls=' + enabled, t => {
  const p = profile(t, 'protectCalls: ' + enabled)
  const original = p.read()
  p.run('check')
  assert.equal(p.read(), original)
  p.run('apply')
  const applied = p.read()
  assert.equal(applied, original.replace('protectCalls: ' + enabled,
    'policy: { schema: 1, mode: ' + (enabled ? 'enforce' : 'observe') + ' }'))
  p.run('apply')
  assert.equal(p.read(), applied)
  p.run('rollback')
  assert.equal(p.read(), original)
})

test('mixed or invalid policy and changed mode preserve the original document', t => {
  const p = profile(t, 'protectCalls: true')
  p.run('apply')
  for (const field of ['protectCalls: "false"', 'protectCalls: true\n    policy: {schema: 1, mode: enforce}',
    'policy: { schema: 2, mode: observe }', 'policy: { schema: 1, mode: observe }']) {
    p.write(field)
    const old = p.read()
    p.run(field.endsWith('1, mode: observe }') ? 'rollback' : 'apply', false)
    assert.equal(p.read(), old)
  }
})

test('rollback preserves policy anchors referenced outside the replaced mapping', t => {
  const p = profile(t, 'protectCalls: true')
  p.run('apply')
  for (const policy of ['{schema: 1, mode: &mode enforce}', '{schema: &mode 1, mode: enforce}',
    '{schema: 1, &mode mode: enforce}']) {
    p.write('policy: ' + policy + '\n- id: consumer\n  config: { value: *mode }')
    const original = p.read()
    p.run('rollback', false)
    assert.equal(p.read(), original)
  }
  p.write('policy: {schema: 1, mode: &mode enforce}\n- id: consumer\n  config: { name: &mode safe, value: *mode }')
  const original = p.read()
  p.run('rollback')
  assert.equal(p.read(), original.replace('policy: {schema: 1, mode: &mode enforce}', 'protectCalls: true'))
})
