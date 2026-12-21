import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index'

const expected = JSON.parse(readFileSync('package.json', 'utf8'))

function checkLabels(value, reference, path = '') {
  if (typeof reference === 'string') {
    assert.equal(typeof value, 'string', path)
    assert.ok(value.trim(), path)
    const variables = s => s.match(/\{\w+\}/g)?.sort() ?? []
    assert.deepEqual(variables(value), variables(reference), path)
  } else {
    assert.deepEqual(Object.keys(value).sort(), Object.keys(reference).sort(), path)
    for (const key of Object.keys(reference)) checkLabels(value[key], reference[key], path + '.' + key)
  }
}

test('packed archive, translations and local market index round-trip', () => {
  const report = JSON.parse(execFileSync(process.execPath,
    [process.env.npm_execpath, 'pack', '--ignore-scripts', '--json'], { encoding: 'utf8' }))
  const pkg = Array.isArray(report) ? report[0] : report[expected.name]
  const read = file => execFileSync('tar', ['-xOf', pkg.filename, 'package/' + file])
  const manifest = JSON.parse(read('package.json'))
  assert.deepEqual(manifest, expected)
  const files = ['README.md', 'package.json', 'cordis.patch.yml', 'icon.svg',
    'dist/index.js', 'dist/migrate.cjs', 'dist/client.js', 'dist/pricing.js', 'locale/en.json', 'locale/ko.json', 'locale/zh.json', 'locale/hi.json', 'locale/es.json', 'locale/fr.json']
  assert.deepEqual(pkg.files.map(f => f.path).sort(), files.sort())
  for (const file of files) assert.ok(read(file).equals(readFileSync(file)), file)
  const title = {}, description = {}
  const english = JSON.parse(read('locale/en.json'))
  for (const lang of ['en', 'ko', 'zh', 'hi', 'es', 'fr']) {
    const labels = JSON.parse(read('locale/' + lang + '.json'))
    checkLabels(labels, english, lang)
    title[lang] = labels.meta.title
    description[lang] = labels.meta.description
  }
  const { name, version, author, homepage } = manifest
  const icon = 'data:image/svg+xml;base64,' + read('icon.svg').toString('base64')
  const index = parseMarketIndex({ format: 1, title: 'Local verification', plugins: [{
    name, title, description, icon, author, homepage,
    versions: [{ version, source: { type: 'npm' }, publishTimestamp: 0 }],
  }] }, 'https://example.invalid/index.json')
  const entry = index.plugins[0]
  assert.equal(entry.name, name)
  assert.equal(entry.versions[0].version, version)
  assert.deepEqual(entry.versions[0].engines, {})
  assert.equal(manifest.engines?.dsh, undefined)
  assert.equal(manifest.dsh.engines?.dsh, undefined)
  for (const hook of ['preinstall', 'install', 'postinstall', 'prepare', 'prepack']) {
    assert.equal(manifest.scripts[hook], undefined, hook)
  }
  assert.equal(entry.icon, icon)
  assert.equal(entry.author, '0disoft')
  assert.equal(entry.homepage, homepage)
  for (const language of Object.keys(title)) {
    assert.equal(entry.title[language], title[language])
    assert.equal(entry.description[language], description[language])
  }
})
