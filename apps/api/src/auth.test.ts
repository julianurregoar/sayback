import assert from 'node:assert/strict'
import { test } from 'node:test'

test('Supabase verification distinguishes rejected tokens from transient outages', async (t) => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54329'
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'offline-test'
  let status = 200
  const verify = t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(String(url), 'http://127.0.0.1:54329/auth/v1/user')
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer sample')
    return Response.json(status === 200 ? { id: 'verified' } : { message: 'private detail' }, {
      status,
    })
  })
  const { identity } = await import('./auth.js')
  assert.equal(await identity('Basic sample'), undefined)
  assert.equal(verify.mock.callCount(), 0)
  assert.equal(await identity('Bearer sample'), 'verified')
  status = 401
  assert.equal(await identity('Bearer sample'), undefined)
  for (status of [429, 500]) {
    await assert.rejects(identity('Bearer sample'), { message: 'Identity provider unavailable' })
  }
})
