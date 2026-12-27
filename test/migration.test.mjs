import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs'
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
    dir, path,
    write,
    read: () => readFileSync(path, 'utf8'),
    run(command, ok = true, preload) {
      const options = preload ? ['--require', preload] : []
      const result = spawnSync(process.execPath, [...options, 'dist/migrate.cjs', command, path], { encoding: 'utf8' })
      assert.equal(result.status, ok ? 0 : 1, result.stderr)
      return result.stderr
    },
  }
}

for (const receipt of [true, false]) test('partial ' + (receipt ? 'receipt' : 'patch') + ' write leaves a retryable migration', t => {
  const p = profile(t, 'protectCalls: true')
  const original = p.read()
  const hook = join(p.dir, 'fail.cjs')
  writeFileSync(hook, `
    const fs = require('node:fs')
    const write = fs.writeFileSync
    fs.writeFileSync = (path, data, options) => {
      if (path.includes('.peak-guard-v1.json') === ${receipt}) {
        write(path, data.slice(0, 5), options)
        throw Object.assign(Error('ENOSPC simulated disk full'), { code: 'ENOSPC' })
      }
      return write(path, data, options)
    }
  `)
  assert.match(p.run('apply', false, hook), /ENOSPC/)
  assert.equal(p.read(), original)
  assert.deepEqual(readdirSync(p.dir).sort(), ['cordis.patch.yml', 'fail.cjs'])
  p.run('apply')
  p.run('rollback')
  assert.equal(p.read(), original)
})

test('invalid UTF-8 stops conversion without rewriting unrelated plugin bytes', t => {
  const p = profile(t, 'protectCalls: true')
  const original = Buffer.concat([
    Buffer.from(p.read().replace('value: 9 }', 'value: "').trimEnd()),
    Buffer.from('c7d1b1db', 'hex'), // CP949
    Buffer.from('" }\n'),
  ])
  writeFileSync(p.path, original)
  for (const command of ['check', 'apply', 'rollback']) {
    assert.match(p.run(command, false), /UTF-8/)
    assert.deepEqual(readFileSync(p.path), original)
    assert.deepEqual(readdirSync(p.dir), ['cordis.patch.yml'])
  }
})

test('valid UTF-8 preserves BOM, Korean text and literal replacement characters', t => {
  const p = profile(t, 'protectCalls: true')
  const original = '\uFEFF' + p.read().replace('value: 9', 'value: "\uD55C\uAE00\uFFFD"')
  writeFileSync(p.path, original)
  p.run('apply')
  assert.equal(p.read(), original.replace('protectCalls: true', 'policy: { schema: 1, mode: enforce }'))
  p.run('rollback')
  assert.deepEqual(readFileSync(p.path), Buffer.from(original))
})

for (const command of ['apply', 'rollback']) test(command + ' stops if the receipt changes during staging', t => {
  const p = profile(t, 'protectCalls: true')
  if (command === 'rollback') p.run('apply')
  const original = p.read()
  const receipt = p.path + '.peak-guard-v1.json'
  const conflict = JSON.stringify({ version: 1, previous: false, mode: 'observe' })
  const hook = join(p.dir, 'edit.cjs')
  writeFileSync(hook, `
    const fs = require('node:fs')
    const patch = process.argv.at(-1)
    const receipt = patch + '.peak-guard-v1.json'
    const applying = process.argv.at(-2) === 'apply'
    const method = applying ? 'unlinkSync' : 'writeFileSync'
    const write = fs.writeFileSync
    const original = fs[method]
    fs[method] = (path, ...args) => {
      const result = original(path, ...args)
      if (path.startsWith((applying ? receipt : patch) + '.peak-guard-')) {
        write(receipt, ${JSON.stringify(conflict)})
      }
      return result
    }
  `)
  assert.match(p.run(command, false, hook), /Policy differs from migration record/)
  assert.equal(p.read(), original)
  assert.equal(readFileSync(receipt, 'utf8'), conflict)
  assert.deepEqual(readdirSync(p.dir).sort(), ['cordis.patch.yml', 'cordis.patch.yml.peak-guard-v1.json', 'edit.cjs'])
})

