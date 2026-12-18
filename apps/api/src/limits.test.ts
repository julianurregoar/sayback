import { test } from 'node:test'
import assert from 'node:assert/strict'
import { requestLimits } from './limits.js'

test('limits verification and learner requests independently, resetting each minute', () => {
  let time = 0
  const limits = requestLimits(() => time)
  for (let i = 0; i < 60; i++) assert.ok(limits.run('one'))
  assert.equal(limits.run('one'), false)
  assert.ok(limits.run('two'))
  for (let i = 0; i < 600; i++) assert.ok(limits.verify())
  assert.equal(limits.verify(), false)
  time += 60_000
  assert.ok(limits.verify())
  assert.ok(limits.run('one'))
})
