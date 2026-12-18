import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowed } from './operation.js'

test('accepts the client result alias, full review and voice operation', () => {
  assert.ok(
    allowed(
      '{result:history{id created topic turns{role text hints} review{strength next corrections{said better why}}}}',
    ),
  )
  assert.ok(
    allowed(
      'mutation OpenVoice($topic:String!,$sdp:String!,$coach:String){result:connect(topic:$topic,sdp:$sdp,coach:$coach)}',
    ),
  )
})

test('limits operation count, field count, nesting and schema access', () => {
  for (const query of [
    '{history{id} passport{latestTopic}}',
    'query A{history{id}} query B{history{id}}',
    '{__schema{queryType{name}}}',
    '{history{... on Practice{id}}}',
    '{history{copy:turns{text}}}',
    '{history{review{corrections{why{extra}}}}}',
    '{history{' + 'id '.repeat(24) + '}}',
    'subscription {history{id}}',
    '{',
  ])
    assert.equal(allowed(query), false, query)
})
