import test from 'node:test'
import { cursor, merge } from '../src/shared/updates.ts'
import { syncBuiltinESMExports } from 'node:module'
import fs, { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import DeepSeekAuth from '@deepseek-ai/dsh-deepseek-auth'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import { LlmAdapter, resolveRetryPolicy, createUserMessage } from '@deepseek-ai/dsh-llm'
import * as retry from '@deepseek-ai/dsh-llm-retry'
import { apply } from '../dist/index.js'

const peak = Date.parse('2026-12-21T01:00:00Z')
const standard = Date.parse('2026-12-21T04:00:00Z')
const provider = 'deepseek-official'
const model = 'deepseek-flash'

async function setup(ctx, t) {
  const options = { enabled: true, official: true, time: peak }
  t.mock.method(Date, 'now', () => options.time)
  await ctx.plugin(DeepSeekAuth)
  for (const [kind, route] of [['api-key', provider], ['account', 'deepseek-account']]) {
    const disconnect = ctx.deepseekAuth.connect(kind, route, () => ({
      baseURL: options.official ? 'https://api.deepseek.com/anthropic' : 'https://relay.invalid',
    }))
    t.after(disconnect)
  }
  apply(ctx, { policy: { get: () => ({ schema: 1, mode: options.enabled ? 'enforce' : 'observe' }) } })
  return options
}

class Counter extends LlmAdapter {
  count = 0
  async resolveModel(provider, id) { return { provider, id, name: id } }
  providerRetryPolicy() {
    return resolveRetryPolicy({ mode: 'always', backoff: { initialDelayMs: 50, maxDelayMs: 50, jitterRatio: 0 } }, 'test')
  }
  async *stream() {
    this.count++
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}

test('Harness agent loop stops before adapter dispatch even with always-retry', {timeout: 8000}, async t => {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(AgentLoop, {})
  const adapter = new Counter()
  ctx.llm.registerAdapter([provider], adapter)
  await ctx.plugin(retry)
  const options = await setup(ctx, t)
  const agent = await ctx.agentLoop.create('guard-session', { provider, model })
  const errors = []
  ctx.on('agent/error', ({ error }) => errors.push(error))
  const safety = setTimeout(() => agent.cancel({ kind: 'user' }), 2000)
  try {
    agent.followup(createUserMessage({ content: [{ type: 'text', text: 'offline test' }], source: { kind: 'user' } }))
    await agent.whenIdle()
    assert.equal(adapter.count, 0)
    const events = agent.session.snapshotEvents()
    assert.equal(events.filter(e => e.type === 'llm/retry').length, 0)
    assert.equal(events.filter(e => e.type === 'assistant/attempt').length, 1)
    assert.equal(errors[0]?.code, 'PEAK_GUARD_BLOCKED')
    options.enabled = false
    await Array.fromAsync(ctx.llm.stream({ provider, model, messages: [] }))
    assert.equal(adapter.count, 1)
  } finally { clearTimeout(safety) }
})

test('shared stream routing, live policy changes, calendar edges and retry isolation', async t => {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  const options = await setup(ctx, t)
  let calls = 0
  async function* next() { calls++; yield { type: 'finish', reason: { kind: 'stop' } } }
  const stream = request => ctx.waterfall(ctx, 'llm/stream', { provider, model, messages: [], ...request }, next)
  for (const request of [{ sessionId: 'parent' }, { sessionId: 'child' },
    { sessionId: 'scheduled' }, { purpose: 'session-title' }, { provider: 'deepseek-account' }]) {
    const result = await Array.fromAsync(stream(request))
    assert.equal(result.length, 1)
    assert.equal(result[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
    assert.match(result[0].reason.failure.message, /04:00 UTC/)
  }
  assert.equal(calls, 0)
  const previous = stream({})
  options.time = standard
  await Array.fromAsync(previous)
  for (const time of [peak - 1, Date.parse('2027-02-05T01:00Z'), Date.parse('2028-01-03T01:00Z')]) {
    options.time = time
    await Array.fromAsync(stream({}))
  }
  options.time = peak
  await Array.fromAsync(stream({ provider: 'other' }))
  options.official = false
  await Array.fromAsync(stream({}))
  options.official = true
  options.enabled = false
  await Array.fromAsync(stream({}))
  assert.equal(calls, 7)
  const action = await ctx.waterfall(ctx, 'agent/request-error', { failure: { code: 'SERVER' } }, async () => 'retry')
  assert.equal(action, 'retry')
})

test('an in-flight stream finishes and the next request observes the peak', async t => {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  const options = await setup(ctx, t)
  options.time = peak - 1
  let calls = 0
  async function* adapter() {
    calls++
    yield { type: 'text-delta', text: 'started' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
  const stream = () => ctx.waterfall(ctx, 'llm/stream', { provider, model, messages: [] }, adapter)
  const running = stream()[Symbol.asyncIterator]()
  assert.equal((await running.next()).value.type, 'text-delta')
  options.time = peak
  assert.equal((await running.next()).value.reason.kind, 'stop')
  assert.equal((await running.next()).done, true)
  assert.equal((await Array.fromAsync(stream()))[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  assert.equal(calls, 1)
})

test('Cordis schema defaults off, enables explicitly and releases listeners on unload', async t => {
  const plugin = await import('../dist/index.js')
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  t.mock.method(Date, 'now', () => peak)
  await ctx.plugin(DeepSeekAuth)
  const release = ctx.deepseekAuth.connect('api-key', provider, () => ({ baseURL: 'https://api.deepseek.com/anthropic' }))
  t.after(release)
  const request = () => Array.fromAsync(ctx.waterfall(ctx, 'llm/stream', { provider, model, messages: [] },
    async function* () { yield 'dispatched' }))
  const initial = ctx.plugin(plugin, {})
  await initial
  assert.deepEqual(await request(), ['dispatched'])
  await initial.dispose()
  assert.throws(() => plugin.Config({ protectCalls: true }))
  const enabled = ctx.plugin(plugin, { policy: { schema: 1, mode: 'enforce' } })
  await enabled
  assert.equal((await request())[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  await enabled.dispose()
  assert.deepEqual(await request(), ['dispatched'])
})

test('host projection and stream use the same official origin and expiry boundaries', async t => {
  let route, enabled = true
  const now = Date.parse('2026-12-21T03:59:59Z')
  t.mock.method(Date, 'now', () => now)
  const ctx = {
    settings: { describe: () => [{ns: 'peak-guard', revision: 7}] },
    deepseekAuth: {
      routeKind: name => name === provider ? 'api-key' : 'account',
      candidates: ({billing, destination}) => billing === 'api-key' ? [{kind: billing, endpoint: destination.url}] : [],
    },
    effect(fn) { fn() },
    on() {},
    inject(names, fn) { fn(this) },
    webServer: { register(options) { route = options; return () => {} } },
  }
  apply(ctx, {policy: {get: () => ({schema: 1, mode: enabled ? 'enforce' : 'observe'})}})
  assert.equal(route.auth, 'required')
  assert.equal(route.path, '/peak-guard/decision')
  let reply
  const read = () => route.handler({method: 'GET'}, {setHeader() {}, end(data) { reply = JSON.parse(data) }})
  await read()
  assert.equal(reply.protocol, 1)
  assert.equal(reply.revision, 7)
  assert.equal(reply.validUntil, now + 1000)
  assert.equal(reply.actions[provider], 'deny')
  assert.equal(reply.actions['deepseek-account'], 'bypass')
  const generation = reply.generation
  enabled = false
  await read()
  assert.equal(reply.generation, generation)
  assert.equal(reply.actions[provider], 'allow')
})

function mount(ctx, options) {
  let handler
  apply({
    deepseekAuth: ctx.deepseekAuth,
    on: ctx.on.bind(ctx),
    get: name => name === 'profileContext' ? options.profile : ctx.get(name),
    settings: { get writable() { return options.writable }, describe: () => [{ ns: 'peak-guard', revision: options.rev }] },
    effect(fn) { options.cleanup.push(fn()) },
    inject(names, fn) { fn(this) },
    webServer: { register(route) { handler = route.handler; return () => {} } },
  }, { policy: { get: () => ({ schema: 1, mode: 'enforce' }) } })
  return async (body, kind = 'owner', site = 'same-origin', since, duringRead) => {
    let status = 200, data
    options.reason = undefined
    await handler({
      method: body ? 'POST' : 'GET',
      headers: { 'x-peak-guard-since': since, 'sec-fetch-site': site, 'content-type': 'application/json', 'x-peak-guard': '1' },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(JSON.stringify(body))
        duringRead?.abort()
      },
    }, {
      setHeader(name, value) { if (name === 'X-Peak-Guard-Reason') options.reason = value }, writeHead(code) { status = code; return this },
      end(raw) { if (raw) data = JSON.parse(raw) },
    }, { principal: { kind }, signal: duringRead?.signal })
    return body ? status : data
  }
}

async function approvalFixture(t, profile) {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(AgentLoop, {})
  const adapter = new Counter()
  ctx.llm.registerAdapter([provider], adapter)
  await ctx.plugin(DeepSeekAuth)
  t.after(ctx.deepseekAuth.connect('api-key', provider, () => ({ baseURL: 'https://api.deepseek.com/anthropic' })))
  const state = { writable: true, rev: 1, cleanup: [], profile }
  t.after(() => state.cleanup.forEach(fn => fn()))
  let now = peak
  t.mock.method(Date, 'now', () => now)
  const call = mount(ctx, state)
  const a = await ctx.agentLoop.create('A', { provider, model })
  const b = await ctx.agentLoop.create('B', { provider, model })
  const { agent: child } = await ctx.agents.create({
    sessionId: 'child', agentOptions: { provider, model }, meta: { origin: 'subagent' },
  })
  const send = async agent => {
    agent.followup(createUserMessage({ content: [{ type: 'text', text: 'offline test' }], source: { kind: 'user' } }))
    await agent.whenIdle()
  }
  async function input(minutes = 5) {
    const { generation, revision, exceptions, nextChange } = await call()
    return { sessionId: 'A', provider, model, generation, revision, serial: exceptions.serial, minutes, peakEnd: nextChange }
  }
  const configure = async nextLimit => {
    const { generation, revision, quota } = await call()
    return call({ generation, revision, quotaSerial: quota.serial, nextLimit })
  }
  return { ctx, adapter, state, call, a, b, child, send, input, configure, setTime(value) { now = value } }
}

test('owner cancellation during body read prevents both grants and quota writes', async t => {
  const profile = temporaryProfile(t)
  const { call, configure, input, state, send, a, adapter } = await approvalFixture(t, profile)
  assert.equal(await configure(2), 204)
  const path = join(profile.dir, 'peak-guard', 'quota.json')
  const saved = readFileSync(path)
  const before = await call()
  const { generation, revision, quota } = before
  for (const body of [await input('once'), { generation, revision, quotaSerial: quota.serial, nextLimit: 3 }]) {
    const controller = new AbortController()
    assert.equal(await call(body, 'owner', 'same-origin', undefined, controller), 403)
    assert.equal(controller.signal.aborted, true)
    assert.equal(state.reason, undefined)
    const after = await call()
    assert.deepEqual(after.exceptions, before.exceptions)
    assert.deepEqual(after.quota, before.quota)
    assert.deepEqual(readFileSync(path), saved)
  }
  await send(a)
  assert.equal(adapter.count, 0)
})

test('owner approval is scoped to one live agent and rechecked before every dispatch', async t => {
  const { ctx, adapter, state, call, a, b, child, send, input, setTime } = await approvalFixture(t)
  const initial = await input()
  assert.equal(await call(initial, 'guest'), 403)
  assert.equal(await call(initial, 'owner', 'cross-site'), 403)
  assert.equal((await call(undefined, 'guest')).exceptions, undefined)
  state.writable = false
  assert.equal(await call(initial), 403)
  state.writable = true
  assert.equal(await call({ ...initial, sessionId: 'missing' }), 409)
  assert.equal(await call({ ...initial, minutes: -1 }), 400)
  assert.equal(await call({ ...initial, generation: 'other' }), 409)
  assert.equal(await call({ ...initial, model: 'other' }), 409)
  assert.equal(await call(initial), 204)
  await send(a)
  await send(b)
  await send(child)
  assert.equal(await call({ ...await input(), sessionId: 'child' }), 409)
  await send(a)
  assert.equal(adapter.count, 2)
  for (const fields of [{}, { sessionId: 'A', purpose: 'title' }, { sessionId: 'A', model: 'other' }]) {
    const [event] = await Array.fromAsync(ctx.llm.stream({ provider, model, messages: [], ...fields }))
    assert.equal(event.reason.failure.code, 'PEAK_GUARD_BLOCKED')
  }
  assert.equal(await call(await input(0)), 204)
  assert.equal(await call(initial), 409)
  await send(a)
  assert.equal(adapter.count, 2)
  assert.equal(await call(await input()), 204)
  setTime(peak + 300000)
  await send(a)
  assert.equal(adapter.count, 2)
  assert.equal(await call(await input()), 204)
  state.rev++
  await send(a)
  assert.equal(adapter.count, 2)
  assert.equal(await call(await input()), 204)
  a.session.append('model/selection', { provider, model: 'other' })
  a.session.append('model/selection', { provider, model })
  assert.deepEqual((await call()).exceptions.grants, [])
  assert.equal(await call(await input('peak')), 204)
  ctx.emit(ctx, 'settings/document-updated', 'llm-deepseek', 1)
  assert.deepEqual((await call()).exceptions.grants, [])
  setTime(standard - 500)
  assert.equal(await call(await input(30)), 204)
  assert.equal((await call()).exceptions.grants[0].until, standard)
  state.cleanup.forEach(fn => fn())
  await send(a)
  assert.equal(adapter.count, 2)
})

test('single approval admits exactly one of 100 streams and rejects duplicate approval or overlap', async t => {
  const { ctx, adapter, call, input } = await approvalFixture(t)
  const grant = await input('once')
  assert.deepEqual((await Promise.all([call(grant), call(grant)])).sort(), [204, 409])
  assert.equal(await call(await input(5)), 409)
  const stream = (fields = {}) => Array.fromAsync(ctx.llm.stream({ provider, model, messages: [], sessionId: 'A', ...fields }))
  for (const fields of [{ purpose: 'summary' }, { sessionId: 'child' }, { model: 'other' }]) {
    assert.equal((await stream(fields))[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  }
  const signal = AbortSignal.abort()
  await assert.rejects(stream({ signal }), { name: 'AbortError' })
  assert.equal(adapter.count, 0)
  assert.equal((await call()).exceptions.once.length, 1)
  const results = await Promise.all(Array.from({ length: 100 }, () => stream()))
  assert.equal(results.filter(([event]) => event.reason.failure?.code === 'PEAK_GUARD_BLOCKED').length, 99)
  assert.equal(adapter.count, 1)
  assert.deepEqual((await call()).exceptions.once, [])
  assert.equal(await call(grant), 409)
  assert.equal(await call(await input(5)), 204)
  assert.equal(await call(await input('once')), 409)
})

test('timed approval durations retain their numeric wire values and expiry', async t => {
  const { call, input } = await approvalFixture(t)
  for (const minutes of [5, 15, 30]) {
    const request = await input(minutes)
    assert.equal(await call({ ...request, minutes: String(minutes) }), 400)
    assert.equal(await call(request), 204)
    assert.equal((await call()).exceptions.grants[0].until, peak + minutes * 60000)
    assert.equal(await call(await input(0)), 204)
  }
})

test('single approvals cannot cross official billing routes in either direction', async t => {
  const { ctx, call, input, setTime, configure, adapter } = await approvalFixture(t, temporaryProfile(t))
  const account = 'deepseek-account'
  const accountAdapter = new Counter()
  ctx.llm.registerAdapter([account], accountAdapter)
  t.after(ctx.deepseekAuth.connect('account', account, () => ({ baseURL: 'https://api.deepseek.com/anthropic' })))
  await ctx.agentLoop.create('C', { provider: account, model })
  setTime(peak - 1)
  assert.equal(await configure(2), 204)
  setTime(peak)
  for (const [sessionId, allowed, other, remaining] of [['A', provider, account, 2], ['C', account, provider, 1]]) {
    const stream = route => Array.fromAsync(ctx.llm.stream({ sessionId, provider: route, model, messages: [] }))
    const approval = { ...await input('once'), sessionId, provider: allowed }
    assert.equal(await call({ ...approval, provider: other }), 409)
    assert.equal(await call(approval), 204)
    const before = await call()
    assert.equal(before.actions[other], 'deny')
    assert.equal(before.quota.remaining, remaining)
    const counts = [adapter.count, accountAdapter.count]
    assert.equal((await stream(other))[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
    assert.deepEqual([adapter.count, accountAdapter.count], counts)
    const denied = await call()
    assert.deepEqual(denied.exceptions, before.exceptions)
    assert.deepEqual(denied.quota, before.quota)
    assert.equal((await stream(allowed))[0].reason.kind, 'stop')
    const spent = await call()
    assert.deepEqual(spent.exceptions.once, [])
    assert.equal(spent.quota.remaining, remaining - 1)
    assert.equal((await stream(allowed))[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  }
  assert.deepEqual([adapter.count, accountAdapter.count], [1, 1])
})

test('single approval cannot be refunded or retried after adapter failure', { timeout: 8000 }, async t => {
  const { ctx, adapter, a, call, input, send } = await approvalFixture(t)
  await ctx.plugin(retry)
  adapter.stream = async function* () {
    this.count++
    yield { type: 'finish', reason: { kind: 'error', failure: { code: 'SERVER', message: 'offline' } } }
  }
  assert.equal(await call(await input('once')), 204)
  await send(a)
  assert.equal(adapter.count, 1)
  const events = a.session.snapshotEvents()
  assert.equal(events.filter(e => e.type === 'llm/retry').length, 0)
  assert.equal(events.filter(e => e.type === 'assistant/attempt').length, 1)
  await send(a)
  assert.equal(adapter.count, 1)
})

test('a single-use failure suppresses exactly one retry on its own signal', async t => {
  const { ctx, call, input } = await approvalFixture(t)
  assert.equal(await call(await input('once')), 204)
  const signal = new AbortController().signal
  const other = new AbortController().signal
  const failure = { code: 'SERVER', message: 'offline' }
  const request = { sessionId: 'A', provider, model, messages: [], signal }
  async function* failedStream() {
    yield { type: 'finish', reason: { kind: 'error', failure } }
  }
  const events = await Array.fromAsync(ctx.waterfall(ctx, 'llm/stream', request, failedStream))
  assert.deepEqual(events, [{ type: 'finish', reason: { kind: 'error', failure } }])
  assert.deepEqual((await call()).exceptions.once, [])
  const forwarded = []
  const report = current => ctx.waterfall(ctx, 'agent/request-error', { signal: current, failure }, async () => {
    forwarded.push(current)
    return 'retry'
  })
  assert.equal(await report(other), 'retry')
  assert.equal(await report(signal), undefined)
  assert.equal(await report(signal), 'retry')
  assert.equal(forwarded.length, 2)
  assert.equal(forwarded[0], other)
  assert.equal(forwarded[1], signal)
})

test('expiry, revocation and revision take precedence over streams created earlier', async t => {
  const { ctx, state, call, input, adapter, setTime } = await approvalFixture(t)
  for (const action of ['revoke', 'revision', 'expire']) {
    assert.equal(await call(await input('once')), 204)
    const pending = ctx.llm.stream({ provider, model, messages: [], sessionId: 'A' })
    if (action === 'revoke') assert.equal(await call(await input(0)), 204)
    if (action === 'revision') state.rev++
    if (action === 'expire') setTime(Date.parse('2026-12-21T06:00Z'))
    assert.equal((await Array.fromAsync(pending))[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
    assert.deepEqual((await call()).exceptions.once, [])
  }
  assert.equal(adapter.count, 0)
})

function temporaryProfile(t) {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-peak-guard-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return { name: 'web', dir }
}
const afternoon = Date.parse('2026-12-21T06:00Z')
const nextDay = Date.parse('2026-12-22T01:00Z')

test('a failed handoff stays charged across a same-peak restart without a later settings write', async t => {
  const profile = temporaryProfile(t)
  const ledger = join(profile.dir, 'peak-guard', 'quota.json')
  let generation
  await t.test('the debit is durable before the adapter reports failure', async t => {
    const { ctx, adapter, call, input, configure, setTime } = await approvalFixture(t, profile)
    setTime(peak - 1)
    assert.equal(await configure(2), 204)
    setTime(peak)
    const approval = await input('once')
    generation = approval.generation
    assert.equal(await call(approval), 204)
    assert.equal((await call()).quota.remaining, 2)
    let usedAtDispatch
    adapter.stream = async function* () {
      this.count++
      usedAtDispatch = JSON.parse(readFileSync(ledger, 'utf8')).record.used
      yield { type: 'finish', reason: { kind: 'error', failure: { code: 'SERVER', message: 'offline' } } }
    }
    const [event] = await Array.fromAsync(ctx.llm.stream({ sessionId: 'A', provider, model, messages: [] }))
    assert.equal(event.reason.failure.code, 'SERVER')
    assert.equal(adapter.count, 1)
    assert.equal(usedAtDispatch, 1)
  })
  await t.test('a new host can spend only the remaining call', async t => {
    const { ctx, adapter, call, input } = await approvalFixture(t, profile)
    const restored = await call()
    assert.notEqual(restored.generation, generation)
    assert.equal(restored.quota.limit, 2)
    assert.equal(restored.quota.remaining, 1)
    assert.deepEqual(restored.exceptions.once, [])
    assert.equal(await call(await input('peak')), 204)
    const stream = () => Array.fromAsync(ctx.llm.stream({ sessionId: 'A', provider, model, messages: [] }))
    assert.equal((await stream())[0].reason.kind, 'stop')
    assert.equal((await stream())[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
    assert.equal(adapter.count, 1)
    assert.equal((await call()).quota.remaining, 0)
  })
})

test('a shared peak budget survives restarts, policy saves, clock reversal and concurrent mixed grants', async t => {
  const profile = temporaryProfile(t)
  await t.test('opt-in is deferred and 100 concurrent streams share three slots', async t => {
    const { ctx, adapter, call, configure, input, setTime, state } = await approvalFixture(t, profile)
    assert.equal((await call()).quota.remaining, null)
    const { generation, revision, quota } = await call()
    const edit = { generation, revision, quotaSerial: quota.serial, nextLimit: 3 }
    assert.equal(await call(edit, 'guest'), 403)
    assert.equal(await configure(-1), 400)
    assert.equal(await configure(3), 204)
    assert.equal(await call(edit), 409)
    assert.equal((await call()).quota.remaining, null)
    setTime(afternoon)
    assert.equal((await call()).quota.remaining, 3)
    assert.equal(await call(await input('once')), 204)
    assert.equal(await call({ ...await input('peak'), sessionId: 'B' }), 204)
    const stream = (sessionId, fields = {}) => Array.fromAsync(ctx.llm.stream({ provider, model, sessionId, messages: [], ...fields }))
    await stream('A', { purpose: 'title' })
    await assert.rejects(stream('A', { signal: AbortSignal.abort() }), { name: 'AbortError' })
    assert.equal((await call()).quota.remaining, 3)
    const replies = await Promise.all(Array.from({ length: 100 }, (_, i) => stream(i % 2 ? 'B' : 'A')))
    assert.equal(replies.filter(([event]) => event.reason.kind === 'stop').length, 3)
    assert.equal(adapter.count, 3)
    assert.equal((await call()).quota.remaining, 0)
    assert.deepEqual((await call()).exceptions.once, [])
    assert.equal(await call(await input()), 409)
    assert.equal(await configure(3), 204)
    assert.equal(await configure(5), 204)
    state.rev++
    assert.equal((await call()).quota.remaining, 0)
    assert.equal((await call()).quota.next, 5)
  })
  await t.test('new host neither refills the same window nor reopens a past one', async t => {
    const { call, setTime, input } = await approvalFixture(t, profile)
    assert.equal((await call()).quota.unavailable, true)
    assert.equal(await call(await input()), 409)
    setTime(afternoon)
    assert.equal((await call()).quota.remaining, 0)
    setTime(nextDay)
    assert.equal((await call()).quota.remaining, 5)
    setTime(afternoon)
    assert.equal((await call()).quota.unavailable, true)
    setTime(nextDay)
    assert.equal((await call()).quota.remaining, 5)
  })
})

test('a linked quota directory pauses exceptions and leaves the redirected ledger untouched', async t => {
  const profile = temporaryProfile(t)
  const dir = join(profile.dir, 'peak-guard')
  const other = join(temporaryProfile(t).dir, 'ledger')
  const path = join(other, 'quota.json')
  await t.test('recheck the directory even if the record is unchanged', async t => {
    const { call, configure, input, send, a, adapter } = await approvalFixture(t, profile)
    assert.equal(await configure(2), 204)
    assert.equal(await call(await input('once')), 204)
    fs.renameSync(dir, other)
    fs.symlinkSync(other, dir, process.platform === 'win32' ? 'junction' : 'dir')
    const saved = readFileSync(path)
    await send(a)
    assert.equal(adapter.count, 0)
    assert.equal((await call()).quota.unavailable, true)
    assert.equal(await configure(3), 503)
    assert.deepEqual(readFileSync(path), saved)
  })
  await t.test('reject the linked directory on startup', async t => {
    const { call, configure } = await approvalFixture(t, profile)
    const saved = readFileSync(path)
    assert.equal((await call()).quota.unavailable, true)
    assert.equal(await configure(4), 503)
    assert.deepEqual(readFileSync(path), saved)
  })
})

test('quota storage mismatch pauses only exceptions and preserves the corrupted record', async t => {
  const profile = temporaryProfile(t)
  const path = join(profile.dir, 'peak-guard', 'quota.json')
  await t.test('off-peak opt-in applies at the next boundary, then disk changes block admission', async t => {
    const { call, setTime, input, configure, adapter, a, send } = await approvalFixture(t, profile)
    setTime(peak - 1)
    assert.equal(await configure(1), 204)
    setTime(peak)
    assert.equal((await call()).quota.remaining, 1)
    assert.equal(await call(await input('once')), 204)
    writeFileSync(path, 'invalid')
    await send(a)
    assert.equal(adapter.count, 0)
    const data = await call()
    assert.equal(data.quota.unavailable, true)
    assert.equal(data.exceptions.once.length, 1)
    assert.equal(data.actions[provider], 'deny')
    assert.equal(await configure(0), 503)
    setTime(standard)
    await send(a)
    assert.equal(adapter.count, 1)
  })
  await t.test('restart does not replace damaged quota data', async t => {
    const { call, input } = await approvalFixture(t, profile)
    assert.equal((await call()).quota.unavailable, true)
    assert.equal(await call(await input()), 409)
    assert.equal(readFileSync(path, 'utf8'), 'invalid')
  })
})

test('failed first quota publication leaves no broken ledger after restart', async t => {
  const profile = temporaryProfile(t)
  await t.test('failed publication pauses exceptions for this host', async t => {
    const { call, configure } = await approvalFixture(t, profile)
    const rename = t.mock.method(fs, 'renameSync', () => { throw Error('disk failure') })
    syncBuiltinESMExports()
    try { assert.equal(await configure(3), 503) }
    finally {
      rename.mock.restore()
      syncBuiltinESMExports()
    }
    assert.equal((await call()).quota.unavailable, true)
    assert.deepEqual(fs.readdirSync(profile.dir), [])
  })
  await t.test('a fresh host can save the first limit', async t => {
    const { call, configure } = await approvalFixture(t, profile)
    assert.equal(await configure(3), 204)
    assert.equal((await call()).quota.next, 3)
  })
})

test('an existing quota directory without its ledger still pauses exceptions', async t => {
  const profile = temporaryProfile(t)
  fs.mkdirSync(join(profile.dir, 'peak-guard'))
  const { call, configure } = await approvalFixture(t, profile)
  assert.equal((await call()).quota.unavailable, true)
  assert.equal(await configure(3), 503)
})

test('a failed atomic replacement cannot spend an approval or dispatch a call', async t => {
  const profile = temporaryProfile(t)
  const { call, setTime, input, configure, adapter, a, send } = await approvalFixture(t, profile)
  setTime(peak - 1)
  assert.equal(await configure(3), 204)
  setTime(peak)
  assert.equal(await call(await input('once')), 204)
  const before = readFileSync(join(profile.dir, 'peak-guard', 'quota.json'), 'utf8')
  const rename = t.mock.method(fs, 'renameSync', () => { throw Error('disk failure') })
  syncBuiltinESMExports()
  try { await send(a) }
  finally {
    rename.mock.restore()
    syncBuiltinESMExports()
  }
  assert.equal(adapter.count, 0)
  assert.equal((await call()).exceptions.once.length, 1)
  assert.equal((await call()).quota.unavailable, true)
  assert.equal(readFileSync(join(profile.dir, 'peak-guard', 'quota.json'), 'utf8'), before)
})

test('owner projection follows issue, consumption, quota and revocation without crossing generations', async t => {
  const { call, input, a, send, setTime, configure } = await approvalFixture(t, temporaryProfile(t))
  setTime(peak - 1)
  await configure(3)
  setTime(peak)
  let base = await call()
  const initial = cursor(base)
  const read = since => call(undefined, 'owner', 'same-origin', since)
  async function compare() {
    const patch = await read(cursor(base))
    assert.equal(patch.delta, 1)
    const restored = merge(base, patch)
    const full = await call()
    assert.deepEqual(restored, full)
    base = full
  }
  await compare()
  assert.equal(await call(await input('once')), 204)
  await compare()
  await send(a)
  await compare()
  assert.equal(base.quota.remaining, 2)
  assert.deepEqual(base.exceptions.once, [])
  assert.deepEqual(await read(initial), base)
  assert.deepEqual(await read('other:1'), base)
  assert.equal(await call(await input(5)), 204)
  await compare()
  await send(a)
  await compare()
  assert.equal(base.quota.remaining, 1)
  assert.equal(await call(await input(0)), 204)
  await compare()
  const guest = await call(undefined, 'guest', 'same-origin', cursor(base))
  assert.equal(guest.exceptions, undefined)
  assert.equal(guest.delta, undefined)
})

test('ambiguous or malformed owner requests cannot alter approvals or the shared limit', async t => {
  const { call, input, configure } = await approvalFixture(t, temporaryProfile(t))
  assert.equal(await configure(3), 204)
  assert.equal(await call(await input('once')), 204)
  const before = await call()
  const { generation, revision, serial, peakEnd } = await input()
  const version = { generation, revision, serial, peakEnd }
  const all = { ...version, revokeAll: true }
  const quota = { generation, revision, quotaSerial: before.quota.serial, nextLimit: 0 }
  const one = await input(0)
  for (const body of [
    { ...all, sessionId: 'A' }, { ...all, provider }, { ...quota, ...one },
    { ...quota, serial }, { ...quota, nextLimit: '0' }, { ...one, model: null },
    { ...one, provider: [provider] }, { ...one, minutes: '0' }, { ...one, sessionId: ' ' },
    { ...version, revokeAll: 1 }, { ...one, extra: true }, version,
  ]) {
    assert.equal(await call(body, 'guest'), 403)
    assert.equal(await call(body), 400)
    assert.deepEqual(await call(), before)
  }
  assert.equal(await call(one), 204)
  assert.equal(await call(quota), 204)
})

test('profile revocation is owner-only, atomic across both kinds and never refunds calls', async t => {
  const { call, input, configure, setTime, a, b, send, adapter, state } = await approvalFixture(t, temporaryProfile(t))
  setTime(peak - 1)
  assert.equal(await configure(3), 204)
  setTime(peak)
  assert.equal(await call(await input('peak')), 204)
  await send(a)
  const all = async () => {
    const data = await call()
    assert.equal(data.revokeAll, true)
    return { generation: data.generation, revision: data.revision, serial: data.exceptions.serial,
      peakEnd: data.nextChange, revokeAll: true }
  }
  const stale = await all()
  assert.equal(await call({ ...await input('once'), sessionId: 'B' }), 204)
  const confirmed = await all()
  assert.equal(await call(stale), 409)
  assert.equal(await call(confirmed, 'guest'), 403)
  assert.equal(await call(confirmed, 'owner', 'cross-site'), 403)
  assert.equal((await call(undefined, 'guest')).revokeAll, undefined)
  state.writable = false
  assert.equal(await call(confirmed), 403)
  state.writable = true
  for (const mismatch of [{ generation: 'other' }, { revision: 99 }, { peakEnd: standard + 1 }]) {
    assert.equal(await call({ ...confirmed, ...mismatch }), 409)
  }
  assert.equal(await call({ ...confirmed, minutes: 5 }), 400)
  assert.equal(await call({ ...confirmed, revokeAll: false }), 400)
  const before = await call()
  assert.equal(before.exceptions.grants.length, 1)
  assert.equal(before.exceptions.once.length, 1)
  assert.deepEqual((await Promise.all([call(confirmed), call(confirmed)])).sort(), [204, 409])
  const after = await call()
  assert.deepEqual(after.exceptions, { version: 1, serial: confirmed.serial + 1, grants: [], once: [] })
  assert.deepEqual(after.quota, before.quota)
  assert.equal(after.quota.remaining, 2)
  await Promise.all([send(a), send(b)])
  assert.equal(adapter.count, 1)
  assert.equal(await call(await input('once')), 204)
  assert.equal(await call(confirmed), 409)
  assert.equal((await call()).exceptions.once.length, 1)
})

test('Command Code exact Flash 1214 target follows weekday pricing and shared approvals', async t => {
  const { ctx, call, configure, setTime } = await approvalFixture(t, temporaryProfile(t))
  const cc = { provider: 'commandcode', model: 'deepseek/deepseek-v4.1-flash' }
  const adapter = new Counter()
  ctx.llm.registerAdapter([cc.provider], adapter)
  await ctx.agentLoop.create('CC', cc)
  const stream = (target = cc) => Array.fromAsync(ctx.llm.stream({ sessionId: 'CC', ...target, messages: [] }))
  const holiday = Date.parse('2027-02-05T01:00Z')
  setTime(holiday - 1)
  assert.equal(await configure(1), 204)
  assert.equal((await call()).validUntil, holiday)
  assert.equal((await stream())[0].reason.kind, 'stop')
  setTime(holiday)
  const data = await call()
  assert.equal(data.reason, 'holiday')
  assert.equal(data.actions[provider], 'allow')
  assert.equal(data.actions.commandcode, 'deny')
  assert.equal(data.commandcode.nextChange, holiday + 3 * 3600000)
  assert.equal((await stream())[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  assert.equal(adapter.count, 1)
  const other = { ...cc, model: cc.model + '-fast' }
  assert.equal((await stream(other))[0].reason.kind, 'stop')
  const change = { ...cc, sessionId: 'CC', minutes: 'once', generation: data.generation,
    serial: data.exceptions.serial, revision: data.revision, peakEnd: data.commandcode.nextChange }
  assert.equal(await call({ ...change, ...other }), 400)
  assert.equal(await call({ ...change, peakEnd: data.nextChange }), 409)
  assert.equal(await call(change), 204)
  assert.equal((await stream())[0].reason.kind, 'stop')
  assert.equal((await call()).quota.remaining, 0)
  assert.equal((await stream())[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  for (const [hours, blocked] of [[3, false], [5, true], [9, false], [24, false], [48, false]]) {
    setTime(holiday + hours * 3600000)
    assert.equal((await stream())[0].reason.failure?.code, blocked ? 'PEAK_GUARD_BLOCKED' : undefined)
  }
})

test('Command Code timed approval shares the official peak budget', async t => {
  const { ctx, call, configure, input, setTime } = await approvalFixture(t, temporaryProfile(t))
  const cc = { provider: 'commandcode', model: 'deepseek/deepseek-v4.1-flash' }
  ctx.llm.registerAdapter([cc.provider], new Counter())
  await ctx.agentLoop.create('CC', cc)
  setTime(peak - 1)
  assert.equal(await configure(1), 204)
  setTime(peak)
  assert.equal(await call({ ...await input(), ...cc, sessionId: 'CC' }), 204)
  assert.equal(await call(await input('once')), 204)
  const send = (target, sessionId) => Array.fromAsync(ctx.llm.stream({ ...target, sessionId, messages: [] }))
  assert.equal((await send(cc, 'CC'))[0].reason.kind, 'stop')
  assert.equal((await send({ provider, model }, 'A'))[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  assert.equal((await call()).quota.remaining, 0)
})

test('Alibaba Flash is blocked before dispatch and shares grants only for matched routes', async t => {
  const { ctx, input, call, setTime, configure } = await approvalFixture(t, temporaryProfile(t))
  const target = { provider: 'alibaba', model: 'deepseek-v4.1-flash-1214' }
  const adapter = new Counter()
  ctx.llm.registerAdapter(['alibaba', 'alibaba-cn', 'alibaba-token-plan'], adapter)
  await ctx.agentLoop.create('ali', target)
  const send = (overrides = {}) => Array.fromAsync(ctx.llm.stream({ sessionId: 'ali', ...target, ...overrides, messages: [] }))
  setTime(peak - 1)
  assert.equal(await configure(1), 204)
  assert.equal((await send())[0].reason.kind, 'stop')
  setTime(peak)
  const approval = { ...await input('once'), ...target, sessionId: 'ali' }
  assert.equal((await call()).actions.alibaba, 'deny')
  assert.equal((await send())[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  assert.equal(await call({ ...approval, provider: 'openrouter', model: 'deepseek/' + target.model }), 400)
  assert.equal(await call(approval), 204)
  assert.equal((await send({ provider: 'alibaba-cn' }))[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  assert.equal((await send())[0].reason.kind, 'stop')
  assert.equal((await call()).quota.remaining, 0)
  assert.equal((await send())[0].reason.failure.code, 'PEAK_GUARD_BLOCKED')
  assert.equal(adapter.count, 2)
  for (const other of [{ provider: 'alibaba-token-plan' }, { model: 'qwen-plus' }, { model: 'vanchin/' + target.model }])
    assert.equal((await send(other))[0].reason.kind, 'stop')
  for (const now of [standard, Date.parse('2027-02-05T01:00Z'), Date.parse('2028-01-03T01:00Z')]) {
    setTime(now)
    assert.equal((await send())[0].reason.kind, 'stop')
  }
})

test('reference routes cannot block even in enforcement mode', async t => {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  await setup(ctx, t)
  let calls = 0
  async function* next() { calls++; yield { type: 'finish', reason: { kind: 'stop' } } }
  for (const [provider, model] of [
    ['opencode', 'deepseek-v4.1-flash'], ['opencode-go', 'deepseek-v4.1-flash'],
    ['openrouter', 'deepseek/deepseek-v4.1-flash-1214'], ['vercel', 'deepseek/deepseek-v4.1-flash'],
    ['deepinfra', 'deepseek-ai/DeepSeek-V4.1-Flash-1214'], ['__proto__', 'deepseek-v4.1-flash'],
  ]) {
    const result = await Array.fromAsync(ctx.waterfall(ctx, 'llm/stream', { provider, model, messages: [] }, next))
    assert.equal(result[0].reason.kind, 'stop')
  }
  assert.equal(calls, 6)
})

test('v1.8.1 holiday ledger survives restart and rolls over at the original afternoon boundary', async t => {
  const profile = temporaryProfile(t)
  const dir = join(profile.dir, 'peak-guard')
  fs.mkdirSync(dir)
  const path = join(dir, 'quota.json')
  const original = '{"record":{"policy":"peak-guard/v1/web","end":1801800000000,"limit":4,"used":3,"next":6,"serial":7},"checksum":"af93d117e9b0c6006b2184f83860119e1d5485bc36f9f0caa9def8e4dbbac1d3"}'
  writeFileSync(path, original)
  const { call, setTime } = await approvalFixture(t, profile)
  const noon = Date.parse('2027-02-05T04:00Z')
  setTime(noon - 1)
  assert.deepEqual((await call()).quota, { serial: 7, next: 6, limit: 4, remaining: 1 })
  assert.equal(readFileSync(path, 'utf8'), original)
  setTime(noon)
  assert.equal((await call()).quota.remaining, null)
  setTime(noon + 7200000)
  assert.deepEqual((await call()).quota, { serial: 8, next: 6, limit: 6, remaining: 6 })
})

test('v1.8.1 dispatch matrix separates identity, origin and holidays', async t => {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  const options = await setup(ctx, t)
  async function* next() { yield { type: 'finish', reason: { kind: 'stop' } } }
  for (const [id, name, states] of [
    ['deepseek-account', model, [true, false, false]],
    [provider, model, [true, false, false]],
    ['commandcode', 'deepseek/deepseek-v4.1-flash', [true, true, true]],
    ['alibaba', 'deepseek-v4.1-flash', [true, true, false]],
    ['alibaba-cn', 'deepseek-v4.1-flash-1017', [true, true, false]],
    ['alibaba', 'deepseek-v4.1-flash-fast', [false, false, false]],
    ['unknown', model, [false, false, false]],
  ]) {
    for (const [index, now] of [peak, peak, Date.parse('2027-02-05T01:00Z')].entries()) {
      options.time = now
      options.official = index !== 1
      const result = await Array.fromAsync(ctx.waterfall(ctx, 'llm/stream', { provider: id, model: name, messages: [] }, next))
      assert.equal(result[0].reason.failure?.code, states[index] ? 'PEAK_GUARD_BLOCKED' : undefined, id)
    }
  }
})

test('only eligible owner requests get bounded mutation reasons without changing status codes', async t => {
  const { state, call, input, setTime, configure, send, a } = await approvalFixture(t, temporaryProfile(t))
  const initial = await input()
  for (const [body, kind, site, status, reason] of [
    [initial, 'guest', 'same-origin', 403, undefined],
    [initial, 'owner', 'cross-site', 403, undefined],
    [{ ...initial, sessionId: 'gone' }, 'owner', 'same-origin', 409, 'session'],
    [{ ...initial, revision: 0 }, 'owner', 'same-origin', 409, 'conflict'],
  ]) {
    assert.equal(await call(body, kind, site), status)
    assert.equal(state.reason, reason)
  }
  state.writable = false
  assert.equal(await call(initial), 403)
  assert.equal(state.reason, 'permission')
  state.writable = true
  assert.equal(await configure(1), 204)
  assert.equal(state.reason, undefined)
  setTime(afternoon)
  assert.equal(await call(initial), 409)
  assert.equal(state.reason, 'window')
  assert.equal(await call(await input('once')), 204)
  await send(a)
  assert.equal(await call(await input()), 409)
  assert.equal(state.reason, 'limit')
  const rename = t.mock.method(fs, 'renameSync', () => { throw Error('disk failure') })
  syncBuiltinESMExports()
  try {
    assert.equal(await configure(2), 503)
    assert.equal(state.reason, 'storage')
    assert.equal(await call(initial, 'guest'), 403)
    assert.equal(state.reason, undefined)
  } finally {
    rename.mock.restore()
    syncBuiltinESMExports()
  }
})

test('work previews do not dispatch, spend a grant, or write to the quota ledger', async t => {
  const { planWork } = await import('../dist/pricing.js')
  const profile = temporaryProfile(t)
  const { adapter, call, configure, input, setTime } = await approvalFixture(t, profile)
  assert.equal(await configure(2), 204)
  setTime(afternoon)
  assert.equal(await call(await input('once')), 204)
  const before = await call()
  const path = join(profile.dir, 'peak-guard', 'quota.json')
  const stored = readFileSync(path)
  for (const id of [...Object.keys(before.actions), 'reference']) {
    assert.equal(planWork(id, afternoon, 90).overlapMinutes, 90)
  }
  assert.equal(adapter.count, 0)
  assert.deepEqual(readFileSync(path), stored)
  const after = await call()
  assert.deepEqual(after.exceptions, before.exceptions)
  assert.deepEqual(after.quota, before.quota)
})
