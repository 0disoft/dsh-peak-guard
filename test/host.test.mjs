import test from 'node:test'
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
    get: name => ctx.get(name),
    settings: { get writable() { return options.writable }, describe: () => [{ ns: 'peak-guard', revision: options.rev }] },
    effect(fn) { options.cleanup.push(fn()) },
    inject(names, fn) { fn(this) },
    webServer: { register(route) { handler = route.handler; return () => {} } },
  }, { policy: { get: () => ({ schema: 1, mode: 'enforce' }) } })
  return async (body, kind = 'owner', site = 'same-origin') => {
    let status = 200, data
    await handler({
      method: body ? 'POST' : 'GET',
      headers: { 'sec-fetch-site': site, 'content-type': 'application/json', 'x-peak-guard': '1' },
      async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(body)) },
    }, {
      setHeader() {}, writeHead(code) { status = code; return this },
      end(raw) { if (raw) data = JSON.parse(raw) },
    }, { principal: { kind } })
    return body ? status : data
  }
}

async function approvalFixture(t) {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(AgentLoop, {})
  const adapter = new Counter()
  ctx.llm.registerAdapter([provider], adapter)
  await ctx.plugin(DeepSeekAuth)
  t.after(ctx.deepseekAuth.connect('api-key', provider, () => ({ baseURL: 'https://api.deepseek.com/anthropic' })))
  const state = { writable: true, rev: 1, cleanup: [] }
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
  return { ctx, adapter, state, call, a, b, child, send, input, setTime(value) { now = value } }
}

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
