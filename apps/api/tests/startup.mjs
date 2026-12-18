import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Server } from 'node:net'
import { once } from 'node:events'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import { randomUUID } from 'node:crypto'

test(
  'production bootstrap serves health and rejects a database role that bypasses RLS',
  { timeout: 10000 },
  async (t) => {
    const host = process.env.SAYBACK_TEST_SOCKET
    assert.match(host ?? '', /^\/tmp\/sayback\.[a-zA-Z0-9]+$/)
    process.env.PORT = '0'
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54329'
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test'
    process.env.DATABASE_URL = 'postgresql://postgres@127.0.0.1:5432/postgres'
    const pool = new pg.Pool({
      host,
      user: 'postgres',
      database: 'postgres',
      port: 5432,
      ssl: false,
    })
    t.after(() => pool.end())
    const connect = PrismaPg.prototype.connect
    t.mock.method(PrismaPg.prototype, 'connect', () => connect.call(new PrismaPg(pool)))
    const listen = Server.prototype.listen
    const ready = Promise.withResolvers()
    t.mock.method(
      Server.prototype,
      'listen',
      function (port, address, ...args) {
        assert.equal(port, 0)
        ready.resolve(this)
        return listen.call(this, port, '127.0.0.1', ...args)
      },
      { times: 1 },
    )
    await import('../src/main.ts')
    const server = await ready.promise
    t.after(() => server.close())
    if (!server.listening) await once(server, 'listening')
    const endpoint = 'http://127.0.0.1:' + server.address().port + '/graphql'
    const send = globalThis.fetch
    assert.deepEqual(await (await send(endpoint)).json(), { status: 'online' })
    t.mock.method(globalThis, 'fetch', async (url) => {
      assert.equal(String(url), 'http://127.0.0.1:54329/auth/v1/user')
      return Response.json({ id: randomUUID() })
    })
    const warning = t.mock.method(console, 'warn', () => {})
    const response = await send(endpoint, {
      method: 'POST',
      headers: { Authorization: 'Bearer sample', 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{history{id}}' }),
    })
    const result = await response.json()
    assert.equal(result.errors[0].extensions.code, 'REQUEST_FAILED')
    assert.equal(result.data, undefined)
    assert.equal(warning.mock.callCount(), 1)
    const { practices } = await import('../src/storage/practice.ts')
    await assert.rejects(
      practices.recent(randomUUID()),
      /Database role must enforce learner isolation/,
    )
  },
)
