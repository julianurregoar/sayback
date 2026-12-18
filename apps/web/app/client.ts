import { createClient } from '@supabase/supabase-js'
export const auth = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
).auth
export type Turn = { role: 'coach' | 'me'; text: string; hints?: number }
export type Review = {
  coach?: string | null
  strength: string
  next: string
  corrections: { said: string; better: string; why: string }[]
}
export type Entry = {
  id: string
  created: string
  topic: string
  turns: Turn[]
  review: Review | null
}
export class SessionError extends Error {
  constructor() {
    super('Please sign in again.')
  }
}

// The passport and practice suggestion load together. Share a refresh and
// never replay a request under a different account after a tab switches users.
let renewing: ReturnType<typeof auth.refreshSession> | undefined
async function recover(owner: string, rejected: string) {
  const current = (await auth.getSession()).data.session
  if (!current || current.user.id !== owner) throw new SessionError()
  if (current.access_token !== rejected) return current.access_token
  renewing ??= auth.refreshSession().finally(() => {
    renewing = undefined
  })
  const {
    data: { session },
    error,
  } = await renewing
  if (error && (!error.status || error.status >= 500 || error.status === 429))
    throw Error('Connection interrupted. Please try again.')
  if (!session || session.user.id !== owner) throw new SessionError()
  return session.access_token
}
export async function request<T>(
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const session = (await auth.getSession()).data.session
  if (!session) throw new SessionError()
  const post = (token: string) =>
    fetch('/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ query, variables }),
    })
  let res = await post(session.access_token)
  // A 401 occurs before the GraphQL resolver runs. Never retry ambiguous failures.
  if (res.status === 401) res = await post(await recover(session.user.id, session.access_token))
  if (res.status === 401) throw new SessionError()
  if (!res.ok) throw Error('Connection interrupted. Please try again.')
  const data = await res.json()
  if (data.errors) throw Error(data.errors[0].message)
  return data.data.result
}
