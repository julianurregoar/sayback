import { test } from 'node:test'
import assert from 'node:assert/strict'
import { call, conversation, hint, reply, review } from './services/coach.js'

const input = conversation.parse({
  topic: 'Coffee',
  turns: [
    { role: 'coach', text: 'Hello' },
    { role: 'me', text: 'Tea please' },
  ],
})
const output = (value: unknown) =>
  Response.json({ output: [{ type: 'message', content: [{ text: JSON.stringify(value) }] }] })

test('AI failures, invalid responses and timeouts permit a fresh attempt without logging content', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const request = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('private detail', { status: 503 }),
  )
  await assert.rejects(reply(input), /provider/)
  assert.equal(request.mock.callCount(), 1)
  assert.doesNotMatch(
    JSON.stringify(warn.mock.calls.map((c) => c.arguments)),
    /private detail|Tea please/,
  )
  request.mock.mockImplementation(async () => output({ line: 42 }))
  await assert.rejects(reply(input), { name: 'ZodError' })
  request.mock.mockImplementation(async () => Response.json({ output: [] }))
  await assert.rejects(reply(input), SyntaxError)
  const timeout = t.mock.method(AbortSignal, 'timeout', (ms: number) => {
    assert.equal(ms, 26000)
    return AbortSignal.abort(new DOMException('Deadline exceeded', 'TimeoutError'))
  })
  request.mock.mockImplementation(async (_url: unknown, init: RequestInit = {}) => {
    init.signal?.throwIfAborted()
    return output({ line: 'OK' })
  })
  await assert.rejects(reply(input), { name: 'TimeoutError' })
  timeout.mock.restore()
  assert.deepEqual(await reply(input), { line: 'OK' })
  assert.equal(request.mock.callCount(), 5)
})

test('structured coaching disables storage and filters corrections to learner turns', async (t) => {
  const tip = { translation: 'Hola', starter: 'Hi', example: 'Hi there' }
  const request = t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://api.openai.com/v1/responses')
    const body = JSON.parse(String(init.body))
    assert.equal(body.store, false)
    assert.equal(body.text.format.strict, true)
    assert.deepEqual(JSON.parse(body.input), input)
    return output(tip)
  })
  assert.deepEqual(await hint(input), tip)
  const fix = { said: 'Tea please', better: 'Tea, please.', why: 'Pausa' }
  request.mock.mockImplementation(async () =>
    output({
      strength: 'Bien',
      next: 'Practica',
      corrections: [{ ...fix, said: 'Hello' }, fix, fix, fix, fix],
    }),
  )
  assert.deepEqual((await review(input)).corrections, [fix, fix, fix])
})

test('voice uses the selected coach and falls back to Mia on a later request', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://api.openai.com/v1/realtime/calls')
    assert.ok(init.body instanceof FormData)
    assert.equal(init.body.get('sdp'), 'v=0')
    return new Response(JSON.parse(String(init.body.get('session'))).audio.output.voice)
  })
  assert.equal(await call('Coffee', 'v=0', 'Oliver'), 'cedar')
  assert.equal(await call('Coffee', 'v=0'), 'marin')
})
