import { test, after, mock } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'

const host = process.env.SAYBACK_TEST_SOCKET
assert.match(host ?? '', /^\/tmp\/sayback\.[a-zA-Z0-9]+$/)
const config = { host, port: 5432, database: 'postgres', ssl: false }
const pool = new pg.Pool({ ...config, user: 'sayback_api', max: 3 })
const admin = new pg.Client({ ...config, user: 'postgres' })
await admin.connect()
after(async () => {
  await pool.end()
  await admin.end()
})

// Redirect only the connection factory. Use real Prisma queries, policies and transactions.
const connect = PrismaPg.prototype.connect
mock.method(PrismaPg.prototype, 'connect', () => connect.call(new PrismaPg(pool)))
const { practices, cityStamps, reserve, finishWarmup } = await import('../src/storage/practice.ts')

test('pooled repository operations keep practice history and city stamps owner-scoped', async () => {
  const a = randomUUID(),
    b = randomUUID()
  const input = {
    topic: 'Coffee',
    turns: [{ role: 'me', text: 'Hello' }],
    review: { strength: 'Good', next: 'Practice', corrections: [] },
  }
  const saved = await practices.create(a, input)
  await Promise.all([cityStamps.add(a, 'coffee'), cityStamps.add(a, 'coffee')])
  await cityStamps.remove(b, 'coffee')
  assert.equal(await practices.remove(b, saved.id), false)
  await Promise.all(
    Array.from({ length: 12 }, async (_, i) => {
      const owner = i % 2 ? a : b
      assert.deepEqual(
        (await practices.recent(owner)).map((row) => row.id),
        owner === a ? [saved.id] : [],
      )
      assert.deepEqual(
        (await practices.completions(owner)).map((row) => row.replies),
        owner === a ? [1] : [],
      )
      assert.deepEqual(await cityStamps.list(owner), owner === a ? ['coffee'] : [])
    }),
  )
  assert.equal(await practices.remove(a, saved.id), true)
  await cityStamps.remove(a, 'coffee')
  assert.deepEqual(await cityStamps.list(a), [])
  await assert.rejects(practices.recent(''), /Missing learner identity/)
})

test('concurrent voice reservations enforce the cap and roll back both counters', async () => {
  const owner = randomUUID()
  const results = await Promise.allSettled(Array.from({ length: 7 }, () => reserve(owner, true)))
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 5)
  for (const r of results)
    if (r.status === 'rejected') assert.match(r.reason.message, /Daily practice limit/)
  const counters = async () =>
    (await admin.query(`SELECT count FROM "Allowance" WHERE id LIKE '%:call' ORDER BY id`)).rows
  assert.deepEqual(await counters(), [{ count: 5 }, { count: 5 }])
  await admin.query(`UPDATE "Allowance" SET count=35 WHERE id LIKE 'global:%:call'`)
  await assert.rejects(reserve(randomUUID(), true), /Daily practice limit/)
  assert.deepEqual(
    (await counters()).map((r) => r.count).sort((a, b) => a - b),
    [5, 35],
  )
  await admin.query(`DELETE FROM "Allowance" WHERE id LIKE '%:call'`)
  await reserve(owner, false)
})

test('GraphQL binds ownership to the verified user and masks execution errors', async (t) => {
  const { execute } = await import('../src/schema.ts')
  const a = randomUUID(),
    b = randomUUID()
  const warnings = t.mock.method(console, 'warn', () => {})
  const run = (owner, query, variables = {}) => execute(owner, { query, variables, owner: b })
  for (const body of [null, [], { query: 'x'.repeat(2501) }, { query: '{history{id} city{code}}' }])
    assert.deepEqual(await execute(a, body), { errors: [{ message: 'Invalid request.' }] })
  const privateText = 'private-sample'
  const input = { topic: 'Coffee', coach: 'Mia', turns: [{ role: 'me', text: privateText }] }
  const finish = 'mutation($input:Conversation!){result:finish(input:$input){id review{coach}}}'
  assert.deepEqual(await run(a, finish, { input: { ...input, turns: [] } }), {
    errors: [{ message: 'Respond at least once before finishing.' }],
  })
  const failed = {
    errors: [
      {
        message: 'Could not complete this request. Try again or switch to text.',
        extensions: { code: 'REQUEST_FAILED' },
      },
    ],
  }
  const fetcher = t.mock.method(globalThis, 'fetch', async () => {
    throw Object.assign(new Error('timeout ' + privateText), { code: 'PRIVATE_SAMPLE' })
  })
  assert.deepEqual(await run(a, finish, { input }), failed)
  assert.deepEqual(await practices.recent(a), [])
  assert.deepEqual(await run(a, '{privateAlias:unknown}'), failed)
  assert.deepEqual(await run(a, finish, { input: { ...input, owner: b } }), failed)
  assert.doesNotMatch(
    JSON.stringify(warnings.mock.calls.map((c) => c.arguments)),
    /private-sample|PRIVATE_SAMPLE|privateAlias/,
  )
  fetcher.mock.mockImplementation(async () => {
    throw Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })
  })
  for (const operation of ['answer(input:$input)', 'help(input:$input){example}']) {
    assert.deepEqual(
      await run(a, 'mutation($input:Conversation!){result:' + operation + '}', { input }),
      failed,
    )
  }
  assert.ok(warnings.mock.calls.some((c) => c.arguments.includes('ETIMEDOUT')))
  assert.deepEqual(await run(a, 'mutation{result:connect(topic:"Coffee",sdp:"v=0")}'), failed)
  const feedback = { strength: 'Bien', next: 'Practica', corrections: [] }
  fetcher.mock.mockImplementation(async () =>
    Response.json({ output: [{ type: 'message', content: [{ text: JSON.stringify(feedback) }] }] }),
  )
  const saved = await run(a, finish, { input })
  const { id, review } = saved.data.result
  assert.equal(review.coach, 'Mia')
  const history = '{result:history{id}}'
  assert.equal((await run(a, history)).data.result[0].id, id)
  assert.deepEqual((await run(b, history)).data.result, [])
  const remove = 'mutation($id:ID!){result:remove(id:$id)}'
  assert.equal((await run(b, remove, { id })).data.result, false)
  assert.equal((await run(a, remove, { id })).data.result, true)
})

