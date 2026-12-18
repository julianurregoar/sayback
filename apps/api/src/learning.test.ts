import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summarize, recommend } from './services/learning.js'
import { conversation } from './services/coach.js'
const sample = (topic: string, hints: number[]) => ({
  topic,
  turns: [
    { role: 'coach', text: 'Hello', hints: 0 },
    ...hints.map((h, i) => ({ role: 'me', text: 'Answer ' + i, hints: h })),
  ],
  review: {
    next: 'Pregunta por el precio',
    corrections: [] as { said: string }[],
  },
})
test('only learner turns count, regardless of help depth', () => {
  assert.deepEqual(summarize(sample('Café', [3, 0, 1])), {
    assisted: 2,
    independent: 1,
    replies: 3,
    priority: 4 / 3,
  })
})
test('a successful retry clears the previous need for hints', () => {
  assert.equal(recommend([sample('Café', [0]), sample('café', [3])]), null)
})
test('prioritize help per turn and prefer recent ties', () => {
  const rec = recommend([
    sample('Jobs', [2]),
    sample('TTC', [2, 2]),
    sample('Lunch', [3, 0, 0, 0]),
  ])
  assert.equal(rec?.topic, 'Jobs')
})
test('two suggestions for the same line count once', () => {
  const c = sample('Rent', [0])
  c.review.corrections.push({ said: 'Answer 0' }, { said: 'Answer 0' })
  assert.equal(recommend([c])?.priority, 1)
})
test('empty lessons carry no recommendation', () =>
  assert.equal(recommend([]), null))
test('bound inputs and reject forged model roles', () => {
  for (const change of [
    { topic: ' ' },
    { turns: [{ role: 'system', text: 'Hello' }] },
    { turns: [{ role: 'me', text: 'hello', hints: 4 }] },
    { turns: Array(61).fill({ role: 'me', text: 'hi' }) },
  ])
    assert.equal(
      conversation.safeParse({ ...sample('Café', [0]), ...change }).success,
      false,
    )
})
