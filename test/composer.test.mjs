import { metered } from '../src/shared/catalog.ts'
import { evaluatePeak } from '../dist/pricing.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { createElement, Profiler } from 'react'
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

async function fixture(active = 'ko', count = 0, saved = null, failSave = false, cloneBlocks = false, missing = [], form, browser = active, locales = [], failRead = false, intl = Intl, BroadcastChannel) {
  let mode = 'observe', hostOffset = 0, reachable = true, calls = 0
  let override = {}, intercept
  const cursors = []
  let queued
  let held
  let now = Date.parse('2026-12-21T03:18:30Z')
  const legacy = saved
  if (!saved?.includes('display')) saved = null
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
  let plugin, Component, Panel, renders = 0
  const ids = count ? Array.from({length: count}, (_, i) => 'session-' + i) : ['a', 'b']
  if (count) for (const id of ids) models[id] = store(selection())
  const entries = new Map()
  const cells = new Map()
  const blocks = {
    storeFor(id) {
      if (!cells.has(id)) cells.set(id, store(undefined))
      return cells.get(id)
    },
    set(id, value) {
      const cell = this.storeFor(id)
      if (cell.getSnapshot()?.reason !== value?.reason) cell.set(cloneBlocks && value ? { ...value } : value)
    },
    forget(id) { cells.delete(id) },
  }
  Object.assign(win, {
    localStorage: {
      getItem(key) {
        if (failRead) throw Error('Read unavailable')
        return key.endsWith('.v1') ? legacy : saved
      },
      setItem: (_, value) => {
        if (failSave) throw Error('Storage disabled')
        saved = value
      },
    },
    __ModuleLoader__: { load: b => { plugin = b.factory(require) } },
    setTimeout: (fn, delay) => { timers.set(fn, delay); return fn },
    clearTimeout: fn => timers.delete(fn),
  })
  const traffic = []
  runInNewContext(bundle, {
    AbortController, Event, Intl: intl, BroadcastChannel,
    fetch: async (url, init) => {
      traffic.push([url, init.method ?? 'GET', init.body])
      if (init.method === 'POST') {
        const { minutes, sessionId, provider, model, serial, revokeAll } = JSON.parse(init.body)
        assert.equal(init.headers['X-Peak-Guard'], '1')
        if (intercept) return intercept(JSON.parse(init.body), override, init.signal)
        const extra = override.exceptions
        if (serial !== extra.serial) return { status: 409 }
        extra.serial++
        if (revokeAll || minutes === 0) {
          const keep = grant => !revokeAll && grant.sessionId !== sessionId
          extra.grants = extra.grants.filter(keep)
          if (extra.once) extra.once = extra.once.filter(keep)
          return { status: 204 }
        }
        if (minutes === 'once') {
          extra.once = [{ sessionId, provider, model, until: evaluatePeak(now).nextChange }]
          return { status: 204 }
        }
        if (extra.once) extra.once = []
        extra.grants = minutes ? [{ sessionId, provider, model, until: now + minutes * 60000 }] : []
        return { status: 204 }
      }
      calls++
      cursors.push(init.headers?.['X-Peak-Guard-Since'])
      if (queued) {
        const value = queued
        queued = undefined
        return { ok: true, json: async () => value }
      }
      if (!reachable) throw Error('offline')
      const issuedAt = now + hostOffset
      const price = evaluatePeak(issuedAt)
      const { view, error } = config.getSnapshot()
      const action = ns => {
        const url = view.namespaces.find(row => row.ns === ns)?.value.baseURL
        if (error || !url || price.state === 'unknown') return 'unknown'
        if (url !== official) return 'bypass'
        return mode === 'enforce' && price.state === 'peak' ? 'deny' : 'allow'
      }
      const data = { protocol: 1, generation: 'test', revision: 1, scope: 'profile', mode, issuedAt,
        validUntil: Math.min(issuedAt + 60000, price.nextChange ?? Infinity), ...price,
        actions: { 'deepseek-official': action('llm-deepseek'), 'deepseek-account': action('llm-deepseek-account') } }
      const reply = structuredClone({ ...data, ...override })
      if (held) await held.promise
      return { ok: true, json: async () => reply }
    },
    window: win, document: doc, navigator: { language: browser }, URL, crypto: globalThis.crypto,
    Date: class extends Date { static now() { return now } },
  })
  const policyStore = store({ revision: 1, status: 'ready', writable: false, value: { policy: { schema: 1, mode } } })
  plugin.apply({
    inject(services, mount) {
      assert.ok(services.includes('modelDirectories'))
      if (!services.some(name => missing.includes(name))) mount(this)
    },
    conversation: { blocks },
    slots: {
      inject(name, fn) { if (name !== 'settings.section.icon') fn() },
      register(options, component) {
          if (missing.includes(options.name)) throw Error('Unavailable slot')
        if (options.name === 'conversation.input.right') Component = component
        else if (options.name === 'settings.section') Panel = component
        else {
          assert.equal(options.name, 'conversation.input.placeholder')
          entries.set(options.select, component)
          return () => entries.delete(options.select)
        }
      },
    },
    locale: { getLocale: () => ({ active, locales }), subscribe: () => () => {} },
    modelDirectories: { directoryFor: id => ({ store: models[id] }) },
    configForms: { describe: () => config, get: id => {
      assert.equal(id, 'peak-guard')
      return form ?? policyStore
    } },
  })
  const hint = sessionId => [...entries.keys()].map(fn => fn({ sessionId })).find(Boolean)
  const commits = new Map()
  let root
  await act(async () => {
    root = create(createElement(Profiler, { id: 'sessions', onRender: () => renders++ },
      Component ? ids.map(sessionId => createElement(Profiler, {
        id: sessionId, key: sessionId,
        onRender: id => commits.set(id, (commits.get(id) ?? 0) + 1),
      }, createElement(Component, { sessionId }))) : null))
  })
  return {
    calls: () => calls, cursors, traffic,
    interceptPost(fn) { intercept = fn },
    duration(value) {
      act(() => root.root.findByType('select').props.onChange({ target: { value } }))
    },
    consent: () => root.root.findAllByProps({ className: 'peak-dialog-consent' }).map(n => n.children.join('')),
    notices: () => root.root.findAllByProps({ className: 'peak-change-notice' }).map(n => n.children[0]),
    triggers: () => root.root.findAllByProps({ 'aria-haspopup': 'dialog' }),
    diagnose(index) {
      const wrapper = root.root.findAllByProps({ className: 'peak-exception peak-diagnosis' })[index]
      const trigger = wrapper.findByProps({ 'aria-haspopup': 'dialog' })
      act(() => trigger.props.onClick())
      return () => wrapper.findByProps({ className: 'peak-session-report' }).findAllByType('p')
        .map(p => p.children.join('')).join(' ')
    },
    elapse(ms) { now += ms },
    async patch(value, fallback) {
      queued = value
      override = fallback
      await act(async () => { win.dispatchEvent(new Event('focus')) })
    },
    async response(value) {
      override = value
      await act(async () => { win.dispatchEvent(new Event('focus')) })
    },
    hold() {
      held = Promise.withResolvers()
      return () => { const old = held; held = undefined; return old.resolve }
    },
    async policy(value, offset = 0) {
      mode = value
      hostOffset = offset
      await act(async () => { policyStore.set({ ...policyStore.getSnapshot(), value: { policy: { schema: 1, mode } } }) })
    },
    async online(value) {
      reachable = value
      await act(async () => { win.dispatchEvent(new Event(value ? 'online' : 'offline')) })
    },
    timers, models, config, ns, selection, hint, official, entries,
    blocks, cells,
    renders: () => renders, commits,
    saved: () => saved,
    restoreStorage() { failRead = false; failSave = false },
    writeBeforeStorageEvent(value) { saved = value },
    panel() {
      let view
      act(() => { view = create(createElement(Panel)) })
      const fields = () => view.root.findAllByType('select')
      return {
        fields,
        activePage: () => view.root.findByType('nav').findByProps({ 'aria-current': 'page' }).children[0],
        planTracks: () => view.root.findByProps({ className: 'peak-plan-result' }).findAllByProps({ className: 'peak-track' }),
        slider: () => view.root.findByProps({ type: 'range' }).props,
        tracks: () => view.root.findAllByProps({ className: 'peak-track' }).map(track => ({
          spans: track.findAllByType('span').map(n => n.props.style),
          marker: track.findAllByType('i')[0]?.props.style.left,
        })),
        planField(name, value) {
          act(() => view.root.findByProps({ name: 'peak-' + name }).props.onChange({ target: { value } }))
        },
        result: () => view.root.findAllByProps({ className: 'peak-plan-result' }).flatMap(n =>
          n.findAllByType('strong').map(s => s.children.join(''))),
        limitValue: () => view.root.findByProps({ type: 'number' }).props.value,
        limit(value) { act(() => view.root.findByProps({ type: 'number' }).props.onChange({ target: { value } })) },
        times: () => view.root.findAllByType('time').map(t => t.props.dateTime),
        buttons: () => view.root.findAllByType('button'),
        change(i, value) { act(() => fields()[i].props.onChange({ target: { value } })) },
        message: () => view.root.findAllByType('small').find(n => n.props.role === 'status').children.join(''),
        checkbox: () => view.root.findByProps({ name: 'peak-guard-policy' }).props,
        reminder: name => view.root.findByProps({ 'aria-label': name }).props,
        content: () => JSON.stringify(view.toJSON()),
        close() { act(() => view.unmount()) },
      }
    },
    async visible(iso, visible) {
      doc.hidden = !visible
      now = Date.parse(iso)
      await act(async () => { doc.dispatchEvent(new Event('visibilitychange')) })
    },
    sync(value) {
      saved = value
      act(() => win.dispatchEvent(Object.assign(new Event('storage'), { key: 'dsh-peak-guard.preferences.v2' })))
    },
    async fire(iso) {
      now = Date.parse(iso)
      const [fn] = timers.keys()
      timers.delete(fn)
      await act(async () => { fn() })
    },
    buttons: () => root.root.findAllByType('button').filter(b => b.props['aria-haspopup'] !== 'dialog'),
    badges: () => root.root.findAll(n => !!n.props?.['data-peak-guard']).map(n => n.props),
    async focus(iso) { now = Date.parse(iso); await act(async () => { win.dispatchEvent(new Event('focus')) }) },
    dispose() { act(() => root.unmount()) },
  }
}

test('separate sessions, model switching, shared minute deadline and cleanup', async () => {
  const f = await fixture()
  assert.equal(f.timers.size, 1)
  assert.equal([...f.timers.values()][0], 30000)
  assert.match(f.hint('a'), /2배/)
  assert.equal(f.hint('b'), undefined)
  assert.match(f.badges()[0]['aria-label'], /42분 남음/)
  await act(async () => f.models.b.set(f.selection()))
  assert.equal(f.badges().length, 2)
  await act(async () => f.models.a.set({ ...f.selection(), pending: f.selection('custom').current }))
  assert.equal(f.hint('a'), undefined)
  assert.match(f.hint('b'), /2배/)
  await f.focus('2026-12-21T04:00:00Z')
  assert.equal(f.entries.size, 0)
  assert.deepEqual(f.badges(), [])
  await f.focus('2026-12-21T06:00:00Z')
  assert.equal(f.badges().length, 1)
  await f.focus('2027-02-05T06:00:00Z')
  assert.equal(f.entries.size, 0)
  await f.focus('2028-01-03T01:00:00Z')
  assert.equal(f.entries.size, 0)
  f.dispose()
  assert.equal(f.timers.size, 0)
  assert.equal(f.config.listeners.size, 0)
  assert.equal(f.models.b.listeners.size, 0)
})

test('no multiplier for unconfirmed settings, relays or unavailable models', async () => {
  const f = await fixture('en')
  for (const endpoint of ['https://api.deepseek.com.invalid', 'http://api.deepseek.com',
    'https://example.org/anthropic', 'invalid', 'https://api.deepseek.com:8888']) {
    await act(async () => f.config.set(f.ns(endpoint)))
    assert.equal(f.hint('a'), undefined)
    assert.equal(f.badges().length, 0)
  }
  for (const config of [f.ns(undefined), { ...f.ns(f.official), error: 'offline' }]) {
    await act(async () => f.config.set(config))
    assert.match(f.hint('a'), /unverified/)
    assert.doesNotMatch(f.hint('a'), /2×/)
    assert.equal(f.badges()[0]['data-peak-guard'], 'schedule')
  }
  await act(async () => f.models.a.set({ ...f.selection(), routable: false }))
  assert.equal(f.hint('a'), undefined)
  f.dispose()
})

test('account uses a separate namespace and releases its placeholder on unmount', async () => {
  const f = await fixture('zh')
  await act(async () => f.models.a.set(f.selection('deepseek-account')))
  assert.equal(f.badges()[0]['data-peak-guard'], 'schedule')
  await act(async () => f.config.set(f.ns(f.official, 'llm-deepseek-account')))
  assert.match(f.hint('a'), /2 倍/)
  f.dispose()
  assert.equal(f.entries.size, 0)
})

