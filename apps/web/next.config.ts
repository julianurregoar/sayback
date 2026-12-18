import type { NextConfig } from 'next'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'

// Only publish browser-safe configuration. Restrict the map key to Maps JS and known origins.
const path = resolve(process.cwd(), '../../.env.local')
const local = existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {}
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(self), microphone=(self)' },
        ],
      },
    ]
  },
  env: {
    NEXT_PUBLIC_GOOGLE_MAPS_KEY:
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || local.NEXT_PUBLIC_GOOGLE_MAPS_KEY,
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL || local.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      local.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
  async rewrites() {
    return process.env.NODE_ENV === 'development'
      ? [
          {
            source: '/graphql',
            destination: `http://127.0.0.1:${Number(process.env.SAYBACK_API_PORT || local.SAYBACK_API_PORT) || 4000}/graphql`,
          },
        ]
      : []
  },
}
export default config
