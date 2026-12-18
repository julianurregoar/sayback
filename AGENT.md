# Working on SayBack

SayBack helps Spanish-speaking adults rehearse English conversations. Preserve the short path from a public warmup to signup, a real practice session, Spanish coaching and another attempt. Read [DESIGN.md](DESIGN.md) before changing that journey and [README.md](README.md) for setup and deployment.

## Where to make changes

- `apps/web/app` contains the Next.js interface. Start with `page.tsx` for entry and authentication, `workspace.tsx` for navigation and history, and `library.tsx` for situations. Keep the public warmup independent of authenticated practice.
- `practice.tsx` coordinates conversation state and hints. `voice.ts` manages WebRTC. Stop microphone tracks and close connections when leaving or switching to text. `report.tsx` renders saved feedback and runs the recall exercise locally.
- `apps/web/app/client.ts` attaches the Supabase access token. Nested GraphQL fields and types must agree with the API. Check both the live review and the saved history view after response changes.
- `apps/api/src` hosts the NestJS API. Follow requests from `main.ts` and `auth.ts` through `schema.ts` and `resolvers/practice.ts`. Put learning rules in `services/learning.ts`, orchestration in `services/practice.ts`, provider calls in `services/coach.ts`, and database operations in `storage/practice.ts`.
- `vercel.json` routes pages to the web service and `/graphql` to the coach service. Local development uses a Next.js rewrite. A successful health GET says nothing about signed-in POSTs, database access or AI availability.

## Data and identity

1. For a new database, run `apps/api/prisma/setup.sql` then `rls.sql` once as migration owner. Set the separate login password securely, for example with `\password sayback_api` in an administrative psql session.
2. Use the non-owner `sayback_api.PROJECT_REF` in the Supabase transaction pooler URL. The runtime checks the role and active row-level security on both tables. Keep migration credentials out of the app.
3. Derive ownership from the verified Supabase session. Keep explicit owner filters and transaction-local `sayback.owner` inside `scoped`. A connection-wide setting can leak identity across pooled requests. Only quota reservations set `sayback.bucket`. Update personal and shared counters atomically.
4. Store transcripts and feedback on completion. Keep microphone audio out of storage, and keep private conversations, tokens and credentials out of logs and commits. Only the Supabase URL and publishable key belong in public client configuration.

## Run and verify

Use Node 24 and pnpm 10.33.4. Run `pnpm install --frozen-lockfile`, configure root `.env.local` from `.env.example`, and run `pnpm dev`. This generates the Prisma client and starts the web app on port 3003 and the API on 4000. After schema changes regenerate with `pnpm --filter api generate`.

- `pnpm test` runs the offline API tests. `pnpm check` adds lint, formatting verification and both builds.
- `pnpm test:rls` checks real PostgreSQL isolation with the restricted connection. It uses two random identities and rolls back its writes. Extend it when changing policies.
- [Browser checks](tests/e2e/README.md) run separately with the app running. Use `pnpm test:e2e landing.spec.ts` for public desktop and mobile checks. Full tests create accounts and may incur AI charges. Report which checks ran and whether they targeted local or production.
