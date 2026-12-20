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
  for (const active of ['en', 'ko', 'zh', 'hi', 'es', 'fr']) {
    const { meta } = require(id + '/locale/' + active + '.json')
    let rendered = false
    let iconRendered = false
    plugin.apply({
      locale: { getLocale: () => ({ active, locales: [{ id: active }] }) },
      slots: {
        inject(name, fn) { assert.ok(['settings.section', 'settings.section.icon', 'conversation.input.right'].includes(name)); fn() },
        register(options, panel) {
          assert.equal(options.id, 'peak-guard')
          if (options.name === 'conversation.input.right') return () => {}
          if (options.name === 'settings.section.icon') {
            const icon = renderToStaticMarkup(createElement(panel, { size: 19 }))
            assert.match(icon, /src="data:image\/svg\+xml/)
            assert.match(icon, /width="19" height="19"/)
            iconRendered = true
            return () => {}
          }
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
    assert.ok(iconRendered)
  }
})