for (const count of [1, 20]) test(count + ' sessions share one timer with settings and ignore unchanged snapshots', async () => {
  const f = await fixture('ko', count)
  const p = f.panel()
  assert.equal(f.timers.size, 1)
  assert.equal(f.badges().length, count)
  const before = f.renders()
  await f.focus('2026-12-21T03:18:48Z')
  assert.equal(f.renders(), before)
  assert.equal(f.calls(), 2)
  assert.deepEqual([...f.timers.values()], [12000])
  await f.visible('2026-12-21T03:18:49Z', false)
  assert.equal(f.timers.size, 0)
  await f.visible('2026-12-21T04:30:00Z', true)
  assert.equal(f.badges().length, 0)
  assert.deepEqual([...f.timers.values()], [55000])
  await f.fire('2026-12-21T06:00:00Z')
  assert.equal(f.badges().length, count)
  p.change(0, 'off')
  assert.equal(f.entries.size, 0)
  assert.equal(p.fields()[1].props.disabled, true)
  p.close()
  assert.equal(f.timers.size, 1)
  f.sync(null)
  assert.equal(f.entries.size, count)
  assert.equal(f.timers.size, 1)
  f.dispose()
  assert.equal(f.timers.size, 0)
})

for (const lead of [5, 10, 30]) test(lead + ' minute advance boundary, peak transition and persistence', async () => {
  const f = await fixture()
  await f.focus('2026-12-21T00:00:00Z')
  const p = f.panel()
  assert.equal(p.fields()[1].props.value, 0)
  p.change(1, String(lead))
  assert.deepEqual([...f.timers.values()], [55000])
  const start = Date.parse('2026-12-21T01:00:00Z') - lead * 60000
  await f.fire(new Date(start - 1).toISOString())
  assert.deepEqual([...f.timers.values()], [1])
  assert.equal(f.entries.size, 0)
  await f.fire(new Date(start).toISOString())
  assert.equal(f.badges()[0]['data-peak-guard'], 'advance')
  assert.match(f.hint('a'), /부터/)
  assert.ok(f.badges()[0]['aria-label'].includes(lead + '분 남음'))
  await f.fire('2026-12-21T01:00:00Z')
  assert.equal(f.badges()[0]['data-peak-guard'], 'official')
  p.change(0, 'off')
  assert.equal(f.hint('a'), undefined)
  p.close()
  f.dispose()
  const restored = await fixture('ko', 1, f.saved())
  const panel = restored.panel()
  assert.equal(panel.fields()[0].props.value, 'off')
  assert.equal(panel.fields()[1].props.value, lead)
  panel.close()
  restored.dispose()
})

test('malformed storage, failed writes, unverified address and calendar expiry', async () => {
  const f = await fixture('en', 0, '{', true)
  const p = f.panel()
  p.change(1, '30')
  assert.match(p.message(), /window only/)
  await f.focus('2026-12-21T00:45:00Z')
  await act(async () => f.config.set(f.ns(undefined)))
  assert.match(f.hint('a'), /unverified/)
  assert.doesNotMatch(f.hint('a'), /2×/)
  await f.focus('2027-12-31T15:50:00Z')
  assert.equal(f.entries.size, 0)
  f.sync('{"enabled":"no","lead":45}')
  assert.equal(p.fields()[1].props.value, 0)
  p.close()
  f.dispose()
})

test('block is opt-in, survives reload, and only applies to confirmed peak sessions', async () => {
  const f = await fixture('ko', 0, '{"enabled":true,"lead":10}')
  const p = f.panel()
  assert.equal(p.fields()[0].props.value, 'warn')
  assert.equal(f.cells.size, 0)
  await f.focus('2026-12-21T00:55:00Z')
  await f.policy('enforce')
  p.change(0, 'block')
  assert.equal(f.cells.size, 0)
  await f.fire('2026-12-21T01:00:00Z')
  assert.equal(f.cells.size, 1)
  const cell = f.blocks.storeFor('a')
  const mine = cell.getSnapshot()
  assert.match(mine.reason, /다시 입력/)
  assert.equal(f.badges()[0]['data-peak-guard'], 'locked')
  assert.equal(f.hint('a'), undefined)
  await f.focus('2026-12-21T01:01:00Z')
  assert.equal(cell.getSnapshot().reason, mine.reason)
  await f.fire('2026-12-21T04:00:00Z')
  assert.equal(cell.getSnapshot(), undefined)
  await f.focus('2026-12-21T06:00:00Z')
  assert.ok(cell.getSnapshot())
  p.close()
  f.dispose()
  assert.equal(cell.getSnapshot(), undefined)
  assert.equal(cell.listeners.size, 0)
  const restored = await fixture('ko', 0, f.saved())
  assert.equal(restored.cells.size, 0)
  await restored.policy('enforce')
  assert.ok(restored.cells.get('a').getSnapshot())
  restored.dispose()
})

test('a foreign block always wins, including same-text replacement', async () => {
  const f = await fixture()
  const cell = f.blocks.storeFor('a')
  const foreign = { reason: 'Choose a model' }
  cell.set(foreign)
  const p = f.panel()
  await f.policy('enforce')
  p.change(0, 'block')
  assert.equal(cell.getSnapshot(), foreign)
  assert.equal(f.badges()[0]['data-peak-guard'], 'official')
  act(() => cell.set(undefined))
  const replacement = { reason: cell.getSnapshot().reason }
  act(() => cell.set(replacement))
  p.change(0, 'off')
  assert.equal(cell.getSnapshot(), replacement)
  p.close()
  f.dispose()
  assert.equal(cell.getSnapshot(), replacement)
})

test('selection, route, settings sync and holiday transitions release only our lock', async () => {
  const f = await fixture('en')
  const p = f.panel()
  await f.policy('enforce')
  p.change(0, 'block')
  const cell = f.cells.get('a')
  assert.ok(cell.getSnapshot())
  await act(async () => f.models.a.set(f.selection('other')))
  assert.equal(cell.getSnapshot(), undefined)
  await act(async () => f.models.a.set(f.selection()))
  assert.ok(cell.getSnapshot())
  await act(async () => f.config.set(f.ns(undefined)))
  assert.equal(cell.getSnapshot(), undefined)
  assert.match(f.hint('a'), /unverified/)
  await act(async () => f.config.set(f.ns(f.official)))
  assert.ok(cell.getSnapshot())
  await f.visible('2027-02-05T02:00:00Z',true)
  assert.equal(cell.getSnapshot(), undefined)
  await f.focus('2027-02-15T02:00:00Z')
  assert.ok(cell.getSnapshot())
  f.sync('{"enabled":true,"block":"true"}')
  assert.equal(cell.getSnapshot(), undefined)
  assert.equal(p.fields()[0].props.value, 'warn')
  p.close()
  f.dispose()
})

test('a host that copies block objects gets warnings only and no orphaned cells', async () => {
  const f = await fixture('en', 0, '{"enabled":true,"block":true}', false, true)
  assert.equal(f.cells.size, 0)
  await f.policy('enforce')
  assert.match(f.hint('a'), /Only warnings/)
  assert.equal(f.badges()[0]['data-peak-guard'], 'official')
  f.dispose()
})

test('rates and profile rules precede local controls with exception limits visible in every language', async () => {
  const form = store({ status: 'ready', writable: true, revision: 1, value: { policy: { schema: 1, mode: 'enforce' } } })
  const f = await fixture('en', 0, null, false, false, [], form)
  const panel = f.panel()
  try {
    await f.policy('enforce')
    await f.response({
      quota: { serial: 1, limit: 3, remaining: 2, next: 4 },
      exceptions: { version: 1, serial: 1, grants: [], once: [] },
    })
    for (const [index, lang] of ['ko', 'en', 'zh', 'hi', 'es', 'fr'].entries()) {
      act(() => localeButtons(panel)[index + 1].props.onClick())
      const t = require('../locale/' + lang + '.json')
      const content = panel.content()
      assert.doesNotMatch(content, /"type":"details"/)
      let previous = -1
      for (const text of [t.peak, t.protect, t.protectionScope, t.mode, t.scope, t.lead, t.quota, t.quotaHint, t.approvals]) {
        const pos = content.indexOf(JSON.stringify(text))
        assert.ok(pos > previous, lang + ' missing or out of order: ' + text)
        previous = pos
      }
    }
  } finally { panel.close(); f.dispose() }
})

test('host switch uses accepted profile state, independent of local choices', async () => {
  const initial = { status: 'ready', writable: true, revision: 1, value: { policy: { schema: 1, mode: 'observe' } } }
  const source = store(initial)
  const writes = []
  const form = { ...source, mutate: async (field, value) => {
    writes.push([field, value])
    return false
  } }
  const f = await fixture('en', 0, null, false, false, [], form)
  const panel = f.panel()
  assert.equal(panel.checkbox().checked, false)
  await act(async () => panel.checkbox().onChange({ target: { checked: true } }))
  assert.deepEqual(structuredClone(writes), [[[{ op: 'set', path: ['policy'], value: { schema: 1, mode: 'enforce' } }], 1]])
  assert.match(panel.content(), /could not be saved/)
  assert.equal(panel.checkbox().checked, false)
  act(() => source.set({ ...initial, writable: false, value: { policy: { schema: 1, mode: 'enforce' } } }))
  panel.change(0, 'off')
  assert.equal(panel.checkbox().checked, true)
  assert.equal(panel.checkbox().disabled, true)
  panel.close()
  f.dispose()
  assert.equal(source.listeners.size, 0)
})

test('missing composer service or badge slot keeps settings usable and creates no lock', async () => {
  for (const missing of ['conversation.input.right', 'modelDirectories', 'configForms', 'conversation']) {
    const f = await fixture('en', 0, '{"enabled":true,"block":true}', false, false, [missing])
    const p = f.panel()
    assert.match(p.content(), /Peak Guard/)
    assert.equal(f.cells.size, 0)
    p.close()
    f.dispose()
    assert.equal(f.timers.size, 0)
  }
})

test('missing placeholder leaves the badge, and calendar expiry clears the lock', async () => {
  const f = await fixture('en', 0, null, false, false, ['conversation.input.placeholder'])
  assert.equal(f.badges()[0]['data-peak-guard'], 'official')
  assert.equal(f.entries.size, 0)
  const p = f.panel()
  await f.policy('enforce')
  p.change(0, 'block')
  await f.focus('2027-12-31T01:30:00Z')
  assert.match(p.content(), /2028 calendar is missing/)
  assert.ok(f.cells.get('a').getSnapshot())
  await f.focus('2027-12-31T16:00:00Z')
  assert.match(p.content(), /Warnings and locking are disabled/)
  assert.equal(f.cells.get('a').getSnapshot(), undefined)
  assert.match(f.badges()[0].title, /Warnings and locking are disabled/)
  p.close()
  f.dispose()
})

test('24 legacy combinations preserve lead time without promoting a local lock to enforcement', async () => {
  for (const enabled of [false, true]) for (const display of ['off', 'warn', 'block']) {
    for (const lead of [0, 5, 10, 30]) {
      const f = await fixture('en', 0, JSON.stringify({ enabled: display !== 'off', block: display === 'block', lead }))
      const migrated = JSON.parse(f.saved())
      assert.deepEqual(migrated, { display: display === 'off' ? 'quiet' : 'warn', lockWhenDenied: display === 'block', lead })
      await f.policy(enabled ? 'enforce' : 'observe')
      assert.equal(!!f.cells.get('a')?.getSnapshot(), enabled && display === 'block')
      if (enabled) assert.match(f.badges()[0]['aria-label'], /host blocks|unlocks/)
      else if (display === 'off') assert.equal(f.badges().length, 0)
      f.dispose()
    }
  }
})

test('host time takes precedence and a lost connection drops only our own lock', async () => {
  const f = await fixture('en', 0, '{"enabled":true,"block":true}')
  await f.policy('enforce', 3600000)
  assert.equal(f.cells.size, 0)
  await f.policy('enforce')
  const cell = f.cells.get('a')
  assert.ok(cell.getSnapshot())
  await f.online(false)
  assert.equal(cell.getSnapshot(), undefined)
  assert.match(f.badges()[0].title, /Checking/)
  await f.online(true)
  assert.ok(cell.getSnapshot())
  const foreign = { reason: 'External lock' }
  act(() => cell.set(foreign))
  await f.online(false)
  assert.equal(cell.getSnapshot(), foreign)
  f.dispose()
})

test('a reply crossing peak start triggers one immediate fresh read before locking', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true,"lead":5}')
  try {
    await f.policy('enforce')
    const finish = f.hold()
    await f.focus('2026-12-21T00:59:59.975Z')
    const count = f.calls()
    f.elapse(50)
    await act(async () => finish()())
    assert.equal(f.calls(), count + 1)
    assert.equal(f.cursors.at(-1), undefined)
    assert.ok(f.cells.get('a').getSnapshot())
    assert.equal(f.timers.size, 1)
  } finally { f.dispose() }
})

test('expiry of the previous lease during a refresh supersedes the pending response', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true,"lead":5}')
  try {
    await f.policy('enforce')
    await f.focus('2026-12-21T00:59:59.900Z')
    const finish = f.hold()
    await f.focus('2026-12-21T00:59:59.975Z')
    const release = finish()
    const count = f.calls()
    assert.deepEqual([...f.timers.values()], [25])
    await f.fire('2026-12-21T01:00:00Z')
    assert.equal(f.calls(), count + 1)
    assert.ok(f.cells.get('a').getSnapshot())
    await act(async () => release())
    assert.ok(f.cells.get('a').getSnapshot())
    assert.equal(f.timers.size, 1)
  } finally { f.dispose() }
})

