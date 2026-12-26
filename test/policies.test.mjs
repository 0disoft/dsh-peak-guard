import test from 'node:test'
import assert from 'node:assert/strict'
import { validatePolicies } from '../scripts/policies.mjs'
import { metered, references } from '../src/shared/catalog.ts'

test('verified policies and references are disjoint and use reviewed evidence', () => {
  validatePolicies()
  const bad = patch => validatePolicies({ ...metered, alibaba: { ...metered.alibaba, ...patch } })
  for (const patch of [
    { source: '' }, { source: 'https://commandcode.ai.invalid/prices' },
    { reviewed: '2026-02-30' }, { timing: 'guess' }, { tier: 'reference' },
    { windows: [[7, 9]] }, { calendar: 'custom' }, { calendar: 'weekdays' }, { models: [] },
    { models: ['alias', 'alias'] }, { models: ['*'] }, { auth: 'unknown' },
  ]) assert.throws(() => bad(patch))
  assert.throws(() => bad({ source: metered.commandcode.source }), /own reviewed pricing host/)
  assert.throws(() => validatePolicies({ ...metered, alias: metered.alibaba }), /own reviewed pricing host/)
  assert.throws(() => validatePolicies({ ...metered, openrouter: references[2] }, []))
  assert.throws(() => validatePolicies(metered, [...references, references[0]]))
  assert.throws(() => validatePolicies(metered, [{ ...references[0], id: 'commandcode' }]))
  assert.throws(() => validatePolicies({ ...metered, 'deepseek-account': metered['deepseek-official'] }))
})
