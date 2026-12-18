import { createClient } from '@supabase/supabase-js'
const auth = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
).auth
export async function identity(bearer: string) {
  if (!bearer?.startsWith('Bearer ')) return
  const { data, error } = await auth.getUser(bearer.slice(7))
  if (error) {
    if (!error.status || error.status === 429 || error.status >= 500)
      throw new Error('Identity provider unavailable')
    return
  }
  return data.user?.id
}
