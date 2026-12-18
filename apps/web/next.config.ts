import type { NextConfig } from 'next'
const config: NextConfig = { devIndicators:false, env:{NEXT_PUBLIC_SUPABASE_URL:process.env.NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY},
  async rewrites(){
    return process.env.NODE_ENV==='development' ? [{source:'/graphql',destination:'http://127.0.0.1:4000/graphql'}] : []
  }
}
export default config