test('expired replies, incompatible contracts and late responses never re-lock a session', async () => {
  const f = await fixture('en', 0, '{"enabled":true,"block":true}')
  await f.policy('enforce')
  const cell = f.cells.get('a')
  assert.ok(cell.getSnapshot())
  for (const reply of [{ revision: 0 }, { protocol: 2 }, { generation: '' }, { validUntil: 0 }]) {
    await f.response(reply)
    assert.equal(cell.getSnapshot(), undefined)
    assert.match(f.badges()[0].title, /Checking/)
    await f.response({})
    assert.ok(cell.getSnapshot())
  }
  const unhold = f.hold()
  await f.response({})
  const release = unhold()
  await f.policy('observe')
  await act(async () => { release() })
  assert.equal(cell.getSnapshot(), undefined)
  assert.match(f.hint('a'), /2×/)
  f.dispose()
})

test('composer confirmation unlocks only A, revoke restores its lock and a stale model cannot inherit', async () => {
  const f = await fixture('en', 0, JSON.stringify({ display: 'warn', lockWhenDenied: true, lead: 0 }))
  await act(async () => f.models.b.set(f.selection()))
  await f.policy('enforce')
  await f.response({ exceptions: { version: 1, serial: 0, grants: [] } })
  const locked = id => !!f.cells.get(id)?.getSnapshot()
  assert.ok(locked('a') && locked('b'))
  const click = label => act(async () => {
    await f.buttons().find(button => button.children[0] === label).props.onClick()
  })
  await click('Allow multiple calls')
  assert.equal(locked('a'), false)
  assert.ok(locked('b'))
  assert.match(f.hint('a'), /allowed in this session/)
  assert.match(f.badges()[0]['aria-label'], /5 min/)
  await click('Revoke')
  assert.ok(locked('a') && locked('b'))
  await click('Allow multiple calls')
  act(() => f.models.a.set({ ...f.selection(), current: { provider: 'deepseek-official', model: 'other' } }))
  assert.ok(locked('a') && locked('b'))
  f.dispose()
})

test('one-call capability defaults to explicit consent and shared clock relocks after use', async () => {
  const f = await fixture('en', 0, JSON.stringify({ display: 'warn', lockWhenDenied: true, lead: 0 }))
  await f.policy('enforce')
  const exceptions = { version: 1, serial: 0, grants: [], once: [] }
  await f.response({ exceptions })
  const locked = () => !!f.cells.get('a')?.getSnapshot()
  assert.ok(locked())
  await act(async () => {
    await f.buttons().find(b => b.children[0] === 'Allow one call').props.onClick()
  })
  assert.equal(locked(), false)
  assert.match(f.hint('a'), /Next model call only/)
  assert.equal(f.timers.size, 1)
  assert.equal([...f.timers.values()][0], 2000)
  exceptions.serial++
  exceptions.once = []
  await f.fire('2026-12-21T03:18:32Z')
  assert.ok(locked())
  assert.equal([...f.timers.values()][0], 28000)
  f.dispose()
})

test('a shared balance updates and locks both sessions without losing revocation', async () => {
  const f = await fixture('en', 0, JSON.stringify({ display: 'warn', lockWhenDenied: true, lead: 0 }))
  await act(async () => f.models.b.set(f.selection()))
  await f.policy('enforce')
  const quota = { serial: 1, limit: 3, remaining: 1, next: 5 }
  const grants = ['a', 'b'].map(sessionId => ({
    ...f.selection().current, sessionId, until: Date.parse('2026-12-21T04:00Z'),
  }))
  await f.response({ quota, exceptions: { version: 1, serial: 2, grants, once: [] } })
  assert.match(f.hint('a'), /1 of 3 shared calls left/)
  assert.equal(f.timers.size, 1)
  assert.equal([...f.timers.values()][0], 2000)
  quota.serial++
  quota.remaining = 0
  await f.fire('2026-12-21T03:18:32Z')
  for (const id of ['a', 'b']) assert.match(f.cells.get(id).getSnapshot().reason, /0 of 3 shared calls left/)
  assert.deepEqual(f.buttons().map(b => b.children[0]), ['Revoke', 'Revoke'])
  assert.equal([...f.timers.values()][0], 28000)
  const panel = f.panel()
  assert.match(panel.content(), /0 of 3 shared calls left/)
  panel.close()
  f.dispose()
})

for (const count of [1, 20, 100]) test('selective updates with ' + count + ' sessions', async () => {
  const f = await fixture('en', count)
  try {
    await f.policy('enforce')
    const exceptions = { version: 1, serial: 0, grants: [], once: [] }
    await f.response({ exceptions })
    const grant = { ...f.selection().current, sessionId: 'session-0', until: Date.parse('2026-12-21T04:00Z') }
    for (const once of [[grant], []]) {
      f.commits.clear()
      exceptions.once = once
      exceptions.serial++
      await f.response({ exceptions })
      assert.equal(f.commits.size, 1)
      assert.ok(f.commits.has('session-0'))
      f.commits.clear()
      await f.response({ exceptions })
      assert.equal(f.commits.size, 0)
    }
    assert.equal(f.timers.size, 1)
  } finally { f.dispose() }
})

const issuedAt = Date.parse('2026-12-21T03:18:30Z')
const approval = { sessionId: 'a', provider: 'deepseek-official', model: 'deepseek-flash', until: issuedAt + 300000 }
const removal = {
  delta: 1, base: 'test:1', sequence: 2, issuedAt, validUntil: issuedAt + 60000,
  serial: 2, count: 0, drop: ['a'], grants: [], once: [],
}
const active = { sequence: 1, exceptions: { version: 1, serial: 1, grants: [], once: [approval] } }
const consumed = { sequence: 2, exceptions: { version: 1, serial: 2, grants: [], once: [] } }

test('a consumed approval relocks from a patch and reconnect requests one fresh projection', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true,"lead":0}')
  await f.policy('enforce')
  await f.response(active)
  assert.match(f.hint('a'), /Next model call/)
  const calls = f.calls()
  await f.patch(removal, consumed)
  assert.equal(f.calls(), calls + 1)
  assert.equal(f.cursors.at(-1), 'test:1')
  assert.ok(f.cells.get('a').getSnapshot())
  await f.online(false)
  await f.online(true)
  assert.equal(f.calls(), calls + 2)
  assert.equal(f.cursors.at(-1), undefined)
  assert.ok(f.cells.get('a').getSnapshot())
  f.dispose()
})

test('negative optional serials preserve denial across host restarts and numbered reads', async () => {
  for (const field of ['quota', 'exceptions']) {
    const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
    try {
      await f.policy('enforce')
      const quota = { serial: 2, next: 2, limit: 2, remaining: 1 }
      const valid = { ...active, generation: 'restart', quota }
      const invalid = structuredClone(valid)
      invalid[field].serial = -1
      for (const sequence of [1, 3]) {
        await f.response({ ...invalid, sequence })
        assert.ok(f.blocks.storeFor('a').getSnapshot(), field)
        assert.doesNotMatch(f.hint('a') ?? '', /Next model call only/)
        await f.response({ ...valid, sequence: sequence + 1 })
        assert.equal(f.blocks.storeFor('a').getSnapshot(), undefined)
        assert.match(f.hint('a'), /Next model call only/)
      }
      assert.equal(writes(f), 0)
    } finally { f.dispose() }
  }
})

test('malformed optional serials in a newer full decision preserve the denial after numbered reads', async () => {
  for (const field of ['quota', 'exceptions']) {
    const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
    try {
      await f.policy('enforce')
      const quota = { serial: 3, next: 2, limit: 2, remaining: 1 }
      const lock = () => f.blocks.storeFor('a').getSnapshot()
      await f.response({ ...consumed, quota })
      assert.ok(lock())
      const before = f.calls()
      const next = structuredClone({ ...active, sequence: 3, quota })
      next.exceptions.serial = 3
      delete next[field].serial
      await f.response(next)
      assert.ok(lock(), field)
      assert.equal(f.buttons().length, 0)
      assert.equal(f.calls(), before + 1)
      const stale = structuredClone({ ...active, sequence: 4, quota })
      stale.exceptions.serial = 4
      stale[field].serial = 1
      await f.response(stale)
      assert.doesNotMatch(f.hint('a') ?? '', /Next model call only/)
      assert.equal(f.buttons().length, 0)
      await f.response({ ...active, sequence: 5, quota, exceptions: { ...active.exceptions, serial: 4 } })
      assert.equal(lock(), undefined)
      assert.match(f.hint('a'), /Next model call only/)
      assert.equal(writes(f), 0)
    } finally { f.dispose() }
  }
})

test('numbered decisions still reject actual serial rollback and recover with a full read', async () => {
  for (const field of ['quota', 'exceptions']) {
    const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
    try {
      await f.policy('enforce')
      const current = { ...consumed, quota: { serial: 2, next: 2, limit: 2, remaining: 1 } }
      await f.response(current)
      const older = structuredClone({ ...current, sequence: 3 })
      older[field].serial = 0
      const before = f.calls()
      await f.patch(older, current)
      assert.deepEqual(f.cursors.slice(before), ['test:2', undefined])
      assert.ok(f.blocks.storeFor('a').getSnapshot())
      assert.equal(writes(f), 0)
    } finally { f.dispose() }
  }
})

test('invalid quota on a delta retries once, then a malformed full quota retains only the base denial', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true,"lead":0}')
  try {
    await f.policy('enforce')
    const quota = { serial: 1, next: 2, limit: 2, remaining: 1 }
    await f.response({ ...active, quota })
    assert.match(f.hint('a'), /Next model call/)
    const bad = { ...quota, serial: 2, remaining: 3 }
    const calls = f.calls()
    await f.patch({ ...removal, quota: bad }, { ...active, sequence: 2, quota: bad })
    assert.deepEqual(f.cursors.slice(calls), ['test:1', undefined])
    assert.ok(f.cells.get('a').getSnapshot())
    assert.equal(f.buttons().length, 0)
    assert.equal(f.timers.size, 1)
  } finally { f.dispose() }
})

test('gaps, reordering, wrong generation and incomplete patches recover once without reissuing', async () => {
  for (const bad of [{ sequence: 3 }, { sequence: 0 }, { base: 'old:1' }, { drop: [] }, { serial: 0 }]) {
    const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true,"lead":0}')
    await f.policy('enforce')
    await f.response(active)
    const calls = f.calls()
    await f.patch({ ...removal, ...bad }, consumed)
    assert.deepEqual(f.cursors.slice(calls), ['test:1', undefined])
    assert.ok(f.cells.get('a').getSnapshot())
    await f.response(consumed)
    assert.equal(f.cursors.at(-1), undefined)
    assert.equal(f.timers.size, 1)
    f.dispose()
  }
})

test('only spenders refresh on a debit, all affected sessions refresh on exhaustion', async () => {
  const f = await fixture('en', 20)
  await f.policy('enforce')
  const exceptions = { version: 1, serial: 1, grants: [{ ...approval, sessionId: 'session-0' }], once: [] }
  const quota = { serial: 1, limit: 2, remaining: 2, next: 2 }
  await f.response({ quota, exceptions })
  f.commits.clear()
  await f.response({ quota: { ...quota, remaining: 1, serial: 2 }, exceptions })
  assert.deepEqual([...f.commits.keys()], ['session-0'])
  f.commits.clear()
  await f.response({ quota: { ...quota, remaining: 0, serial: 3 }, exceptions })
  assert.equal(f.commits.size, 20)
  assert.equal(f.buttons().length, 1)
  assert.equal(f.buttons()[0].children[0], 'Revoke')
  f.dispose()
})

test('an unchanged composer pins the latest serial on open and cannot replay stale consent', async () => {
  const f = await fixture('en', 2)
  try {
    await f.policy('enforce')
    const exceptions = { version: 1, serial: 1, grants: [], once: [] }
    await f.response({ exceptions })
    const click = label => act(async () => {
      await f.buttons().find(b => b.children[0] === label).props.onClick()
    })
    await click('Allow this session')
    exceptions.once = [{ ...approval, sessionId: 'session-1' }]
    exceptions.serial++
    await f.response({ exceptions })
    await click('Allow one call')
    assert.equal(exceptions.serial, 2)
    assert.match(f.hint('session-0'), /blocks/)
    await click('Allow this session')
    await click('Allow one call')
    assert.equal(exceptions.serial, 3)
    assert.match(f.hint('session-0'), /Next model call/)
  } finally { f.dispose() }
})

