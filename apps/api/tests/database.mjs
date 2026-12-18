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
const { practices, cityStamps, reserve } = await import('../src/storage/practice.ts')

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
  await reserve(owner, false)
})