test('exclusive receipt fallback allows repeat migration but preserves conflicting records', t => {
  const p = profile(t, 'protectCalls: false')
  const hook = join(p.dir, 'no-links.cjs')
  writeFileSync(hook, "require('node:fs').linkSync = () => { throw Object.assign(Error('no links'), {code: 'ENOTSUP'}) }")
  p.run('apply', true, hook)
  p.run('rollback')
  p.run('apply', true, hook)
  p.run('rollback')
  const receipt = p.path + '.peak-guard-v1.json'
  const saved = readFileSync(receipt, 'utf8')
  p.write('protectCalls: true')
  const original = p.read()
  for (const preload of [undefined, hook]) {
    assert.match(p.run('apply', false, preload), /Conflicting migration record/)
    assert.equal(readFileSync(receipt, 'utf8'), saved)
    assert.equal(p.read(), original)
  }
})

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

test('aliased duplicate plugins stop migration before the patch or receipt changes', t => {
  const p = profile(t, 'protectCalls: true')
  for (const duplicate of ['- *plugin', '- id: *key\n  config: { protectCalls: false }',
    '- *field : peak-guard\n  config: { protectCalls: false }']) {
    const original = '- &plugin\n  &field id: &key peak-guard\n  config: { protectCalls: true }\n' + duplicate + '\n'
    writeFileSync(p.path, original)
    for (const command of ['check', 'apply', 'rollback']) {
      assert.match(p.run(command, false), /Duplicate Peak Guard entries/)
      assert.equal(p.read(), original)
      assert.deepEqual(readdirSync(p.dir), ['cordis.patch.yml'])
    }
  }
  p.write('protectCalls: true\n- id: &key other\n- id: *key')
  const original = p.read()
  p.run('apply')
  p.run('rollback')
  assert.equal(p.read(), original)
})

test('aliased entry keys cannot redirect migration or hide an explicit override', t => {
  const p = profile(t, 'protectCalls: true')
  for (const field of ['id', 'name', 'config']) {
    const original = [
      '- id: source', '  config: {field: &key ' + field + '}', '- id: peak-guard',
      ...(field === 'config' ? [] : ['  *key : other-plugin']),
      field === 'config' ? '  *key : {protectCalls: true}' : '  config: {protectCalls: true}', '',
    ].join('\n')
    writeFileSync(p.path, original)
    for (const command of ['check', 'apply', 'rollback']) {
      assert.match(p.run(command, false), /Expected explicit Peak Guard entry keys/)
      assert.equal(p.read(), original)
      assert.deepEqual(readdirSync(p.dir), ['cordis.patch.yml'])
    }
  }
  const unrelated = '- id: source\n  config: {field: &key label}\n- id: peak-guard\n  *key : demo\n  config: {protectCalls: true}\n'
  writeFileSync(p.path, unrelated)
  p.run('apply')
  p.run('rollback')
  assert.equal(p.read(), unrelated)
})

test('aliased policy keys cannot mask mixed or duplicate protection settings', t => {
  const p = profile(t, 'protectCalls: true')
  for (const [key, value] of [['policy', '{schema: 1, mode: observe}'], ['protectCalls', 'false']]) {
    const original = [
      '- id: other', '  config: {field: &key ' + key + '}',
      '- id: peak-guard', '  config:', '    protectCalls: true', '    *key : ' + value, '',
    ].join('\n')
    writeFileSync(p.path, original)
    for (const command of ['check', 'apply', 'rollback']) {
      assert.match(p.run(command, false), /Mixed or duplicate/)
      assert.equal(p.read(), original)
      assert.deepEqual(readdirSync(p.dir), ['cordis.patch.yml'])
    }
  }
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

test('migration preserves other plugins referencing the complete Peak Guard entry', t => {
  const p = profile(t, 'protectCalls: true')
  const shared = [
    '- &plugin', '  id: peak-guard', '  config: {protectCalls: true}',
    '- id: other', '  config: {template: *plugin}', '',
  ].join('\n')
  writeFileSync(p.path, shared)
  assert.match(p.run('apply', false), /referenced Peak Guard entry/)
  assert.equal(p.read(), shared)
  assert.deepEqual(readdirSync(p.dir), ['cordis.patch.yml'])

  const independent = shared.replace('template:', 'source: &plugin safe, template:')
  writeFileSync(p.path, independent)
  p.run('apply')
  const migrated = shared.replace('protectCalls: true', 'policy: { schema: 1, mode: enforce }')
  writeFileSync(p.path, migrated)
  assert.match(p.run('rollback', false), /referenced Peak Guard entry/)
  assert.equal(p.read(), migrated)
  writeFileSync(p.path, migrated.replace('template:', 'source: &plugin safe, template:'))
  p.run('rollback')
  assert.equal(p.read(), independent)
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