test('settings can manage approvals without the composer and invalidate stale confirmations', async () => {
  const f = await fixture('en', 0, null, false, false, ['conversation.input.right'])
  const panel = f.panel()
  try {
    await f.policy('enforce')
    const exceptions = { version: 1, serial: 1, grants: [{ ...approval, sessionId: 'timed-session' }],
      once: [{ ...approval, sessionId: 'single-session' }] }
    const click = label => act(async () => {
      const button = panel.buttons().find(b => b.props['aria-label'] === label || b.children[0] === label)
      assert.ok(button, label)
      await button.props.onClick()
    })
    await f.response({ exceptions })
    assert.match(panel.content(), /timed-session/)
    assert.match(panel.content(), /single-session/)
    assert.doesNotMatch(panel.content(), /Revoke all/)
    await f.response({ exceptions, revokeAll: true })
    assert.match(panel.content(), /Next model call only/)
    assert.match(panel.content(), /Timed access/)
    await click('Revoke all')
    assert.match(panel.content(), /Revoke all 2 approvals/)
    await click('Cancel')
    assert.equal(exceptions.serial, 1)
    await click('Revoke all')
    exceptions.serial++
    exceptions.grants.push({ ...approval, sessionId: 'new-session' })
    await f.response({ exceptions, revokeAll: true })
    assert.doesNotMatch(panel.content(), /Revoke all 3 approvals/)
    await click('Revoke · timed-session')
    assert.doesNotMatch(panel.content(), /timed-session/)
    assert.match(panel.content(), /new-session/)
    await click('Revoke all')
    await click('Revoke all')
    assert.match(panel.content(), /No current approvals/)
    assert.deepEqual(exceptions.grants, [])
    assert.deepEqual(exceptions.once, [])
  } finally { panel.close(); f.dispose() }
})

const languageChoices = ['한국어', 'EN', '简体中文', 'हिन्दी', 'Español', 'Français']
const localeButtons = panel => panel.buttons().filter(b => b.props['aria-pressed'] !== undefined)

test('the first returning subscriber restores saved protection after a failed read without an edit', async () => {
  const saved = '{"display":"warn","lockWhenDenied":true,"lead":10}'
  const f = await fixture('en', 0, saved, false, false, [], undefined, 'en', [], true)
  f.dispose()
  f.restoreStorage()
  const p = f.panel()
  try {
    assert.equal(p.fields()[0].props.value, 'block')
    assert.equal(p.fields()[1].props.value, 10)
    assert.equal(p.message(), require('../locale/en.json').local)
    assert.equal(f.saved(), saved)
  } finally { p.close() }
})

test('resubscribing merges temporary edits without treating missing storage as a reset', async () => {
  for (const remote of [null, '{"display":"warn","lead":30}']) {
    const f = await fixture('en', 0, null, true)
    const first = f.panel()
    first.change(0, 'block')
    first.close()
    f.dispose()
    f.restoreStorage()
    f.writeBeforeStorageEvent(remote)
    const p = f.panel()
    try {
      assert.equal(p.fields()[0].props.value, 'block')
      assert.equal(p.fields()[1].props.value, remote ? 30 : 0)
      assert.equal(p.message(), require('../locale/en.json').temporary)
      assert.equal(JSON.parse(f.saved()).lockWhenDenied, remote ? undefined : false)
    } finally { p.close() }
  }
})

test('repairing malformed storage with a language edit keeps the active lock and reminders', async () => {
  const saved = { display: 'warn', lockWhenDenied: true, lead: 10, openrouter: true }
  const f = await fixture('en', 0, JSON.stringify(saved))
  const panel = f.panel()
  try {
    await f.policy('enforce')
    f.sync('{"display":')
    assert.ok(f.blocks.storeFor('a').getSnapshot())
    assert.equal(f.saved(), '{"display":')
    act(() => localeButtons(panel)[1].props.onClick())
    assert.deepEqual(JSON.parse(f.saved()), { ...saved, language: 'ko' })
    assert.equal(panel.fields()[0].props.value, 'block')
    assert.equal(panel.fields()[1].props.value, 10)
    assert.match(f.blocks.storeFor('a').getSnapshot().reason, /다시 입력/)
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('a recovered read restores saved lock and lead before applying a language edit', async () => {
  const saved = '{"display":"warn","lockWhenDenied":true,"lead":10}'
  const f = await fixture('en', 0, saved, false, false, [], undefined, 'en', [], true)
  const p = f.panel()
  try {
    await f.policy('enforce')
    assert.match(p.message(), /window only/)
    f.restoreStorage()
    act(() => localeButtons(p)[1].props.onClick())
    assert.deepEqual(JSON.parse(f.saved()), { ...JSON.parse(saved), language: 'ko' })
    assert.match(f.cells.get('a').getSnapshot().reason, /다시 입력/)
    assert.equal(p.fields()[1].props.value, 10)
  } finally { p.close(); f.dispose() }
})

test('a storage event cannot discard a temporary lock before storage recovers', async () => {
  for (const failRead of [true, false]) {
    const initial = '{"display":"warn","lockWhenDenied":false,"lead":0}'
    const f = await fixture('en', 0, initial, !failRead, false, [], undefined, 'en', [], failRead)
    const p = f.panel()
    try {
      await f.policy('enforce')
      p.change(0, 'block')
      const remote = { display: 'warn', lockWhenDenied: false, lead: 5, language: 'ko' }
      f.sync(JSON.stringify(remote))
      const lang = failRead ? 'en' : 'ko'
      assert.equal(p.message(), require('../locale/' + lang + '.json').temporary)
      assert.ok(f.cells.get('a').getSnapshot())
      assert.equal(f.saved(), JSON.stringify(remote))
      f.restoreStorage()
      p.change(1, '10')
      assert.deepEqual(JSON.parse(f.saved()), { ...remote, lockWhenDenied: true, lead: 10 })
      assert.match(f.cells.get('a').getSnapshot().reason, /다시 입력/)
    } finally { p.close(); f.dispose() }
  }
})

test('synced preferences retire matching temporary edits and respect a storage reset', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lead":0}', true)
  const p = f.panel()
  try {
    p.change(1, '10')
    f.sync('{"display":"warn","lead":10}')
    assert.equal(p.message(), require('../locale/en.json').local)
    f.sync('{"display":"warn","lead":5}')
    assert.equal(p.fields()[1].props.value, 5)
    p.change(1, '30')
    f.restoreStorage()
    f.sync(null)
    assert.equal(p.fields()[1].props.value, 0)
  } finally { p.close(); f.dispose() }
})

test('storage recovery merges only unsaved edits with newer persisted settings', async () => {
  for (const failRead of [true, false]) {
    const initial = '{"display":"warn","lockWhenDenied":false,"lead":0}'
    const f = await fixture('en', 0, initial, !failRead, false, [], undefined, 'en', [], failRead)
    const p = f.panel()
    try {
      act(() => localeButtons(p)[1].props.onClick())
      p.change(1, '5')
      assert.equal(f.saved(), initial)
      f.writeBeforeStorageEvent('{"display":"warn","lockWhenDenied":true,"lead":10}')
      f.restoreStorage()
      p.change(1, '30')
      assert.deepEqual(JSON.parse(f.saved()), { display: 'warn', lockWhenDenied: true, lead: 30, language: 'ko' })
    } finally { p.close(); f.dispose() }
  }
})

test('edits made before storage event delivery preserve other windows’ independent preferences', async () => {
  const initial = '{"display":"warn","lockWhenDenied":false,"lead":0}'
  const a = await fixture('en', 0, initial)
  const b = await fixture('en', 0, initial)
  const first = a.panel()
  const second = b.panel()
  try {
    await a.policy('enforce')
    await b.policy('enforce')
    first.change(0, 'block')
    first.change(1, '10')
    assert.ok(a.cells.get('a').getSnapshot())
    b.writeBeforeStorageEvent(a.saved())
    act(() => localeButtons(second)[1].props.onClick())
    assert.deepEqual(JSON.parse(b.saved()), { display: 'warn', lockWhenDenied: true, lead: 10, language: 'ko' })
    assert.ok(b.cells.get('a').getSnapshot())
    a.writeBeforeStorageEvent(b.saved())
    first.change(1, '30')
    b.sync(a.saved())
    assert.deepEqual(JSON.parse(a.saved()), { display: 'warn', lockWhenDenied: true, lead: 30, language: 'ko' })
    for (const f of [a, b]) assert.match(f.cells.get('a').getSnapshot().reason, /다시 입력/)
  } finally {
    first.close()
    second.close()
    a.dispose()
    b.dispose()
  }
})

test('manual language changes update the whole UI without altering policy or composing preferences', async () => {
  const f = await fixture('ko-KR', 0, '{"display":"warn","lockWhenDenied":true,"lead":10}')
  const panel = f.panel()
  try {
    await f.policy('enforce')
    await f.response({ exceptions: { version: 1, serial: 1, grants: [], once: [] } })
    const reads = f.calls()
    assert.deepEqual(localeButtons(panel).map(b => b.children[0]), ['자동', ...languageChoices])
    for (const [index, lang] of ['ko', 'en', 'zh', 'hi', 'es', 'fr'].entries()) {
      const labels = require('../locale/' + lang + '.json')
      act(() => localeButtons(panel)[index + 1].props.onClick())
      assert.ok(panel.content().includes(labels.meta.description))
      assert.ok(panel.content().includes(labels.noApprovals))
      assert.ok(localeButtons(panel)[index + 1].props['aria-pressed'])
      assert.equal(localeButtons(panel).filter(b => b.props['aria-pressed']).length, 1)
      assert.ok(f.buttons().some(b => b.children[0] === labels.onceConfirm))
      assert.equal(f.cells.get('a').getSnapshot().reason, labels.locked.replace('{time}',
        new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(Date.parse('2026-12-21T04:00Z'))))
      assert.deepEqual(JSON.parse(f.saved()), { display: 'warn', lockWhenDenied: true, lead: 10, language: lang })
    }
    assert.equal(f.calls(), reads)
    const restored = await fixture('en', 0, f.saved())
    assert.match(restored.hint('a'), /tarif/)
    restored.dispose()
    f.sync(JSON.stringify({ ...JSON.parse(f.saved()), language: 'es' }))
    assert.ok(panel.content().includes('Idioma'))
    act(() => localeButtons(panel)[0].props.onClick())
    assert.ok(panel.content().includes('자동'))
    assert.equal(JSON.parse(f.saved()).language, undefined)
  } finally { panel.close(); f.dispose() }
})

test('auto accepts regional tags, respects installed packs and ignores invalid saved languages', async () => {
  for (const [active, browser, locales, expected] of [
    ['hi-IN', 'fr', [], 'hi'], ['fr_CA', 'es', [], 'fr'], ['es-MX', 'en', [], 'es'],
    ['zh-Hans', 'en', [], 'zh'], ['en-US', 'fr-CA', [], 'fr'],
    ['en', 'fr-CA', [{ id: 'fr-FR' }], 'en'], ['de', 'de', [], 'en'],
  ]) {
    const f = await fixture(active, 0, '{"display":"warn","language":"constructor"}', false, false, [], undefined, browser, locales)
    const p = f.panel()
    assert.ok(p.content().includes(require('../locale/' + expected + '.json').meta.description))
    assert.ok(localeButtons(p)[0].props['aria-pressed'])
    p.close()
    f.dispose()
  }
})

test('an unsupported active locale falls back to English even with a supported browser language', async () => {
  const f = await fixture('de-DE', 0, null, false, false, [], undefined, 'fr-CA', [{ id: 'de-DE' }, { id: 'en' }])
  const panel = f.panel()
  try {
    assert.equal(JSON.parse(panel.content()).props.lang, 'en')
    assert.match(f.hint('a'), /API rates are/)
    act(() => localeButtons(panel)[6].props.onClick())
    assert.equal(JSON.parse(panel.content()).props.lang, 'fr')
    act(() => localeButtons(panel)[0].props.onClick())
    assert.equal(JSON.parse(panel.content()).props.lang, 'en')
    assert.match(f.hint('a'), /API rates are/)
  } finally { panel.close(); f.dispose() }
})

test('language selection survives a storage failure for the life of the window', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lead":5}', true)
  const panel = f.panel()
  act(() => localeButtons(panel)[4].props.onClick())
  assert.equal(panel.message(), require('../locale/hi.json').temporary)
  assert.match(f.hint('a'), /दोगुनी/)
  panel.close()
  const reopened = f.panel()
  assert.equal(localeButtons(reopened)[4].props['aria-pressed'], true)
  reopened.close()
  f.dispose()
})

test('balance updates reuse approval rows until their display or revocation state changes', async () => {
  let formats = 0
  const DateTimeFormat = new Proxy(Intl.DateTimeFormat, {
    construct(target, args) {
      const fmt = new target(...args)
      if (args[1]?.second) {
        const format = fmt.format
        Object.defineProperty(fmt, 'format', { value(ms) { formats++; return format(ms) } })
      }
      return fmt
    },
  })
  const f = await fixture('en', 0, null, false, false, [], undefined, 'en', [], false, { DateTimeFormat })
  const panel = f.panel()
  try {
    await f.policy('enforce')
    const grants = Array.from({ length: 100 }, (_, i) => ({ ...approval, sessionId: 'approval-' + i }))
    const exceptions = { version: 1, serial: 1, grants, once: [] }
    const update = serial => f.response({ exceptions, quota: { serial, limit: 21, next: 21, remaining: 21 - serial } })
    await update(0)
    assert.equal(formats, 100)
    for (let i = 1; i <= 20; i++) await update(i)
    assert.equal(formats, 100)
    assert.equal(panel.buttons().filter(b => b.children[0] === 'Revoke').length, 100)
    await update(21)
    assert.match(panel.content(), /Exceptions paused/)
    exceptions.serial++
    exceptions.grants = grants.slice(1)
    await update(21)
    assert.equal(panel.buttons().filter(b => b.children[0] === 'Revoke').length, 99)
    await clickChange(panel, 'Revoke')
    const body = JSON.parse(f.traffic.find(([, method]) => method === 'POST')[2])
    assert.equal(body.serial, 2)
    assert.equal(body.sessionId, 'approval-1')
    assert.equal(panel.buttons().filter(b => b.children[0] === 'Revoke').length, 98)
  } finally { panel.close(); f.dispose() }
})

test('composers share the end-time formatter across debits and replace it on zone or language changes', async () => {
  let zone = 'Asia/Seoul'
  let created = 0
  const DateTimeFormat = new Proxy(Intl.DateTimeFormat, {
    apply(target, receiver, args) {
      return Reflect.apply(target, receiver, [args[0], { timeZone: zone, ...args[1] }])
    },
    construct(target, args) {
      if (args[1]?.hourCycle === 'h23') created++
      return new target(args[0], { timeZone: zone, ...args[1] })
    },
  })
  const f = await fixture('en', 20, null, false, false, [], undefined, 'en', [], false, { DateTimeFormat })
  try {
    await f.policy('enforce')
    const grants = Array.from({ length: 20 }, (_, i) => ({
      ...approval, sessionId: 'session-' + i, until: approval.until + i * 60000,
    }))
    const exceptions = { version: 1, serial: 1, grants, once: [] }
    const quota = { serial: 1, limit: 10, next: 10, remaining: 10 }
    await f.response({ exceptions, quota })
    assert.equal(created, 1)
    assert.match(f.hint('session-0'), /12:23/)
    assert.match(f.hint('session-19'), /12:42/)
    await f.response({ exceptions, quota: { ...quota, serial: 2, remaining: 9 } })
    assert.match(f.hint('session-19'), /9 of 10/)
    assert.equal(created, 1)
    zone = 'UTC'
    await f.focus('2026-12-21T03:18:32Z')
    assert.match(f.hint('session-0'), /03:23/)
    assert.equal(created, 2)
    f.sync('{"display":"warn","language":"ko"}')
    assert.match(f.hint('session-19'), /03:42까지/)
    assert.equal(created, 3)
  } finally { f.dispose() }
})

test('timed approvals tick at their own exact minute boundaries on one shared timer', async () => {
  const f = await fixture('en', 3)
  try {
    await f.policy('enforce')
    const grants = [0, 1].map(i => ({
      ...approval, sessionId: 'session-' + i, until: approval.until + i * 7150,
    }))
    await f.response({ exceptions: { version: 1, serial: 1, grants, once: [] } })
    await f.fire('2026-12-21T03:19:00Z')
    await f.fire('2026-12-21T03:19:25Z') // ordinary 55-second renewal
    assert.deepEqual([...f.timers.values()], [5000])
    assert.match(f.badges()[0]['aria-label'], /5 min left/)
    f.commits.clear()
    const reads = f.calls()
    await f.fire('2026-12-21T03:19:30Z')
    assert.match(f.badges()[0]['aria-label'], /4 min left/)
    assert.match(f.badges()[1]['aria-label'], /5 min left/)
    assert.deepEqual([...f.commits.keys()], ['session-0'])
    assert.deepEqual([...f.timers.values()], [7150])
    f.commits.clear()
    await f.fire('2026-12-21T03:19:37.150Z')
    assert.match(f.badges()[1]['aria-label'], /4 min left/)
    assert.deepEqual([...f.commits.keys()], ['session-1'])
    assert.equal(f.calls(), reads)
    assert.equal(f.timers.size, 1)
    await f.focus('2026-12-21T03:20:00Z')
    await f.focus('2026-12-21T03:20:30Z')
    assert.match(f.badges()[0]['aria-label'], /3 min left/)
  } finally { f.dispose() }
})

test('Command Code warns and locks only Flash 1214, including on a weekday Chinese holiday', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true,"lead":5}')
  const cc = { provider: 'commandcode', model: 'deepseek/deepseek-v4.1-flash' }
  const choose = current => act(async () => f.models.b.set({ current, routable: true, pending: null }))
  const end = Date.parse('2027-02-05T04:00Z')
  const reply = action => f.response({
    commandcode: { state: 'peak', reason: 'window', nextChange: end },
    actions: { 'deepseek-official': 'allow', 'deepseek-account': 'bypass', commandcode: action },
  })
  try {
    const officialInput = f.blocks.storeFor('a')
    await choose(cc)
    await f.visible('2027-02-05T01:10Z', true)
    await reply('allow')
    assert.match(f.hint('b'), /2×/)
    assert.equal(f.hint('a'), undefined)
    await f.policy('enforce')
    await reply('deny')
    assert.match(f.cells.get('b').getSnapshot().reason, /2×/)
    assert.equal(officialInput.getSnapshot(), undefined)
    await choose({ ...cc, model: cc.model + '-ultrafast' })
    assert.equal(f.cells.get('b').getSnapshot(), undefined)
    assert.equal(f.hint('b'), undefined)
    await choose({ ...cc, provider: 'custom' })
    assert.equal(f.hint('b'), undefined)
  } finally { f.dispose() }
})

