import { test } from 'node:test'
import assert from 'node:assert/strict'
import { passport } from './services/passport.js'
function sample(id: number, topic: string, replies = 1) {
  return { id: String(id), created: new Date(id * 1000), topic, replies }
}
test('only completed learner replies qualify and custom topics can earn milestones', () => {
  const { stamps, latestTopic } = passport([
    sample(1, 'Free speech', 0),
    sample(2, 'Bus', 4),
    sample(3, ' bus ', 5),
  ])
  assert.equal(latestTopic, ' bus ')
  assert.deepEqual(
    stamps.map((x) => [x.code, x.practiceId]),
    [
      ['first', '2'],
      ['repeat', '3'],
      ['five', '3'],
    ],
  )
})
test('each stamp is awarded once across the whole saved record, even beyond history', () => {
  const first = sample(1, 'Coffee run · Order your usual and ask for a change.')
  const rest = Array.from({ length: 35 }, (_, i) => sample(i + 2, 'Free speech'))
  const { stamps } = passport([first, ...rest])
  assert.deepEqual(
    stamps.map((x) => x.code),
    ['first', 'coffee', 'free', 'repeat'],
  )
  assert.equal(stamps[1].earnedAt, first.created.toISOString())
  assert.deepEqual(
    passport(rest).stamps.map((x) => x.code),
    ['first', 'free', 'repeat'],
  )
})

test('the six built-in practice cards all unlock their own stamp', async () => {
  const { scenes } = await import('../../web/app/scenes.js')
  const { stamps } = passport(
    scenes.map(([name, goal], index) => sample(index, name + ' · ' + goal)),
  )
  assert.deepEqual(
    stamps.map((s) => s.code),
    ['first', 'coffee', 'apartment', 'job', 'neighbour', 'streetcar', 'counter'],
  )
})
