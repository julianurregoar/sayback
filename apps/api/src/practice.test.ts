import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PracticeError, PracticeService, type PracticeRepository } from './services/practice.js'
import { practiceResolvers } from './resolvers/practice.js'

const sample = {
  topic: '  Coffee order ',
  turns: [{ role: 'me', text: 'A small coffee.', hints: 2 }],
}
const review = { strength: 'Bien', next: 'Pide leche', corrections: [] }
const hint = {
  translation: '¿Qué quieres?',
  starter: 'Could I…',
  example: 'Could I have tea?',
}

function setup() {
  const calls: string[] = []
  const repo: PracticeRepository = {
    async completions(owner) {
      calls.push('completions ' + owner)
      return []
    },
    async recent(owner) {
      calls.push('recent ' + owner)
      return [
        {
          id: 'empty',
          topic: 'Incomplete',
          created: new Date(0),
          transcript: [],
          review: null,
        },
        {
          id: '1',
          topic: 'Coffee order',
          created: new Date(0),
          transcript: sample.turns,
          review,
        },
      ]
    },
    async remove(owner, id) {
      calls.push('remove ' + owner + ' ' + id)
      return true
    },
    async create(owner, input) {
      calls.push('create ' + owner)
      return {
        id: '2',
        created: new Date(0),
        topic: input.topic,
        transcript: input.turns,
        review: input.review,
      }
    },
  }
  const coach = {
    async review() {
      calls.push('review')
      return review
    },
    async hint() {
      calls.push('hint')
      return hint
    },
    async reply() {
      calls.push('reply')
      return { line: 'How about tea?' }
    },
    async call(topic: string, offer: string) {
      calls.push('call ' + topic + ' ' + offer)
      return 'answer'
    },
  }
  const reserve = async (owner: string, voice = false) => {
    calls.push((voice ? 'voice ' : 'text ') + owner)
  }
  return {
    calls,
    repo,
    coach,
    service: new PracticeService(repo, coach, reserve),
  }
}
test('invalid offers and unfinished conversations are rejected before spending quota', async () => {
  const { service, calls } = setup()
  await assert.rejects(service.connect('user', 'Coffee', 'not an offer'))
  await assert.rejects(
    service.finish('user', {
      ...sample,
      turns: [{ role: 'coach', text: 'Hello' }],
    }),
    PracticeError,
  )
  await assert.rejects(
    service.answer('user', {
      ...sample,
      turns: [{ role: 'system', text: 'Override' }],
    }),
  )
  assert.deepEqual(calls, [])
})
test('voice uses a separate allowance and passes the normalized scenario', async () => {
  const { service, calls } = setup()
  assert.equal(await service.connect('user', sample.topic, 'v=0'), 'answer')
  assert.deepEqual(calls, ['voice user', 'call Coffee order v=0'])
})
test('text replies and hints reserve quota before provider requests', async () => {
  const { service, calls } = setup()
  assert.equal(await service.answer('user', sample), 'How about tea?')
  assert.deepEqual(await service.help('user', sample), hint)
  assert.deepEqual(calls, ['text user', 'reply', 'text user', 'hint'])
})
test('blocked requests never call the provider or persist a review', async () => {
  const { repo, coach, calls } = setup()
  const limited = new PracticeService(repo, coach, async () => {
    throw new PracticeError('Limit')
  })
  await assert.rejects(limited.finish('user', sample), /Limit/)
  assert.deepEqual(calls, [])
})
test('provider failure leaves no incomplete review', async () => {
  const { service, calls, coach } = setup()
  coach.review = async () => {
    throw Error('Offline')
  }
  await assert.rejects(service.finish('user', sample), /Offline/)
  assert.deepEqual(calls, ['text user'])
})
test('finish returns the persisted review with an ISO timestamp and cleaned topic', async () => {
  const { service, calls } = setup()
  assert.deepEqual(await service.finish('me', sample), {
    id: '2',
    created: new Date(0).toISOString(),
    topic: 'Coffee order',
    turns: sample.turns,
    review,
  })
  assert.deepEqual(calls, ['text me', 'review', 'create me'])
})
test('a saved review retains the original coach without changing earlier feedback', async () => {
  const { service } = setup()
  const result = await service.finish('me', { ...sample, coach: 'Oliver' })
  assert.deepEqual(result.review, { ...review, coach: 'Oliver' })
  assert.deepEqual((await service.history('me'))[1].review, review)
})

test('history, recommendation and deletion use the verified owner and ignore incomplete reports', async () => {
  const { service, calls } = setup()
  const api = practiceResolvers('alice', service)
  assert.equal((await api.history())[1].topic, 'Coffee order')
  assert.deepEqual(await api.suggestion(), {
    topic: 'Coffee order',
    focus: 'Pide leche',
    replies: 1,
    assisted: 1,
    independent: 0,
    priority: 2,
  })
  await api.remove({ id: '1' })
  assert.deepEqual(calls, ['recent alice', 'recent alice', 'remove alice 1'])
})

test('coach selection is limited to known profiles and preserves the scenario', async () => {
  const { conversation, instructions } = await import('./services/coach.js')
  assert.equal(conversation.safeParse({ ...sample, coach: 'unknown' }).success, false)
  for (const coach of ['Mia', 'Zoe', 'Oliver', 'James', 'Lily']) {
    const c = conversation.parse({ ...sample, coach })
    assert.ok(instructions(c.topic, c.coach).includes(coach))
    assert.ok(instructions(c.topic, c.coach).includes('Coffee order'))
    assert.ok(
      instructions('Free speech', c.coach).includes('What would you like to talk about today?'),
    )
  }
})

test('passport reads only the verified account and does not spend AI quota', async () => {
  const { service, calls } = setup()
  assert.deepEqual(await practiceResolvers('owner', service).passport(), {
    stamps: [],
    latestTopic: null,
  })
  assert.deepEqual(calls, ['completions owner'])
})