test('per-provider reminders are opt-in, persist separately and cannot lock or authorize', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
  const panel = f.panel()
  const choose = (provider, model) => act(async () => f.models.b.set({ current: { provider, model }, routable: true, pending: null }))
  const toggle = (name, checked) => act(() => panel.reminder(name).onChange({ target: { checked } }))
  try {
    await f.policy('enforce')
    const input = f.blocks.storeFor('b')
    for (const [id, label, model] of [
      ['opencode', 'OpenCode Zen', 'deepseek-v4.1-flash'],
      ['opencode-go', 'OpenCode Go', 'deepseek-v4.1-flash'],
      ['openrouter', 'OpenRouter', 'deepseek/deepseek-v4.1-flash-1214'],
      ['vercel', 'Vercel AI Gateway', 'deepseek/deepseek-v4.1-flash'],
      ['deepinfra', 'DeepInfra', 'deepseek-ai/DeepSeek-V4.1-Flash-1214'],
    ]) {
      await choose(id, model)
      assert.equal(f.hint('b'), undefined)
      assert.equal(panel.reminder(label).checked, false)
      toggle(label, true)
      assert.match(f.hint('b'), /unverified/)
      assert.doesNotMatch(f.hint('b'), /2×/)
      assert.equal(input.getSnapshot(), undefined)
      assert.equal(f.badges().at(-1)['data-peak-guard'], 'schedule')
      assert.equal(JSON.parse(f.saved())[id], true)
      await choose(id, model + '-other')
      assert.equal(f.hint('b'), undefined)
    }
    await choose('openrouter', 'deepseek/deepseek-v4.1-flash')
    assert.match(f.hint('b'), /unverified/)
    panel.change(0, 'off')
    assert.equal(f.hint('b'), undefined)
    panel.change(0, 'block')
    toggle('OpenRouter', false)
    assert.equal(f.hint('b'), undefined)
    assert.equal(JSON.parse(f.saved()).opencode, true)
    assert.equal(f.buttons().length, 0)
  } finally { panel.close(); f.dispose() }
})

test('Alibaba uses the holiday-aware projection while stale hosts cannot trigger a lock', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
  const input = f.blocks.storeFor('b')
  try {
    await f.policy('enforce')
    await act(async () => f.models.b.set({ current: { provider: 'alibaba-cn', model: 'deepseek-v4.1-flash-1214' }, routable: true, pending: null }))
    assert.equal(input.getSnapshot(), undefined)
    const reply = action => f.response({ actions: { 'deepseek-official': 'allow', 'deepseek-account': 'bypass', 'alibaba-cn': action } })
    await reply('deny')
    assert.match(input.getSnapshot().reason, /2×/)
    await f.visible('2027-02-05T01:10Z', true)
    await reply('allow')
    assert.equal(input.getSnapshot(), undefined)
    assert.equal(f.hint('b'), undefined)
  } finally { f.dispose() }
})

test('v1.8.1 composer locks the five protected IDs only on matching selections', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
  const input = f.blocks.storeFor('b')
  try {
    await f.policy('enforce')
    await f.response({
      commandcode: { state: 'peak', reason: 'window', nextChange: Date.parse('2026-12-21T04:00Z') },
      actions: { 'deepseek-official': 'deny', 'deepseek-account': 'deny', commandcode: 'deny', alibaba: 'deny', 'alibaba-cn': 'deny' },
    })
    for (const [provider, model, locked] of [
      ['deepseek-official', 'deepseek-flash', true], ['deepseek-account', 'deepseek-flash', true],
      ['commandcode', 'deepseek/deepseek-v4.1-flash', true], ['alibaba', 'deepseek-v4.1-flash', true],
      ['alibaba-cn', 'deepseek-v4.1-flash-1214', true], ['alibaba-cn', 'deepseek-v4.1-flash-1214x', false],
      ['unknown', 'deepseek-flash', false],
    ]) {
      await act(async () => f.models.b.set({ current: { provider, model }, routable: true, pending: null }))
      assert.equal(!!input.getSnapshot(), locked, provider)
    }
  } finally { f.dispose() }
})

test('the denial label opens diagnosis while a session without a badge retains its own trigger', async () => {
  const f = await fixture('ko')
  const t = require('../locale/ko.json')
  try {
    await f.policy('enforce')
    const triggers = f.triggers()
    assert.equal(triggers.length, 2)
    assert.deepEqual(triggers[0].children, [t.deniedBadge])
    assert.equal(triggers[0].parent.props['data-peak-guard'], 'official')
    assert.equal(triggers[1].props.value, t.meta.title)
    const before = f.traffic.length
    assert.ok(f.diagnose(0)().includes(t.denied.split('{time}')[1]))
    assert.equal(f.traffic.length, before)
  } finally { f.dispose() }
})

test('session reports track selection and connectivity without requests, locks or leaked identifiers', async () => {
  const f = await fixture('en')
  const d = require('../locale/en.json').diagnosis
  try {
    const before = f.traffic.length
    const a = f.diagnose(0)
    const b = f.diagnose(1)
    assert.ok(a().includes(d.observe))
    assert.ok(b().includes(d.unmatched))
    assert.equal(f.traffic.length, before)
    assert.equal(f.blocks.storeFor('a').getSnapshot(), undefined)
    await act(async () => f.models.b.set({ ...f.selection(), pending: f.selection().current }))
    assert.ok(b().includes(d.pending))
    await act(async () => f.models.b.set({ current: { provider: 'openrouter', model: 'deepseek/deepseek-v4.1-flash' }, routable: true, pending: null }))
    assert.ok(b().includes(d.reference))
    assert.match(b(), /OpenRouter/)
    await act(async () => f.models.b.set({ current: { provider: 'commandcode', model: 'deepseek/deepseek-v4.1-flash' }, routable: true, pending: null }))
    assert.ok(b().includes(d.unreported))
    await f.focus('2026-12-21T04:00:00Z')
    assert.ok(a().includes(d.offPeak))
    await act(async () => f.config.set(f.ns('https://relay.invalid')))
    assert.ok(a().includes(d.bypass))
    await act(async () => f.config.set(f.ns(undefined)))
    assert.ok(a().includes(d.unconfirmed))
    assert.doesNotMatch(a(), /2×/)
    await f.online(false)
    assert.ok(a().includes(d.unconfirmed))
    assert.ok(f.traffic.every(([url, method, body]) => url === './peak-guard/decision' && method === 'GET' && body === undefined))
  } finally { f.dispose() }
})

test('diagnosis distinguishes muted reminders, denial and a remaining single call without consuming it', async () => {
  const f = await fixture('en', 0, '{"display":"quiet","lockWhenDenied":false}')
  try {
    await f.policy('enforce')
    const a = f.diagnose(0)
    assert.match(a(), /blocks model calls/)
    assert.match(a(), /Mute reminders/)
    await f.response({ exceptions: { version: 1, serial: 1, grants: [], once: [approval] } })
    assert.match(a(), /Next model call only/)
    assert.equal(f.blocks.storeFor('a').getSnapshot(), undefined)
    assert.ok(f.traffic.every(([, method]) => method === 'GET'))
  } finally { f.dispose() }
})

test('settings group identical times but split on holidays and show missing calendar coverage', async () => {
  const f = await fixture('en')
  const panel = f.panel()
  const t = require('../locale/en.json')
  const cc = async nextChange => f.response({
    commandcode: { state: 'peak', reason: 'window', nextChange: Date.parse(nextChange) },
    actions: { 'deepseek-official': 'allow', 'deepseek-account': 'bypass', commandcode: 'allow' },
  })
  try {
    assert.ok(panel.content().includes(t.diagnosis.unreported))
    await cc('2026-12-21T04:00Z')
    assert.deepEqual(panel.times(), ['2026-12-21T04:00:00.000Z'])
    assert.ok(panel.content().includes(t.alibabaSchedule))
    await f.focus('2027-02-05T01:00Z')
    await cc('2027-02-05T04:00Z')
    assert.deepEqual(panel.times(), [new Date(evaluatePeak(Date.parse('2027-02-05T01:00Z')).nextChange).toISOString(), '2027-02-05T04:00:00.000Z'])
    assert.ok(panel.content().includes(t.holiday))
    await f.focus('2028-01-03T01:00Z')
    await cc('2028-01-03T04:00Z')
    assert.ok(panel.content().includes(t.expired))
    assert.deepEqual(panel.times(), ['2028-01-03T04:00:00.000Z'])
    assert.ok(panel.content().includes(t.alibabaSchedule))
  } finally { panel.close(); f.dispose() }
})

