import { constants, copyFileSync, linkSync, readFileSync, writeFileSync, renameSync, lstatSync, unlinkSync } from 'node:fs'
import { isUtf8 } from 'node:buffer'
import { basename } from 'node:path'
import { randomUUID } from 'node:crypto'
import { parseDocument, isAlias, isMap, isSeq, isScalar, visit } from 'yaml'

function inspect(text, rollback = false) {
  const doc = parseDocument(text, { prettyErrors: false })
  if (doc.errors.length || !isSeq(doc.contents)) throw Error('Expected a valid Harness patch list')
  const resolve = node => isAlias(node) ? node.resolve(doc) : node
  const matches = (node, value) => {
    const scalar = resolve(node)
    return isScalar(scalar) && scalar.value === value
  }
  const entries = doc.contents.items.filter(item => {
    const mapping = resolve(item)
    return isMap(mapping) && mapping.items.some(pair =>
      matches(pair.key, 'id') && matches(pair.value, 'peak-guard'))
  })
  if (entries.length > 1) throw Error('Duplicate Peak Guard entries')
  const entry = entries[0]
  if (!entry) return null
  if (!isMap(entry) || entry.get('id') !== 'peak-guard') throw Error('Expected an explicit Peak Guard entry')
  for (const { key } of entry.items) {
    if (isAlias(key) && ['id', 'name', 'config'].some(field => matches(key, field))) {
      throw Error('Expected explicit Peak Guard entry keys')
    }
  }
  if (entry.has('name') && entry.get('name') !== '@0disoft/dsh-peak-guard') throw Error('Unexpected plugin name')
  const config = entry.get('config', true)
  if (!config) return null
  if (!isMap(config) || config.anchor || config.has('<<')) throw Error('Expected an explicit config mapping')
  const settings = config.items.filter(p => matches(p.key, 'protectCalls') || matches(p.key, 'policy'))
  if (settings.length > 1) throw Error('Mixed or duplicate Peak Guard settings')
  const [pair] = settings
  if (!pair) return null
  if (isAlias(pair.key) || pair.key.anchor || pair.value?.anchor || !pair.value?.range) throw Error('Unsupported setting')
  if (entry.anchor) visit(doc, {
    Alias(_, alias) {
      if (alias.resolve(doc) === entry) throw Error('Cannot change a referenced Peak Guard entry')
    },
  })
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

function stage(path, contents) {
  const temp = path + '.peak-guard-' + randomUUID()
  try {
    writeFileSync(temp, contents, { flag: 'wx', mode: 0o600, flush: true })
    return temp
  } catch (error) {
    if (error.code !== 'EEXIST') cleanup(temp)
    throw error
  }
}

function cleanup(temp) {
  try { unlinkSync(temp) }
  catch (error) {
    if (error.code !== 'ENOENT') console.error('Temporary file cleanup failed:', error.message)
  }
}

function saveReceipt(path, saved) {
  const temp = stage(path, saved)
  try {
    // Publish without replacing an existing migration record.
    try { linkSync(temp, path) }
    catch (error) {
      if (!['ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EPERM'].includes(error.code)) throw error
      copyFileSync(temp, path, constants.COPYFILE_EXCL)
    }
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    if (readFileSync(path, 'utf8') !== saved) throw Error('Conflicting migration record')
  } finally { cleanup(temp) }
}

function run() {
  const [command, file, ...extra] = process.argv.slice(2)
  if (!['check','apply','rollback'].includes(command) || !file || extra.length || basename(file) !== 'cordis.patch.yml')
    throw Error('Usage: node dist/migrate.cjs check|apply|rollback <profile>/cordis.patch.yml')
  if (!lstatSync(file).isFile()) throw Error('Expected regular patch file')
  const bytes = readFileSync(file)
  if (!isUtf8(bytes)) throw Error('Expected a UTF-8 patch file')
  const original = bytes.toString('utf8')
  const state = inspect(original, command === 'rollback')
  if (!state) { console.log('No explicit override. Default is observe.'); return }
  const { old, mode, start, end } = state
  console.log(old ? 'v0.6' : 'v1', mode)
  if (command === 'check' || old === (command === 'rollback')) return
  const receipt = file + '.peak-guard-v1.json'
  const saved = JSON.stringify({ version: 1, previous: mode === 'enforce', mode })
  function verifyReceipt() {
    if (readFileSync(receipt, 'utf8') !== saved) throw Error('Policy differs from migration record. Review manually.')
  }
  if (!old) verifyReceipt()
  const field = old ? 'policy: { schema: 1, mode: ' + mode + ' }' : 'protectCalls: ' + (mode === 'enforce')
  const lineEnd = original.slice(start, end).match(/\r?\n$/)?.[0] ?? ''
  const updated = original.slice(0, start) + field + lineEnd + original.slice(end)
  const result = inspect(updated)
  if (!result || result.old === old || result.mode !== mode) throw Error('Conversion failed validation')
  const temp = stage(file, updated)
  try {
    if (old) {
      if (!readFileSync(file).equals(bytes)) throw Error('Concurrent edit detected')
      saveReceipt(receipt, saved)
    }
    verifyReceipt()
    if (!readFileSync(file).equals(bytes)) throw Error('Concurrent edit detected')
    renameSync(temp, file)
  } catch (error) { cleanup(temp); throw error }
  console.log('Applied', command)
}
try { run() } catch (err) { console.error(err.message); process.exitCode = 1 }
