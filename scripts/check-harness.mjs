// Inspect local upstream source without switching branches or running upstream code.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const checkout = process.argv[2]
if (!checkout) throw Error('Pass the DeepSeek Harness Git checkout as the first argument')
const base = '22a53e17f6b4c38096bfa655da76c46f2f9887b3'
const candidate = process.argv[3] ?? '9e7a0955611d0ce6ad198b8b750cbb90ee1d120b'
for (const revision of new Set([base, candidate])) {
  assert.match(revision, /^[0-9a-f]{40}$/)
  function check(path, ...markers) {
    const source = execFileSync('git', ['-C', checkout, 'show', revision + ':' + path], { encoding: 'utf8' })
    for (const marker of markers) assert.ok(source.includes(marker), revision + ' ' + path + ' missing ' + marker)
  }
  const client = 'packages/client/'
  const conversation = client + 'ui-conversation/src/client/'
  check(conversation + 'contract/slots.ts', 'conversation.input.right', 'conversation.input.placeholder')
  check(conversation + 'skeleton/InputBar.tsx', 'data-composer-card', 'blocked !== undefined')
  check(conversation + 'skeleton/InputBar.module.css', '--dsw-specific-input-major')
  check(conversation + 'input/blocks.ts', 'storeFor(', 'forget(', 'store.set(block)')
  check(client + 'ui-model-selection/src/client/service.ts', 'directoryFor(', 'modelDirectories')
  check(client + 'ui-settings/src/client/config-form.ts', 'describe()', 'configForms')
  check('apps/desktop/src/main.ts', 'dsh-web-frontend')
  console.log(revision, 'source markers present')
}
