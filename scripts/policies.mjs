import assert from 'node:assert/strict'
import { validDate } from './calendar.mjs'
import { metered, references } from '../src/shared/catalog.ts'

// Build-time checks only. Never fetch a price or change an enforcement rule at runtime.
export function validatePolicies(protectedRules = metered, reminders = references) {
  const ids = new Set()
  const pricingHosts = new Map([
    ['deepseek-official', 'api-docs.deepseek.com'], ['deepseek-account', 'api-docs.deepseek.com'],
    ['commandcode', 'commandcode.ai'], ['alibaba', 'www.alibabacloud.com'], ['alibaba-cn', 'help.aliyun.com'],
  ])
  function check(id, rule, tier) {
    assert.match(id, /^[a-z0-9][a-z0-9-]*$/)
    assert(!ids.has(id), 'Duplicate provider or reference ' + id)
    ids.add(id)
    assert.equal(rule.tier, tier, id + ' has the wrong tier')
    assert(!Object.hasOwn(rule, 'windows'), id + ' cannot override the shared windows')
    assert(['china', 'weekdays'].includes(rule.calendar), id + ' has no compatible shared window')
    assert(['unspecified', 'completion', 'dispatch'].includes(rule.timing), id + ' has no billing timing')
    validDate(rule.reviewed)
    assert(rule.reviewed <= new Date().toISOString().slice(0, 10), id + ' review is in the future')
    const url = new URL(rule.source)
    assert(url.protocol === 'https:' && !url.username && !url.password && url.pathname.length > 1, id + ' lacks a pricing source')
    if (tier === 'protected') assert.equal(url.host, pricingHosts.get(id), id + ' needs its own reviewed pricing host')
    else assert.equal(rule.calendar, 'china', 'Reminders use the official reference calendar')
    if (rule.auth !== null) {
      assert.equal(tier, 'protected')
      assert(['account', 'api-key'].includes(rule.auth))
      assert.equal(url.hostname, 'api-docs.deepseek.com')
      assert.equal(rule.models, null)
    } else {
      assert(Array.isArray(rule.models) && rule.models.length > 0, id + ' needs explicit model IDs')
      assert.equal(new Set(rule.models).size, rule.models.length, id + ' has duplicate models')
      for (const model of rule.models) assert.match(model, /^[^*\s]+$/)
    }
  }
  for (const [id, rule] of Object.entries(protectedRules)) check(id, rule, 'protected')
  for (const rule of reminders) check(rule.id, rule, 'reference')
  // Required by protocol 1, including older clients.
  assert.equal(protectedRules['deepseek-account']?.auth, 'account')
  assert.equal(protectedRules['deepseek-official']?.auth, 'api-key')
  assert.equal(protectedRules.commandcode?.calendar, 'weekdays')
  for (const [id, rule] of Object.entries(protectedRules)) {
    if (id !== 'commandcode') assert.equal(rule.calendar, 'china', 'Protocol 1 has only one weekday-only route')
  }
}