const clickChange = (view, label) => act(async () => {
  const button = view.buttons().find(b => b.children[0] === label)
  assert.ok(button && !button.props.disabled, label)
  await button.props.onClick()
})
const writes = f => f.traffic.filter(([, method]) => method === 'POST').length

test('owner guidance is localized from allowed reasons only, including empty legacy responses', async () => {
  const f = await fixture('en')
  try {
    await f.policy('enforce')
    await f.response({ exceptions: { version: 1, serial: 1, grants: [], once: [] } })
    for (const [status, reason, expected] of [
      [403, 'permission', /owner/], [409, 'window', /window/], [409, 'session', /active session/],
      [409, 'limit', /remaining calls/], [409, 'conflict', /latest state/], [503, 'storage', /quota record/],
      [409, null, /Change unconfirmed/], [400, 'private-path', /Change unconfirmed/],
    ]) {
      f.interceptPost(() => ({ status, headers: { get: name => name === 'X-Peak-Guard-Reason' ? reason : null } }))
      await clickChange(f, 'Allow this session')
      await clickChange(f, 'Allow one call')
      assert.match(f.notices()[0], expected)
    }
    assert.equal(writes(f), 8)
  } finally { f.dispose() }
})

test('lost replies require a fresh full read and never replay an approval', async t => {
  for (const scenario of ['active', 'consumed', 'other window revoked', 'restart', 'peak ended', 'not applied']) {
    await t.test(scenario, async () => {
      const f = await fixture('en')
      try {
        await f.policy('enforce')
        const exceptions = { version: 1, serial: 1, grants: [], once: [] }
        await f.response({ exceptions, sequence: 1 })
        f.interceptPost((input, snapshot) => {
          snapshot.sequence++
          if (scenario !== 'not applied') exceptions.serial++
          if (scenario === 'active') exceptions.once = [{ ...approval, until: input.peakEnd }]
          if (scenario === 'consumed' || scenario === 'other window revoked') exceptions.serial++
          if (scenario === 'restart') snapshot.generation = 'new'
          if (scenario === 'peak ended') f.elapse(input.peakEnd - issuedAt)
          throw Error('reply lost')
        })
        const finish = f.hold()
        await clickChange(f, 'Allow one call')
        assert.match(f.notices()[0], /Checking/)
        assert.equal(f.cursors.at(-1), undefined)
        const confirm = f.buttons().find(b => b.children[0] === 'Allow one call')
        if (scenario === 'peak ended') assert.equal(confirm, undefined)
        else assert.equal(confirm.props.disabled, true)
        await act(async () => finish()())
        assert.match(f.notices()[0], scenario === 'active' ? /matched/ : scenario === 'peak ended' ? /window changed/ : /Outcome unknown/)
        await f.online(true)
        assert.equal(writes(f), 1)
        if (scenario === 'consumed') {
          await clickChange(f, 'Allow this session')
          assert.equal(writes(f), 1)
          await clickChange(f, 'Allow one call')
          assert.equal(writes(f), 2)
        }
      } finally { f.dispose() }
    })
  }
})

test('composer and settings serialize revocation of the same approval in either order', async () => {
  for (const fromPanel of [true, false]) {
    const f = await fixture('en')
    const panel = f.panel()
    try {
      await f.policy('enforce')
      const exceptions = { version: 1, serial: 1, grants: [approval], once: [] }
      const quota = { serial: 1, limit: 2, next: 2, remaining: 2 }
      await f.response({ exceptions, quota })
      panel.limit('5')
      const done = Promise.withResolvers()
      f.interceptPost(() => done.promise)
      const composer = () => f.buttons().find(b => b.children[0] === 'Revoke')
      const settings = () => panel.buttons().find(b => b.props['aria-label'] === 'Revoke · a')
      const [first, second] = fromPanel ? [settings, composer] : [composer, settings]
      const queued = second().props.onClick
      act(() => { void first().props.onClick() })
      assert.equal(second().props.disabled, true)
      assert.equal(panel.buttons().find(b => b.children[0] === 'Save shared limit').props.disabled, false)
      act(() => { void queued() })
      assert.equal(writes(f), 1)
      exceptions.grants = []
      exceptions.serial++
      await act(async () => done.resolve({ status: 204 }))
      assert.equal(settings(), undefined)
      assert.equal(f.buttons().find(b => b.children[0] === 'Allow this session').props.disabled, false)
      assert.deepEqual(f.notices(), [])
      assert.doesNotMatch(panel.content(), /Change unconfirmed/)
    } finally { panel.close(); f.dispose() }
  }
})

test('limit drafts survive a hidden tab but never carry over to a changed limit or host', async () => {
  const f = await fixture('en')
  const panel = f.panel()
  try {
    const quota = { serial: 1, limit: 2, remaining: 2, next: 2 }
    await f.response({ quota })
    await clickChange(panel, 'Approvals & limit')
    panel.limit('5')
    await f.visible('2026-12-21T03:18:31Z', false)
    assert.equal(panel.buttons().some(b => b.children[0] === 'Save shared limit'), false)
    await f.visible('2026-12-21T03:18:32Z', true)
    assert.equal(panel.activePage(), 'Approvals & limit')
    assert.equal(panel.limitValue(), '5')
    await f.response({ quota: { ...quota, serial: 2, next: 3 } })
    assert.equal(panel.limitValue(), '3')
    panel.limit('7')
    await f.response({ generation: 'restart', quota: { ...quota, next: 3 } })
    assert.equal(panel.limitValue(), '3')
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('permission loss closes an empty access page without losing the rejection notice', async () => {
  for (const action of ['Revoke', 'Save shared limit']) {
    const f = await fixture('en')
    const panel = f.panel()
    try {
      await f.policy('enforce')
      const quota = { serial: 1, limit: 2, remaining: 2, next: 2 }
      const exceptions = { version: 1, serial: 1, grants: [approval], once: [] }
      await f.response({ quota, exceptions })
      await clickChange(panel, 'Approvals & limit')
      assert.equal(panel.activePage(), 'Approvals & limit')
      f.interceptPost((input, snapshot) => {
        delete snapshot.exceptions
        delete snapshot.quota
        return { status: 403, headers: { get: () => 'permission' } }
      })
      if (action === 'Save shared limit') panel.limit('5')
      await clickChange(panel, action)
      assert.equal(panel.activePage(), 'Rates')
      assert.equal(panel.buttons().some(b => b.children[0] === 'Approvals & limit'), false)
      assert.match(panel.content(), /Check profile owner and write permissions/)
      await clickChange(panel, 'Close')
      assert.doesNotMatch(panel.content(), /Check profile owner and write permissions/)
      await f.response({ quota })
      assert.equal(panel.limitValue(), '2')
      assert.equal(writes(f), 1)
    } finally { panel.close(); f.dispose() }
  }
})

test('a quota conflict blocks stale retries until refresh and preserves the draft and notice', async () => {
  const f = await fixture('en')
  const panel = f.panel()
  try {
    const quota = { serial: 1, limit: 2, next: 2, remaining: 2 }
    await f.response({ quota })
    panel.limit('5')
    quota.serial++
    quota.remaining--
    const attempts = []
    f.interceptPost(input => {
      attempts.push([input.quotaSerial, input.nextLimit])
      if (input.quotaSerial !== quota.serial) return { status: 409, headers: { get: () => 'conflict' } }
      quota.serial++
      quota.next = input.nextLimit
      return { status: 204 }
    })
    const save = () => panel.buttons().find(b => b.children[0] === 'Save shared limit')
    const queued = save().props.onClick
    const resume = f.hold()
    await clickChange(panel, 'Save shared limit')
    assert.match(panel.content(), /Review the latest state/)
    assert.equal(save().props.disabled, true)
    await act(async () => queued())
    assert.deepEqual(attempts, [[1, 5]])
    await act(async () => resume()())
    assert.match(panel.content(), /Review the latest state/)
    assert.equal(writes(f), 1)
    await clickChange(panel, 'Save shared limit')
    assert.deepEqual(attempts, [[1, 5], [2, 5]])
    assert.doesNotMatch(panel.content(), /Review the latest state/)
    assert.equal(quota.next, 5)
  } finally { panel.close(); f.dispose() }
})

test('a confirmed limit cannot be resubmitted while the new quota serial is in flight', async () => {
  const f = await fixture('en')
  const panel = f.panel()
  try {
    const quota = { serial: 1, limit: 2, next: 2, remaining: 2 }
    await f.response({ quota })
    f.interceptPost(input => {
      if (input.quotaSerial !== quota.serial) return { status: 409 }
      quota.next = input.nextLimit
      quota.serial++
      return { status: 204 }
    })
    const save = () => panel.buttons().find(b => b.children[0] === 'Save shared limit')
    panel.limit('5')
    const resume = f.hold()
    await clickChange(panel, 'Save shared limit')
    assert.equal(quota.next, 5)
    assert.equal(save().props.disabled, true)
    const finish = resume()
    await act(async () => finish())
    panel.limit('6')
    await clickChange(panel, 'Save shared limit')
    assert.equal(quota.next, 6)
    assert.equal(writes(f), 2)
    assert.doesNotMatch(panel.content(), /Change unconfirmed/)
  } finally { panel.close(); f.dispose() }
})

test('one-call approval stays busy until an authoritative delta replaces the stale controls', async () => {
  const f = await fixture('en')
  try {
    await f.policy('enforce')
    const exceptions = { version: 1, serial: 1, grants: [], once: [] }
    await f.response({ sequence: 1, exceptions })
    const resume = f.hold()
    await clickChange(f, 'Allow one call')
    assert.equal(exceptions.serial, 2)
    assert.equal(f.buttons().find(b => b.children[0] === 'Allow this session').props.disabled, true)
    const finish = resume()
    const before = f.calls()
    await f.patch({ ...removal, drop: [], count: 1, once: [[0, exceptions.once[0]]] }, { sequence: 2, exceptions })
    assert.deepEqual(f.cursors.slice(before), ['test:1'])
    await act(async () => finish())
    assert.equal(f.buttons().find(b => b.children[0] === 'Revoke').props.disabled, false)
    assert.equal(writes(f), 1)
    assert.deepEqual(f.notices(), [])
  } finally { f.dispose() }
})

test('lost quota and revocation responses survive control remount and match the latest state', async () => {
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await f.policy('enforce')
    const quota = { serial: 1, limit: 2, next: 2, remaining: 2 }
    const exceptions = { version: 1, serial: 1, grants: [approval], once: [] }
    await f.response({ quota, exceptions })
    f.interceptPost(input => {
      if ('nextLimit' in input) { quota.next = input.nextLimit; quota.serial++ }
      else { exceptions.grants = []; exceptions.serial++ }
      throw Error('reply lost')
    })
    panel.limit('5')
    await clickChange(panel, 'Save shared limit')
    assert.equal(quota.next, 5)
    assert.match(panel.content(), /matched the requested state/)
    await clickChange(panel, 'Revoke')
    assert.equal(panel.content().match(/matched the requested state/g).length, 2)
    assert.match(panel.content(), /No current approvals/)
    assert.equal(writes(f), 2)
  } finally { panel.close(); f.dispose() }
})

test('POST timeout and failed reconciliation leave no replay on reconnect', async () => {
  const f = await fixture('en')
  try {
    await f.policy('enforce')
    await f.response({ sequence: 1, exceptions: { version: 1, serial: 1, grants: [], once: [] } })
    let aborted = false
    f.interceptPost((input, snapshot, signal) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => { aborted = true; reject(Error('timeout')) })
    }))
    const submit = f.buttons().find(b => b.children[0] === 'Allow one call').props.onClick
    act(() => { void submit(); void submit() })
    assert.equal(writes(f), 1)
    const timeout = [...f.timers].find(([, delay]) => delay === 5000)[0]
    await f.online(false)
    await act(async () => timeout())
    assert.equal(aborted, true)
    assert.match(f.notices()[0], /Outcome unknown/)
    await f.online(true)
    assert.match(f.hint('a'), /blocks/)
    assert.equal(writes(f), 1)
  } finally { f.dispose() }
})

