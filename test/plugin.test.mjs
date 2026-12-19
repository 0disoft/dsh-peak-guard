import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createRequire } from 'node:module'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { apply } from '@0disoft/dsh-peak-guard'

const require = createRequire(import.meta.url)
const id = '@0disoft/dsh-peak-guard'
test('package and client registration', () => {
  assert.equal(typeof apply, 'function')
  const manifest = require(id + '/package.json')
  assert.ok(readFileSync(manifest.dsh.bundle.patch, 'utf8').includes(id))
  assert.match(readFileSync(require.resolve(id + '/icon'), 'utf8'), /<svg /)
  let plugin
  runInNewContext(readFileSync(require.resolve(id + '/client'), 'utf8'), {
    navigator: { language: 'en-US' },
    window: { __ModuleLoader__: { load(bundle) {
      assert.equal(bundle.id, id)
      plugin = bundle.factory(require)
    } } },
  })
  for (const active of ['en', 'ko', 'zh']) {
    const { meta } = require(id + '/locale/' + active + '.json')
    let rendered = false
    plugin.apply({
      locale: { getLocale: () => ({ active, locales: [{ id: active }] }) },
      slots: {
        inject(name, fn) { assert.equal(name, 'settings.section'); fn() },
        register(options, panel) {
          assert.equal(options.label(), meta.title)
          const html = renderToStaticMarkup(createElement(panel))
          assert.ok(html.includes(meta.description))
          assert.ok(html.includes(meta.title))
          rendered = true
          return () => {}
        },
      },
    })
    assert.ok(rendered)
  }
})
