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
