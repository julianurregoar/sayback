import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CityService, places } from './services/city.js'
import { cityResolvers } from './resolvers/city.js'
function fixture() {
  const storage = new Set<string>()
  const service = new CityService({
    async progress() {
      return { streak: 1, activeToday: true, collectedToday: true }
    },
    async list(owner) {
      return [...storage]
        .filter((row) => row.startsWith(owner + ':'))
        .map((row) => row.split(':')[1])
    },
    async add(owner, code) {
      storage.add(owner + ':' + code)
    },
    async remove(owner, code) {
      storage.delete(owner + ':' + code)
    },
  })
  const a = cityResolvers('a', service)
  const b = cityResolvers('b', service)
  return { a, b, storage, reading: { ...places[0], accuracy: 15, timestamp: Date.now() } }
}
test('city verification rejects stale, uncertain, invalid and distant fixes before storage', async () => {
  const { a, reading, storage } = fixture()
  for (const [change, expected] of [
    [{ accuracy: 51 }, 'INACCURATE'],
    [{ accuracy: -1 }, 'INVALID'],
    [{ lat: 91 }, 'INVALID'],
    [{ code: 'invented' }, 'INVALID'],
    [{ lng: NaN }, 'INVALID'],
    [{ timestamp: Date.now() - 90000 }, 'STALE'],
    [{ timestamp: Date.now() + 50000 }, 'STALE'],
    [{ lat: reading.lat + 0.00091 }, 'FAR'],
    [{ lng: reading.lng + 0.0013 }, 'FAR'],
  ] as const) {
    assert.equal((await a.checkIn({ input: { ...reading, ...change } })).status, expected)
  }
  assert.equal(storage.size, 0)
})
test('a nearby learner gets one mark, private to that account and removable', async () => {
  const { a, b, storage, reading } = fixture()
  const input = { ...reading, lat: reading.lat + 0.00089, owner: 'b' }
  await Promise.all([a.checkIn({ input }), a.checkIn({ input })])
  assert.deepEqual(await a.collection(), {
    places: await a.city(),
    streak: 1,
    activeToday: true,
    collectedToday: true,
  })
  assert.deepEqual([...storage], ['a:first'])
  assert.equal((await b.city())[0].visited, false)
  await b.removeVisit({ code: 'first' })
  assert.equal((await a.city())[0].visited, true)
  await a.removeVisit({ code: 'first' })
  assert.equal(storage.size, 0)
})
test('each Toronto place uses one of the ten existing stamps', () => {
  assert.deepEqual(
    places.map((p) => p.code),
    [
      'first',
      'coffee',
      'apartment',
      'job',
      'neighbour',
      'streetcar',
      'counter',
      'free',
      'repeat',
      'five',
    ],
  )
})
