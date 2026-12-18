import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from './http.js'

test('HTTP protections cover health, rejected bodies and verified requests', async (t) => {
  let verified = 0
  const app = await createApp(
    async (token) => {
      verified++
      if (token === 'Bearer unavailable') throw Error('private detail')
      if (token === 'Bearer valid') return 'learner'
    },
    async (owner) => ({ owner }),
  )
  await app.listen(0, '127.0.0.1')
  t.after(() => app.close())
  const url = (await app.getUrl()) + '/graphql'
  const post = (body: string, authorization = 'Bearer valid', type = 'application/json') =>
    fetch(url, { method: 'POST', headers: { authorization, 'Content-Type': type }, body })
  const health = await fetch(url)
  assert.equal(health.status, 200)
  assert.equal(health.headers.get('x-frame-options'), 'DENY')
  assert.equal(health.headers.get('x-powered-by'), null)
  assert.equal((await post('{}', '')).status, 401)
  assert.equal((await post('{}', 'Bearer valid', 'text/plain')).status, 415)
  assert.equal((await post(JSON.stringify({ text: 'a'.repeat(102400) }))).status, 413)
  const invalid = await post('{"private detail":')
  assert.equal(invalid.status, 400)
  assert.doesNotMatch(await invalid.text(), /private detail/)
  assert.equal(invalid.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(verified, 0)
  assert.equal((await post('{}', 'Bearer invalid')).status, 401)
  assert.equal((await post('{}', 'Bearer unavailable')).status, 503)
  const ok = await post('{}')
  assert.equal(ok.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await ok.json(), { owner: 'learner' })
})

test('HTTP throttling stops work before calling the next service', async (t) => {
  let checks = 0
  let operations = 0
  const app = await createApp(
    async (token) => {
      checks++
      return token
    },
    async () => ++operations,
  )
  await app.listen(0, '127.0.0.1')
  t.after(() => app.close())
  const url = (await app.getUrl()) + '/graphql'
  async function post(token: string) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: '{}',
    })
    await res.text()
    return res.status
  }
  for (let i = 0; i < 60; i++) assert.equal(await post('one'), 201)
  assert.equal(await post('one'), 429)
  assert.equal(operations, 60)
  assert.equal(await post('two'), 201)
  for (let i = 62; i < 600; i++) assert.equal(await post('one'), 429)
  assert.equal(await post('two'), 429)
  assert.equal(checks, 600)
  assert.equal(operations, 61)
})
