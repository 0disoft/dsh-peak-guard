import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { createElement } from 'react'
import { act, create } from 'react-test-renderer'

const require = createRequire(import.meta.url)
const bundle = readFileSync(require.resolve('@0disoft/dsh-peak-guard/client'), 'utf8')
function store(value) {
  const listeners = new Set()
  return {
    getSnapshot: () => value,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    set(next) { value = next; for (const fn of listeners) fn() },
    ensure: async () => {},
    listeners,
  }
}

function fixture(active = 'ko') {
  let now = Date.parse('2026-12-21T03:18:30Z')
  const timers = new Map()
  const win = new EventTarget()
  const doc = new EventTarget()
  const ns = (baseURL, name = 'llm-deepseek') => ({
    status: 'ready', error: null, view: { namespaces: [{ ns: name, value: { baseURL } }] },
  })
  const official = 'https://api.deepseek.com/anthropic'
  const config = store(ns(official))
  const selection = (provider = 'deepseek-official') => ({
    current: { provider, model: 'deepseek-flash' }, routable: true, pending: null,
  })
  const models = { a: store(selection()), b: store(selection('custom')) }
  let plugin, Component
  const entries = new Map()
  Object.assign(win, {
    __ModuleLoader__: { load: b => { plugin = b.factory(require) } },
    setTimeout: (fn, delay) => { timers.set(fn, delay); return fn },
    clearTimeout: fn => timers.delete(fn),
  })
  runInNewContext(bundle, {
    window: win, document: doc, navigator: { language: active }, URL,
    Date: class extends Date { static now() { return now } },
  })
  plugin.apply({
    slots: {
      inject(name, fn) { if (name === 'conversation.input.right') fn() },
      register(options, component) {
        if (options.name === 'conversation.input.right') Component = component
        else {
          assert.equal(options.name, 'conversation.input.placeholder')
          entries.set(options.select, component)
          return () => entries.delete(options.select)
        }
      },
    },
    locale: { getLocale: () => ({ active, locales: [] }), subscribe: () => () => {} },
    modelDirectories: { directoryFor: id => ({ store: models[id] }) },
    configForms: { describe: () => config },
  })
  const hint = sessionId => [...entries.keys()].map(fn => fn({ sessionId })).find(Boolean)
  let root
  act(() => {
    root = create(['a', 'b'].map(sessionId => createElement(Component, { sessionId, key: sessionId })))
  })
  return {
    timers, models, config, ns, selection, hint, official, entries,
    badges: () => root.root.findAll(n => !!n.props?.['data-peak-guard']).map(n => n.props),
    focus(iso) { now = Date.parse(iso); act(() => win.dispatchEvent(new Event('focus'))) },
    dispose() { act(() => root.unmount()) },
  }
}

test('separate sessions, model switching, shared minute deadline and cleanup', () => {
  const f = fixture()
  assert.equal(f.timers.size, 1)
  assert.equal([...f.timers.values()][0], 30000)
  assert.match(f.hint('a'), /2배/)
  assert.equal(f.hint('b'), undefined)
  assert.match(f.badges()[0]['aria-label'], /42분 남음/)
  act(() => f.models.b.set(f.selection()))
  assert.equal(f.badges().length, 2)
  act(() => f.models.a.set({ ...f.selection(), pending: f.selection('custom').current }))
  assert.equal(f.hint('a'), undefined)
  assert.match(f.hint('b'), /2배/)
  f.focus('2026-12-21T04:00:00Z')
  assert.equal(f.entries.size, 0)
  assert.deepEqual(f.badges(), [])
  f.focus('2026-12-21T06:00:00Z')
  assert.equal(f.badges().length, 1)
  f.focus('2027-02-05T06:00:00Z')
  assert.equal(f.entries.size, 0)
  f.focus('2028-01-03T01:00:00Z')
  assert.equal(f.entries.size, 0)
  f.dispose()
  assert.equal(f.timers.size, 0)
  assert.equal(f.config.listeners.size, 0)
  assert.equal(f.models.b.listeners.size, 0)
})

test('no multiplier for unconfirmed settings, relays or unavailable models', () => {
  const f = fixture('en')
  for (const endpoint of ['https://api.deepseek.com.invalid', 'http://api.deepseek.com',
    'https://example.org/anthropic', 'invalid', 'https://api.deepseek.com:8888']) {
    act(() => f.config.set(f.ns(endpoint)))
    assert.equal(f.hint('a'), undefined)
    assert.equal(f.badges().length, 0)
  }
  for (const config of [f.ns(undefined), { ...f.ns(f.official), error: 'offline' }]) {
    act(() => f.config.set(config))
    assert.match(f.hint('a'), /unverified/)
    assert.doesNotMatch(f.hint('a'), /2×/)
    assert.equal(f.badges()[0]['data-peak-guard'], 'schedule')
  }
  act(() => f.models.a.set({ ...f.selection(), routable: false }))
  assert.equal(f.hint('a'), undefined)
  f.dispose()
})

test('account uses a separate namespace and releases its placeholder on unmount', () => {
  const f = fixture('zh')
  act(() => f.models.a.set(f.selection('deepseek-account')))
  assert.equal(f.badges()[0]['data-peak-guard'], 'schedule')
  act(() => f.config.set(f.ns(f.official, 'llm-deepseek-account')))
  assert.match(f.hint('a'), /2 倍/)
  f.dispose()
  assert.equal(f.entries.size, 0)
})
