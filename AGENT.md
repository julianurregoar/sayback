# Working on SayBack

SayBack helps Spanish-speaking adults rehearse English conversations. Preserve the short path from a public warmup to signup, a real practice session, Spanish coaching and another attempt. Read [the product core](docs/product.md) for coaching and progress rules, [DESIGN.md](DESIGN.md) before changing that journey and [README.md](README.md) for setup and deployment.

## Where to make changes

- `apps/web/app` contains the Next.js interface. Start with `page.tsx` for entry and authentication, `workspace.tsx` for navigation and history, and `library.tsx` for situations. Keep the public exercises in `warmup.tsx` available before signup. Hand the selected situation to authenticated practice.
- Look in `apps/web/components/ui/` before creating a UI component. Reuse existing components such as `CoachPhoto`, `CoachPicker` and `LanguageSwitch`. Put new shared UI components and their CSS modules there and import them directly. Keep screen orchestration in `apps/web/app/` and use `apps/web/app/coaches.ts` for coach profiles.
- `practice.tsx` coordinates conversation state and hints. `voice.ts` manages WebRTC. Stop microphone tracks and close connections when leaving or switching to text. `report.tsx` renders saved feedback and runs the recall exercise locally.
- `apps/web/app/client.ts` attaches the Supabase access token. Nested GraphQL fields and types must agree with the API. Check both the live review and the saved history view after response changes.
- `apps/api/src` hosts the NestJS API. Follow requests from `main.ts` and `auth.ts` through `schema.ts` and `resolvers/practice.ts`. Put learning rules in `services/learning.ts`, orchestration in `services/practice.ts`, provider calls in `services/coach.ts`, and database operations in `storage/practice.ts`.
- `vercel.json` routes pages to the web service and `/graphql` to the coach service. Local development uses a Next.js rewrite. A successful health GET says nothing about signed-in POSTs, database access or AI availability.

## Adding a feature

Follow a completed conversation end to end. Define its GraphQL shape, validate inputs on the server, and pass the verified learner to the service. Keep AI calls behind the coach service and all practice table access behind the repository. The web app uses Supabase for authentication and GraphQL for practice data. Return safe, actionable errors and preserve the learner’s draft on recoverable failures.

Change the UI and its tests together. Update [README.md](README.md) when a workflow changes and `.env.example` when configuration changes. Verify the target before deploying or applying SQL. Use reference projects for patterns only. Keep their code, credentials and data out of this public repo.

## Web conventions

Tailwind CSS 4, React Hook Form and Playwright are installed. See the authentication form in `apps/web/app/page.tsx` for the form submission pattern. The web app also uses native controls and CSS modules. Add shadcn/ui primitives when a feature first needs them.

- **Tailwind CSS** handles layout, spacing and responsive states. Reuse the tokens in `apps/web/app/style.css` and the typography in [DESIGN.md](DESIGN.md). Keep specialized visual effects and exercise styles scoped to their components.
- **shadcn/ui** provides reusable controls. Add the necessary primitives under `apps/web/components/ui/`, import each directly, and extend shared variants instead of copying controls across features. Keep these components presentational. Use links for destinations and buttons for actions. Preserve visible focus and accessible labels.
- **React Hook Form** owns editable values for new or revised forms, including single-field forms. Use `useForm`, `register` or `Controller`, and `handleSubmit`. Avoid duplicate state or a second parsing step with `FormData`. Put reusable bindings in `components/forms/` and keep submission, reset and error handling in the feature. For structured validation, add Zod and `@hookform/resolvers` to the web package and use `zodResolver`. Show field errors next to their controls. Always validate and authorize at the API boundary.

## Data and identity

1. For a new database, run `apps/api/prisma/setup.sql` then `rls.sql` and `visits.sql` once as migration owner. Set the separate login password securely, for example with `\password sayback_api` in an administrative psql session.
2. Use the non-owner `sayback_api.PROJECT_REF` in the Supabase transaction pooler URL. The runtime checks the role and active row-level security on all three tables. Keep migration credentials out of the app.
3. Derive ownership from the verified Supabase session. Keep explicit owner filters and transaction-local `sayback.owner` inside `scoped`. A connection-wide setting can leak identity across pooled requests. Only quota reservations set `sayback.bucket`. Update personal and shared counters atomically.
4. Store transcripts and feedback on completion. Keep microphone audio out of storage, and keep private conversations, tokens and credentials out of logs and commits. Only the Supabase URL, publishable key and website-restricted Maps JavaScript key belong in public client configuration. Do not log or store GPS readings. Test simulated visits with disposable accounts.

## Run and verify

Use Node 24 and pnpm 10.33.4. Run `pnpm install --frozen-lockfile`, configure root `.env.local` from `.env.example`, and run `pnpm dev`. This generates the Prisma client and starts the web app on port 3003 and the API on 4000. After schema changes regenerate with `pnpm --filter api generate`.

- `pnpm test` runs the offline API tests. `pnpm check` adds lint, formatting verification and both builds.
- `pnpm test:rls` checks real PostgreSQL isolation with the restricted connection. It uses two random identities and rolls back its writes. Extend it when changing policies.
- **Playwright** runs separately against a running app. Extend `tests/e2e/` for changed flows. Prefer roles and labels, assert visible outcomes and cover a recovery path such as denied microphone permission. Keep the anonymous warmup and signup smoke in `landing.spec.ts` so both desktop and mobile projects run it.
- Follow the [browser test guide](tests/e2e/README.md). Run `pnpm test:e2e landing.spec.ts` locally first. The full suite creates disposable accounts and can incur AI charges. Live voice requires `SAYBACK_LIVE_VOICE=1`. Report which checks ran and whether they targeted local or production.
