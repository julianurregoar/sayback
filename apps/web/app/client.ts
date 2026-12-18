import { createClient } from '@supabase/supabase-js'
export const auth = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
).auth
export type Turn = { role: 'coach' | 'me'; text: string; hints?: number }
export type Review = {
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
export async function request<T>(
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const token = (await auth.getSession()).data.session?.access_token
  const res = await fetch('/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ query, variables }),
  })
  if (!res.ok)
    throw Error(
      res.status === 401 ? 'Please sign in again.' : 'Connection interrupted. Please try again.',
    )
  const data = await res.json()
  if (data.errors) throw Error(data.errors[0].message)
  return data.data.result
}