test('uncapped practice ignores exhausted personal and shared daily counters', async (t) => {
  const { execute } = await import('../src/schema.ts')
  const owner = randomUUID()
  const day = new Date().toISOString().slice(0, 10)
  const keys = [owner, 'global'].flatMap((who) =>
    ['call', 'turn'].map((mode) => [who, day, mode].join(':')),
  )
  await admin.query(
    'INSERT INTO "Allowance" (id,count) SELECT unnest($1::text[]), 500 ON CONFLICT (id) DO UPDATE SET count=500',
    [keys],
  )
  const input = { topic: 'Coffee', turns: [{ role: 'me', text: 'Tea please' }] }
  const provider = t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('realtime/calls')) return new Response('voice answer')
    const text = JSON.stringify({
      line: 'Hello',
      translation: 'Hola',
      starter: 'Hi',
      example: 'Hi there',
      strength: 'Bien',
      next: 'Practica',
      corrections: [],
    })
    return Response.json({ output: [{ type: 'message', content: [{ text }] }] })
  })
  const voice = await execute(owner, {
    query: 'mutation{result:connect(topic:"Coffee",sdp:"v=0")}',
  })
  assert.equal(voice.data.result, 'voice answer')
  for (const field of [
    'answer(input:$input)',
    'help(input:$input){starter}',
    'finish(input:$input){id}',
  ]) {
    const result = await execute(owner, {
      query: 'mutation($input:Conversation!){result:' + field + '}',
      variables: { input },
    })
    assert.ok(result.data.result)
  }
  assert.equal(provider.mock.callCount(), 4)
  const counts = await admin.query('SELECT count FROM "Allowance" WHERE id=ANY($1)', [keys])
  assert.deepEqual(
    counts.rows.map((row) => row.count),
    [500, 500, 500, 500],
  )
})

test('Toronto days count once, continue yesterday, expire after a missed day and restart at one', async () => {
  const owner = randomUUID()
  const empty = { streak: 0, activeToday: false, collectedToday: false }
  assert.deepEqual(await cityStamps.progress(owner), empty)
  await Promise.all(['coffee', 'coffee', 'job'].map((code) => cityStamps.add(owner, code)))
  assert.deepEqual(await cityStamps.progress(owner), {
    streak: 1,
    activeToday: true,
    collectedToday: true,
  })
  assert.deepEqual(await cityStamps.progress(randomUUID()), empty)
  const age = (days) =>
    admin.query('UPDATE "CityStreak" SET "lastDay"="lastDay" - $1::int WHERE owner=$2', [
      days,
      owner,
    ])
  await age(1)
  assert.deepEqual(await cityStamps.progress(owner), {
    streak: 1,
    activeToday: false,
    collectedToday: false,
  })
  await Promise.all([cityStamps.add(owner, 'coffee'), cityStamps.add(owner, 'coffee')])
  assert.deepEqual(await cityStamps.progress(owner), {
    streak: 2,
    activeToday: true,
    collectedToday: true,
  })
  await age(2)
  assert.deepEqual(await cityStamps.progress(owner), empty)
  assert.deepEqual((await cityStamps.list(owner)).sort(), ['coffee', 'job'])
  await cityStamps.add(owner, 'job')
  assert.deepEqual(await cityStamps.progress(owner), {
    streak: 1,
    activeToday: true,
    collectedToday: true,
  })
})

test('practice, warm-up and visits share a daily streak without conflating map progress', async () => {
  const owner = randomUUID()
  const yesterday = () =>
    admin.query('UPDATE "CityStreak" SET "lastDay"="lastDay" - 1 WHERE owner=$1', [owner])
  const practice = () =>
    practices.create(owner, {
      topic: 'Coffee',
      turns: [{ role: 'me', text: 'Hi' }],
      review: { strength: 'Good', next: 'Practice', corrections: [] },
    })
  await finishWarmup(owner)
  assert.deepEqual(await cityStamps.progress(owner), {
    streak: 1,
    activeToday: true,
    collectedToday: false,
  })
  await yesterday()
  await finishWarmup(owner)
  assert.equal((await cityStamps.progress(owner)).activeToday, false)
  await practice()
  assert.deepEqual(await cityStamps.progress(owner), {
    streak: 2,
    activeToday: true,
    collectedToday: false,
  })
  assert.deepEqual(await cityStamps.list(owner), [])
  await Promise.all([practice(), cityStamps.add(owner, 'job')])
  assert.deepEqual(await cityStamps.progress(owner), {
    streak: 2,
    activeToday: true,
    collectedToday: true,
  })
  await yesterday()
  await practice()
  assert.deepEqual(await cityStamps.progress(owner), {
    streak: 3,
    activeToday: true,
    collectedToday: false,
  })
})