test('confirmed revocations relock only affected sessions before the follow-up read resolves', async () => {
  for (const all of [false, true]) {
    const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
    const panel = f.panel()
    try {
      await act(async () => f.models.b.set(f.selection()))
      await f.policy('enforce')
      const exceptions = { ...active.exceptions, grants: [{ ...approval, sessionId: 'b' }] }
      await f.response({ sequence: 1, exceptions, revokeAll: true })
      const locked = id => !!f.blocks.storeFor(id).getSnapshot()
      assert.ok(!locked('a') && !locked('b'))
      const resume = f.hold()
      if (all) {
        await clickChange(panel, 'Revoke all')
        await clickChange(panel, 'Revoke all')
      } else await clickChange(f, 'Revoke')
      assert.ok(locked('a'))
      assert.equal(locked('b'), all)
      assert.equal(f.buttons().filter(b => b.children[0] === 'Revoke').length, all ? 0 : 1)
      assert.equal(writes(f), 1)
      const finish = resume()
      await act(async () => finish())
      assert.ok(locked('a'))
      assert.equal(locked('b'), all)
      assert.deepEqual(f.notices(), [])
    } finally { panel.close(); f.dispose() }
  }
})

test('revocation after the last subscriber leaves refreshes the other window and releases the channel', async () => {
  const channels = new Set()
  class Channel {
    constructor(name) { this.name = name; channels.add(this) }
    postMessage(data) {
      for (const other of channels) {
        if (other !== this && other.name === this.name) other.onmessage({ data })
      }
    }
    close() { channels.delete(this) }
  }
  const open = () => fixture('en', 0, '{"display":"warn","lockWhenDenied":true}',
    false, false, [], undefined, 'en', [], false, Intl, Channel)
  const a = await open()
  const b = await open()
  const exceptions = { version: 1, serial: 1, grants: [approval], once: [] }
  try {
    for (const f of [a, b]) {
      await f.policy('enforce')
      await f.response({ exceptions })
      assert.match(f.hint('a'), /allowed in this session/)
    }
    const done = Promise.withResolvers()
    a.interceptPost(() => done.promise)
    const before = b.calls()
    act(() => { a.buttons().find(n => n.children[0] === 'Revoke').props.onClick() })
    a.dispose()
    assert.equal(channels.size, 1)
    exceptions.grants = []
    exceptions.serial++
    await act(async () => { done.resolve({ status: 204 }) })
    assert.equal(writes(a), 1)
    assert.equal(a.timers.size, 0)
    assert.equal(b.calls(), before + 1)
    assert.ok(b.blocks.storeFor('a').getSnapshot())
    assert.equal(b.hint('a'), undefined)
    assert.equal(writes(b), 0)
    assert.equal(channels.size, 1)
  } finally { b.dispose() }
  assert.equal(channels.size, 0)
})

test('channel failures do not interrupt local approval, refresh or disposal', async t => {
  for (const failure of ['open', 'post', 'close']) {
    await t.test(failure, async () => {
      const events = []
      function attempt(step) {
        events.push(step)
        if (step === failure) throw Error('Channel unavailable')
      }
      class Channel {
        constructor() { attempt('open') }
        postMessage() { attempt('post') }
        close() { attempt('close') }
      }
      const f = await fixture('en', 0, null, false, false, [], undefined, 'en', [], false, Intl, Channel)
      try {
        assert.equal(f.calls(), 1)
        await f.policy('enforce')
        await f.response({ exceptions: { version: 1, serial: 0, grants: [], once: [] } })
        await clickChange(f, 'Allow one call')
        assert.match(f.hint('a'), /Next model call only/)
        await f.focus('2026-12-21T04:00:00Z')
        assert.equal(f.hint('a'), undefined)
        assert.equal(writes(f), 1)
      } finally { f.dispose() }
      assert.deepEqual(events, failure === 'open' ? ['open'] : ['open', 'post', 'close'])
      assert.equal(f.timers.size, 0)
      assert.equal(f.config.listeners.size, 0)
    })
  }
})

test('overlapping focus reads share one GET but a completed mutation supersedes it', async () => {
  const f = await fixture('en')
  try {
    await f.policy('enforce')
    await f.response({ exceptions: { version: 1, serial: 0, grants: [], once: [] } })
    const before = f.calls()
    const release = f.hold()
    for (let i = 0; i < 5; i++) await f.focus('2026-12-21T03:18:31Z')
    assert.equal(f.calls(), before + 1)
    const finish = release()
    await clickChange(f, 'Allow one call')
    assert.equal(f.calls(), before + 2)
    assert.match(f.hint('a'), /Next model call only/)
    await act(async () => finish())
    assert.match(f.hint('a'), /Next model call only/)
    assert.equal(f.timers.size, 1)
    await f.focus('2026-12-21T03:18:32Z')
    assert.equal(f.calls(), before + 3)
  } finally { f.dispose() }
})

test('render counts across protected providers and independent windows', async t => {
  const providers = Object.keys(metered)
  for (const count of [1, 20, 100]) {
    const windows = []
    try {
      for (let w = 0; w < 3; w++) {
        const f = await fixture('en', count)
        windows.push(f)
        await f.policy('enforce')
        const grants = Array.from({ length: count }, (_, i) => {
          const provider = providers[i % providers.length]
          return { ...approval, sessionId: 'session-' + i, provider, model: metered[provider].models?.[0] ?? 'deepseek-flash' }
        })
        act(() => {
          for (const { sessionId, provider, model } of grants) {
            f.models[sessionId].set({ ...f.selection(), current: { provider, model } })
          }
        })
        const actions = Object.fromEntries(providers.map(id => [id, 'deny']))
        const commandcode = evaluatePeak(issuedAt)
        const exceptions = { version: 1, serial: 0, grants, once: [] }
        const refresh = () => f.response({ exceptions, actions, commandcode })
        const measure = async expected => {
          f.commits.clear()
          await refresh()
          const commits = [...f.commits.values()].reduce((a, b) => a + b, 0)
          assert.equal(commits, expected)
          return commits
        }
        const counts = []
        for (let i = 0; i < 6; i++) {
          exceptions.grants = grants
          exceptions.serial++
          await refresh()
          const same = await measure(0)
          exceptions.grants = grants.slice(1)
          exceptions.serial++
          const one = await measure(1)
          assert.ok(f.commits.has('session-0'))
          exceptions.grants = grants
          exceptions.serial++
          await refresh()
          exceptions.grants = []
          exceptions.serial++
          const clear = await measure(count)
          if (i) counts.push([same, one, clear])
        }
        t.diagnostic(JSON.stringify({ count, window: w + 1, rounds: counts.length, commitsPerRound: counts[0] }))
      }
    } finally { for (const f of windows) f.dispose() }
  }
})

