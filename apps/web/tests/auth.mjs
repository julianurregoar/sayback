// Run with Node 24 and the public Supabase configuration from the repo root:
// node --env-file=.env.local --test apps/web/tests/auth.mjs
// Optional AUTH_TEST_EMAIL and AUTH_TEST_PASSWORD must belong to a separate test account.
// Set AUTH_TEST_ORIGIN to check a trusted deployed URL instead of localhost.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const origin = new URL(process.env.AUTH_TEST_ORIGIN || 'http://localhost:3003').origin
const email = process.env.AUTH_TEST_EMAIL
const password = process.env.AUTH_TEST_PASSWORD
const config = { auth: { persistSession: false, autoRefreshToken: false } }

async function history(token) {
  return fetch(origin + '/graphql', {
    method: 'POST',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: JSON.stringify({ query: '{history{id}}' }),
  })
}

test('practice history rejects unauthenticated requests', async () => {
  assert.equal((await history()).status, 401)
})

test('Google authorization points to the Supabase callback', { skip: !url || !key }, async (t) => {
  const headers = { apikey: key }
  const settings = await fetch(url + '/auth/v1/settings', { headers })
  assert.equal(settings.status, 200)
  if (!(await settings.json()).external.google)
    return t.skip('Optional Google provider is disabled')
  const params = new URLSearchParams({ provider: 'google', redirect_to: origin + '/' })
  const res = await fetch(url + '/auth/v1/authorize?' + params, { headers, redirect: 'manual' })
  assert.equal(res.status, 302)
  const target = new URL(res.headers.get('location'))
  assert.equal(target.origin, 'https://accounts.google.com')
  assert.equal(target.searchParams.get('redirect_uri'), url + '/auth/v1/callback')
})

test(
  'email sign-in authorizes history and sign-out clears the local session',
  {
    skip: !email || !password,
  },
  async () => {
    const { auth } = createClient(url, key, config)
    const { data, error } = await auth.signInWithPassword({ email, password })
    assert.equal(error?.code, undefined)
    assert.ok(data.session)
    try {
      const result = await history(data.session.access_token)
      assert.ok(result.ok)
      assert.ok(Array.isArray((await result.json()).data?.history))
    } finally {
      assert.equal((await auth.signOut({ scope: 'local' })).error?.code, undefined)
      assert.ok(!(await auth.getSession()).data.session)
    }
  },
)
