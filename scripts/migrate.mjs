import { readFileSync, writeFileSync, renameSync, lstatSync, unlinkSync } from 'node:fs'
import { basename } from 'node:path'
import { randomUUID } from 'node:crypto'
import { parseDocument, isMap, isSeq, isScalar, visit } from 'yaml'

function inspect(text, rollback = false) {
  const doc = parseDocument(text, { prettyErrors: false })
  if (doc.errors.length || !isSeq(doc.contents)) throw Error('Expected a valid Harness patch list')
  const entries = doc.contents.items.filter(n => isMap(n) && n.get('id') === 'peak-guard')
  if (entries.length > 1) throw Error('Duplicate Peak Guard entries')
  const entry = entries[0]
  if (!entry) return null
  if (entry.has('name') && entry.get('name') !== '@0disoft/dsh-peak-guard') throw Error('Unexpected plugin name')
  const config = entry.get('config', true)
  if (!config) return null
  if (!isMap(config) || config.anchor || config.has('<<')) throw Error('Expected an explicit config mapping')
  if (config.has('policy') && config.has('protectCalls')) throw Error('Mixed v0 and v1 settings')
  const pair = config.items.find(p => ['protectCalls', 'policy'].includes(p.key.value))
  if (!pair) return null
  if (pair.key.anchor || pair.value?.anchor || !pair.value?.range) throw Error('Unsupported setting')
  const old = pair.key.value === 'protectCalls'
  let mode
  if (old) {
    if (!isScalar(pair.value) || typeof pair.value.value !== 'boolean') throw Error('Invalid protectCalls')
    mode = pair.value.value ? 'enforce' : 'observe'
  } else {
    if (!isMap(pair.value) || pair.value.items.length !== 2 || pair.value.get('schema') !== 1 ||
      !['observe','enforce'].includes(pair.value.get('mode'))) throw Error('Unsupported policy')
    mode = pair.value.get('mode')
    if (rollback) {
      // A syntactically valid patch may still lose an alias target or bind to
      // an earlier anchor with the same name when the policy is replaced.
      const removed = new Set(pair.value.items.flatMap(item => [item.key, item.value]).filter(node => node.anchor))
      if (removed.size) visit(doc, {
        Alias(_, alias) {
          if (removed.has(alias.resolve(doc))) throw Error('Cannot remove a referenced policy anchor')
        },
      })
    }
  }
  return { old, mode, start: pair.key.range[0], end: pair.value.range[1] }
}

function run() {
  const [command, file, ...extra] = process.argv.slice(2)
  if (!['check','apply','rollback'].includes(command) || !file || extra.length || basename(file) !== 'cordis.patch.yml')
    throw Error('Usage: node dist/migrate.cjs check|apply|rollback <profile>/cordis.patch.yml')
  if (!lstatSync(file).isFile()) throw Error('Expected regular patch file')
  const original = readFileSync(file, 'utf8')
  const state = inspect(original, command === 'rollback')
  if (!state) { console.log('No explicit override. Default is observe.'); return }
  const { old, mode, start, end } = state
  console.log(old ? 'v0.6' : 'v1', mode)
  if (command === 'check' || old === (command === 'rollback')) return
  const receipt = file + '.peak-guard-v1.json'
  const saved = JSON.stringify({ version: 1, previous: mode === 'enforce', mode })
  if (!old) {
    if (readFileSync(receipt, 'utf8') !== saved) throw Error('Policy differs from migration record. Review manually.')
  }
  const field = old ? 'policy: { schema: 1, mode: ' + mode + ' }' : 'protectCalls: ' + (mode === 'enforce')
  const lineEnd = original.slice(start, end).match(/\r?\n$/)?.[0] ?? ''
  const updated = original.slice(0, start) + field + lineEnd + original.slice(end)
  const result = inspect(updated)
  if (!result || result.old === old || result.mode !== mode) throw Error('Conversion failed validation')
  if (old) {
    try { writeFileSync(receipt, saved, { flag: 'wx', mode: 0o600 }) }
    catch (error) {
      if (error.code !== 'EEXIST' || readFileSync(receipt, 'utf8') !== saved) throw Error('Conflicting migration record')
    }
  }
  const temp = file + '.peak-guard-' + randomUUID()
  writeFileSync(temp, updated, { flag: 'wx', mode: 0o600 })
  try {
    if (readFileSync(file, 'utf8') !== original) throw Error('Concurrent edit detected')
    renameSync(temp, file)
  } catch (error) { unlinkSync(temp); throw error }
  console.log('Applied', command)
}
try { run() } catch (err) { console.error(err.message); process.exitCode = 1 }