test('local previews distinguish completion rates without mutating the host, locks or preferences', async () => {
  const f = await fixture('en', 0, JSON.stringify({ display: 'warn', lockWhenDenied: true, lead: 5 }))
  const panel = f.panel()
  try {
    await f.policy('enforce')
    const lock = f.cells.get('a').getSnapshot()
    assert.ok(lock)
    const before = [f.traffic.length, f.saved()]
    const date = new Date('2026-12-21T08:55:00+08:00')
    panel.planField('start', new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16))
    panel.planField('duration', '5')
    panel.planField('provider', 'alibaba')
    await clickChange(panel, 'Check schedule')
    const [start, end, first, minutes, candidate] = panel.result()
    assert.match(start, /Off-peak/)
    assert.match(end, /Peak/)
    assert.equal(first, 'None')
    assert.equal(minutes, '0')
    assert.ok(!start.startsWith(candidate))
    assert.match(panel.content(), /Alibaba Cloud uses response completion/)
    panel.planField('provider', 'openrouter')
    assert.deepEqual(panel.result(), [])
    await clickChange(panel, 'Check schedule')
    assert.match(panel.content(), /DeepSeek schedule for reference only/)
    assert.ok(start.startsWith(panel.result()[4]))
    panel.planField('duration', '1441')
    assert.deepEqual(panel.result(), [])
    assert.equal(panel.buttons().find(b => b.children[0] === 'Check schedule').props.disabled, true)
    assert.deepEqual([f.traffic.length, f.saved()], before)
    assert.equal(f.cells.get('a').getSnapshot(), lock)
    await f.online(false)
    panel.planField('duration', '90')
    await clickChange(panel, 'Check schedule')
    assert.equal(panel.result()[3], '85')
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('an unrelated shorter grant cannot confirm a lost timed approval, including near the peak end', async () => {
  for (const [requested, actual, matched] of [[30, 5, false], [15, 5, false], [15, 15, true], [30, 30, true]]) {
    const f = await fixture('en')
    try {
      await f.policy('enforce')
      const exceptions = { version: 1, serial: 4, grants: [], once: [] }
      await f.response({ exceptions })
      await f.focus('2026-12-21T03:40:00Z')
      await clickChange(f, 'Allow this session')
      f.duration(String(requested))
      let received
      f.interceptPost(input => {
        received = input.minutes
        exceptions.serial++
        exceptions.grants = [{ ...approval, until: Math.min(input.peakEnd, input.peakEnd + (actual - 20) * 60000) }]
        throw Error('no response')
      })
      await clickChange(f, 'Allow multiple calls')
      assert.equal(received, requested)
      assert.match(f.notices()[0], matched ? /matched/ : /Outcome unknown/)
      assert.equal(writes(f), 1)
    } finally { f.dispose() }
  }
})

test('local schedule continues across a holiday boundary offline without confirming protection', async () => {
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await f.focus('2027-02-05T00:59:00Z')
    await f.online(false)
    const calls = f.calls()
    assert.match(panel.content(), /Host decision unconfirmed/)
    assert.ok(panel.times().includes('2027-02-05T01:00:00.000Z'))
    assert.deepEqual([...f.timers.values()], [60000])
    // A wall-clock correction can leave time on the clock when the timer fires.
    await f.fire('2027-02-05T00:59:50Z')
    assert.ok(panel.times().includes('2027-02-05T01:00:00.000Z'))
    assert.deepEqual([...f.timers.values()], [10000])
    await f.fire('2027-02-05T01:00:00Z')
    assert.ok(panel.times().includes('2027-02-05T04:00:00.000Z'))
    assert.match(panel.content(), /Chinese public holiday/)
    assert.equal(f.calls(), calls)
    assert.equal(f.blocks.storeFor('a').getSnapshot(), undefined)
  } finally { panel.close(); f.dispose() }
  assert.equal(f.timers.size, 0)
})

test('approval dialogs show billing timing for the selected model in each language', async () => {
  for (const lang of ['en', 'ko', 'zh', 'hi', 'es', 'fr']) {
    const f = await fixture(lang)
    try {
      const t = require('../locale/' + lang + '.json')
      await f.policy('enforce')
      await f.response({ actions: { 'deepseek-official': 'deny', 'deepseek-account': 'bypass', alibaba: 'deny' },
        exceptions: { version: 1, serial: 0, grants: [], once: [] } })
      assert.ok(f.consent().includes(t.planner.unspecified))
      act(() => f.models.a.set({ ...f.selection(), current: { provider: 'alibaba', model: 'deepseek-v4.1-flash' } }))
      assert.ok(f.consent().includes(t.planner.completion))
      f.duration('5')
      assert.ok(f.consent().includes(t.planner.completion))
      assert.equal(writes(f), 0)
    } finally { f.dispose() }
  }
})

test('local timeline positions the host clock inside a peak and hides the marker offline', async () => {
  const f = await fixture('en')
  const panel = f.panel()
  try {
    const stamp = Date.parse('2026-12-21T02:10:00Z')
    await f.focus(new Date(stamp).toISOString())
    const [track] = panel.tracks()
    const midnight = new Date(stamp).setHours(0, 0, 0, 0)
    const length = new Date(midnight).setHours(24) - midnight
    const position = parseFloat(track.marker)
    assert.ok(Math.abs(position - 100 * (stamp - midnight) / length) < 1e-6)
    assert.ok(track.spans.some(s => parseFloat(s.left) <= position && parseFloat(s.left) + parseFloat(s.width) > position))
    await f.online(false)
    assert.ok(panel.tracks().every(t => !t.marker))
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('malformed optional fields cannot unlock a denied composer or discard a valid host decision', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
  const panel = f.panel()
  try {
    await f.policy('enforce')
    const quota = { serial: 1, limit: 2, next: 2, remaining: 1 }
    const lock = () => f.blocks.storeFor('a').getSnapshot()
    for (const invalid of [false, 0, '', null]) {
      await f.response({ quota, exceptions: invalid })
      assert.ok(lock())
      assert.match(panel.content(), /1 of 2 shared calls left/)
      assert.equal(f.buttons().length, 0)

      await f.response({ quota: invalid, exceptions: active.exceptions })
      assert.ok(lock())
      assert.doesNotMatch(panel.content(), /Session approvals/)
      assert.equal(f.buttons().length, 0)
    }
    // Hosts without quota support omit the field; their approvals remain valid.
    await f.response(active)
    assert.equal(lock(), undefined)
    assert.match(f.hint('a'), /Next model call only/)
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('invalid grants keep the base denial and never reach the approval list', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
  const panel = f.panel()
  try {
    await f.policy('enforce')
    const lock = () => f.blocks.storeFor('a').getSnapshot()
    assert.ok(lock())
    for (const invalid of [
      { once: [null] },
      { grants: [{ ...approval, sessionId: {} }] },
      { grants: [approval], once: [approval] },
      { grants: [approval, approval] },
    ]) {
      await f.response({ exceptions: { version: 1, serial: 1, grants: [], once: [], ...invalid } })
      assert.ok(lock())
      assert.doesNotMatch(panel.content(), /Session approvals/)
      assert.equal(f.buttons().length, 0)
    }
    await f.response(active)
    assert.equal(lock(), undefined)
    assert.match(panel.content(), /Session approvals/)
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('malformed optional availability flags cannot authorize grants on delta or full reads', async () => {
  for (const unavailable of [0, null, '', 'false']) {
    const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
    try {
      await f.policy('enforce')
      const quota = { serial: 1, next: 2, limit: 2, remaining: 1, unavailable: false }
      await f.response({ ...active, quota })
      assert.match(f.hint('a'), /Next model call only/)
      const bad = { ...quota, serial: 2, unavailable }
      const before = f.calls()
      await f.patch({ ...removal, drop: [], count: 1, serial: 1, quota: bad },
        { ...active, sequence: 2, quota: bad })
      assert.deepEqual(f.cursors.slice(before), ['test:1', undefined])
      assert.ok(f.blocks.storeFor('a').getSnapshot())
      assert.equal(f.buttons().length, 0)
      await f.response({ ...active, sequence: 3, quota: { ...quota, serial: 3 } })
      assert.equal(f.blocks.storeFor('a').getSnapshot(), undefined)
      assert.match(f.hint('a'), /Next model call only/)
      assert.equal(writes(f), 0)
    } finally { f.dispose() }
  }
})

test('an unavailable ledger overrides a stale positive balance without losing the pause reason', async () => {
  const f = await fixture('en', 0, '{"display":"warn","lockWhenDenied":true}')
  const panel = f.panel()
  try {
    await f.policy('enforce')
    const quota = { serial: 1, next: 2, limit: 2, remaining: 1 }
    await f.response({ ...active, quota })
    assert.match(f.hint('a'), /Next model call/)
    const paused = { ...quota, serial: 2, unavailable: true }
    const before = f.calls()
    await f.patch({ ...removal, drop: [], count: 1, serial: 1, quota: paused },
      { ...active, sequence: 2, quota: paused })
    assert.deepEqual(f.cursors.slice(before), ['test:1', undefined])
    assert.match(f.cells.get('a').getSnapshot().reason, /Exceptions paused/)
    assert.match(panel.content(), /Exceptions paused/)
    assert.doesNotMatch(f.diagnose(0)(), /Next model call/)
    await f.response({ ...active, sequence: 3, quota: { ...quota, serial: 3 } })
    assert.equal(f.cells.get('a').getSnapshot(), undefined)
    assert.match(f.hint('a'), /Next model call/)
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('offline rates clear weekend labels at Beijing midnight before the next peak', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'Asia/Seoul'
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await f.focus('2026-12-20T15:59:00Z')
    await f.online(false)
    const calls = f.calls()
    assert.match(panel.content(), /"Weekend"/)
    assert.deepEqual([...f.timers.values()], [60000])
    await f.fire('2026-12-20T16:00:00Z')
    assert.doesNotMatch(panel.content(), /"Weekend"/)
    assert.ok(panel.times().includes('2026-12-21T01:00:00.000Z'))
    assert.deepEqual([...f.timers.values()], [9 * 3600000])
    assert.equal(f.calls(), calls)
  } finally { panel.close(); f.dispose() }
  assert.equal(f.timers.size, 0)
})

test('offline rates recompute on visibility alone after a clock correction crosses a peak', async () => {
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await f.focus('2026-12-21T04:01:00Z')
    await f.online(false)
    assert.deepEqual(panel.times(), ['2026-12-21T06:00:00.000Z'])
    await f.visible('2026-12-21T04:01:01Z', false)
    assert.equal(f.timers.size, 0)
    await f.visible('2026-12-21T03:59:00Z', true)
    assert.deepEqual(panel.times(), ['2026-12-21T04:00:00.000Z'])
    assert.ok([...f.timers.values()].includes(60000))
    assert.match(panel.content(), /Host decision unconfirmed/)
    assert.equal(f.blocks.storeFor('a').getSnapshot(), undefined)
  } finally { panel.close(); f.dispose() }
  assert.equal(f.timers.size, 0)
})

test('offline daily rates use the new device time zone on focus', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'Asia/Seoul'
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await f.focus('2026-12-21T03:59:00Z')
    await f.online(false)
    assert.match(panel.content(), /10:00–13:00/)
    process.env.TZ = 'UTC'
    await f.focus('2026-12-21T03:59:01Z')
    assert.match(panel.content(), /01:00–04:00/)
    assert.doesNotMatch(panel.content(), /10:00–13:00/)
    assert.equal(panel.tracks()[0].spans[0].left, 100 / 24 + '%')
    assert.ok(f.timers.size > 0)
    assert.ok([...f.timers.values()].includes(59000))
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('comparison rows carry the provider into a local plan and preserve edits across pages', async () => {
  const f = await fixture('en')
  const panel = f.panel()
  try {
    const before = f.traffic.length
    assert.equal(panel.activePage(), 'Rates')
    await clickChange(panel, 'Alibaba Cloud')
    assert.equal(panel.activePage(), 'Planner')
    assert.equal(panel.fields().find(n => n.props.name === 'peak-provider').props.value, 'alibaba')
    const start = new Date('2026-12-21T02:10:00Z')
    panel.planField('start', new Date(+start - start.getTimezoneOffset() * 60000).toISOString().slice(0, 16))
    await clickChange(panel, '90 min')
    assert.equal(panel.result()[3], '90')
    await clickChange(panel, 'Use this start')
    assert.equal(panel.result()[3], '0')
    assert.equal(panel.slider().value, Date.parse('2026-12-21T04:00:00Z'))
    act(() => panel.slider().onChange({ currentTarget: { valueAsNumber: +start } }))
    await clickChange(panel, 'Reminders')
    await clickChange(panel, 'Planner')
    assert.equal(panel.slider().value, +start)
    assert.equal(panel.result()[3], '90')
    assert.equal(f.traffic.length, before)
  } finally { panel.close(); f.dispose() }
})

test('incomplete calendar coverage never looks like an all-off-peak day in a work preview', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'UTC'
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await clickChange(panel, 'Planner')
    panel.planField('start', '2027-12-31T02:10')
    await clickChange(panel, '90 min')
    assert.equal(panel.result()[3], '90')
    assert.equal(panel.planTracks().length, 0)
    panel.planField('provider', 'commandcode')
    await clickChange(panel, 'Check schedule')
    assert.equal(panel.planTracks()[0].findAllByType('span').length, 2)
    panel.planField('provider', 'deepseek')
    panel.planField('start', '2027-12-26T02:10')
    await clickChange(panel, 'Check schedule')
    assert.equal(panel.result()[3], '0')
    assert.equal(panel.planTracks()[0].findAllByType('span').length, 0)
  } finally { panel.close(); f.dispose() }
})

test('planner only offers candidates within the local input year range', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'Pacific/Kiritimati'
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await clickChange(panel, 'Planner')
    panel.planField('provider', 'commandcode')
    panel.planField('start', '9999-12-31T20:30')
    await clickChange(panel, '90 min')
    assert.match(panel.result()[4], /Jan 1.*00:00/)
    assert.equal(panel.buttons().some(b => b.children[0] === 'Use this start'), false)
    assert.equal(panel.slider().value, Date.parse('9999-12-31T06:30Z'))
    panel.planField('start', '9999-12-31T15:30')
    await clickChange(panel, '90 min')
    await clickChange(panel, 'Use this start')
    assert.equal(panel.slider().value, Date.parse('9999-12-31T04:00Z'))
    assert.equal(panel.result()[3], '0')
  } finally { panel.close(); f.dispose() }
})

test('the start slider can move back after the task crosses the calendar boundary', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'UTC'
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await clickChange(panel, 'Planner')
    panel.planField('start', '2027-12-31T14:30')
    await clickChange(panel, '90 min')
    const start = panel.slider().value
    assert.equal(panel.result()[3], '0')
    act(() => panel.slider().onChange({ currentTarget: { valueAsNumber: start + 60000 } }))
    assert.equal(panel.result()[3], require('../locale/en.json').unknown)
    assert.equal(panel.slider().value, start + 60000)
    act(() => panel.slider().onChange({ currentTarget: { valueAsNumber: start } }))
    assert.equal(panel.result()[3], '0')
    assert.equal(panel.slider().value, start)
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('default planner time preserves both occurrences of a repeated minute before any edits', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'America/New_York'
  for (const [hour, finish] of [['05', '02:00'], ['06', '03:00']]) {
    const f = await fixture('en')
    await f.focus('2026-11-01T' + hour + ':30:45.123Z')
    const panel = f.panel()
    try {
      await clickChange(panel, 'Planner')
      await clickChange(panel, 'Check schedule')
      assert.equal(panel.slider().value, Date.parse('2026-11-01T' + hour + ':30:00Z'))
      assert.ok(panel.result()[1].includes(finish))
      assert.equal(writes(f), 0)
    } finally { panel.close(); f.dispose() }
  }
})

test('planner slider spans the local DST day and retains the second occurrence of a repeated time', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'America/New_York'
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await clickChange(panel, 'Planner')
    for (const [start, length] of [['2026-03-08T01:30', 23], ['2026-11-01T01:30', 25]]) {
      panel.planField('start', start)
      await clickChange(panel, 'Check schedule')
      const { min, max, step } = panel.slider()
      assert.equal(max - min + step, length * 3600000)
    }
    const second = Date.parse('2026-11-01T06:30:00Z')
    act(() => panel.slider().onChange({ currentTarget: { valueAsNumber: second } }))
    assert.equal(panel.slider().value, second)
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('quota-only updates do not reformat the entire provider comparison', async () => {
  let count = 0
  const DateTimeFormat = new Proxy(Intl.DateTimeFormat, {
    construct(target, args) {
      const formatter = new target(...args)
      if (args[1]?.weekday) {
        const format = formatter.format
        Object.defineProperty(formatter, 'format', { value(ms) { count++; return format(ms) } })
      }
      return formatter
    },
  })
  const f = await fixture('en', 0, null, false, false, [], undefined, 'en', [], false, { DateTimeFormat })
  const panel = f.panel()
  try {
    const initial = count
    assert.ok(initial > 0)
    for (let serial = 1; serial <= 20; serial++) {
      await f.response({ quota: { serial, next: 21, limit: 21, remaining: 21 - serial } })
    }
    assert.equal(count, initial)
    assert.match(panel.content(), /1 of 21 shared calls left/)
    await f.focus('2026-12-21T04:00:00Z')
    assert.ok(count > initial)
  } finally { panel.close(); f.dispose() }
})

test('first preview and duration presets use the current device zone without a focus event', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'Asia/Seoul'
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await f.online(false)
    panel.planField('start', '2026-12-21T11:30')
    process.env.TZ = 'UTC'
    await clickChange(panel, 'Check schedule')
    assert.equal(panel.slider().value, Date.parse('2026-12-21T11:30Z'))
    assert.match(panel.result()[0], /11:30 .*Off-peak/)
    assert.match(panel.result()[1], /13:00 .*Off-peak/)
    process.env.TZ = 'Asia/Seoul'
    await clickChange(panel, '30 min')
    assert.equal(panel.slider().value, Date.parse('2026-12-21T02:30Z'))
    assert.match(panel.result()[0], /11:30 .*Peak/)
    assert.match(panel.result()[1], /12:00 .*Peak/)
    assert.equal(panel.result()[3], '30')
  } finally { panel.close(); f.dispose() }
})

test('an offline preview follows a zone change on visibility alone', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'Asia/Seoul'
  const f = await fixture('en')
  const panel = f.panel()
  try {
    await f.online(false)
    panel.planField('start', '2026-12-21T11:30')
    await clickChange(panel, 'Check schedule')
    assert.equal(panel.result()[3], '90')
    await f.visible('2026-12-21T03:18:31Z', false)
    process.env.TZ = 'UTC'
    await f.visible('2026-12-21T03:18:32Z', true)
    assert.equal(panel.slider().value, Date.parse('2026-12-21T11:30Z'))
    assert.match(panel.result()[0], /11:30 .*Off-peak/)
    assert.equal(panel.result()[3], '0')
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})

test('an open preview follows the same wall-clock input after a device time-zone change', async t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'Asia/Seoul'
  const f = await fixture('en')
  const panel = f.panel()
  try {
    panel.planField('start', '2026-12-21T11:30')
    await clickChange(panel, 'Check schedule')
    assert.match(panel.result()[0], /11:30 .*Peak/)
    assert.equal(panel.result()[3], '90')
    process.env.TZ = 'UTC'
    await f.focus('2026-12-21T03:18:31Z')
    assert.match(panel.result()[0], /11:30 .*Off-peak/)
    assert.equal(panel.result()[3], '0')
    assert.ok(panel.result()[0].startsWith(panel.result()[4]))

    await f.online(false)
    process.env.TZ = 'Asia/Seoul'
    await f.focus('2026-12-21T03:18:32Z')
    assert.match(panel.result()[0], /11:30 .*Peak/)
    assert.equal(panel.result()[3], '90')
    process.env.TZ = 'UTC'
    await clickChange(panel, 'Check schedule')
    assert.match(panel.result()[0], /11:30 .*Off-peak/)
    assert.equal(panel.result()[3], '0')
    assert.equal(writes(f), 0)
  } finally { panel.close(); f.dispose() }
})
