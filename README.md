# SayBack

[Try the live app](https://sayback-ten.vercel.app) · [Product, coaching and progress](docs/product.md) · [Browser test guide](tests/e2e/README.md)

My daughter moved to Toronto and started learning English. She often understands a question but needs a moment to find the words to answer. I built SayBack so she can rehearse those moments in private, with help in Spanish when she needs it.

The selected coach guides the warm-up, practice, hints and passport. New reviews keep the coach’s name even after you change your preference. Older conversations without a saved coach use a neutral partner label.

The five AI coach avatars are designed to make the first conversation less intimidating and give learners a familiar practice partner to return to. Learners can preview each voice, choose a coaching style and switch as their needs change. [The product guide](docs/product.md#why-we-use-ai-coach-avatars) explains how we would test whether this encourages repeat practice.

## Language and installation

Switch between **EN** and **ES** in the header at any time. SayBack starts with the browser language when supported and remembers your choice on this device. Practice stays in English and coaching stays in Spanish. Interface copy lives in [the locale files](apps/web/app/locales).

Select **Install SayBack** in the footer. On iPhone or iPad, open the site in Safari and choose **Share → Add to Home Screen**. The installed app opens in a standalone window. It needs an internet connection for authentication and practice. The production service worker provides a bilingual reconnect screen without caching transcripts or API responses.

## Try a conversation

Explore three fictional before-and-after examples on the landing page. Each opens the matching warm-up.

Listen to the five AI coaches and choose a voice and style. Your browser remembers the initial selection. In the practice room, select **Change coach** to preview another voice. Confirm your choice to save it to your profile for future voice and text conversations. Closing the picker leaves your coach and custom situation unchanged. Select **Start practicing** and choose a situation. Try two replies, listen to the questions, and see a short explanation in Spanish. You can skip the warm-up or sign in directly.

1. Select **Save my progress**. Create an account with an email and a password of at least eight characters, or continue with Google. The hosted app provides the AI access.
2. Review your warm-up phrases and select **Practice out loud** to continue the same situation. Or choose **Apartment viewing** or describe your own situation in English or Spanish. **Free speech** starts a voice conversation without a script.
3. Select **Start speaking**, allow microphone access, and wait for the first question. Speak naturally and pause for about two seconds. A brief network interruption leaves voice selected. If the call drops, SayBack tries one replacement connection and restores up to 12 recent turns. A replacement uses another voice start and keeps the original timer. You can retry manually or choose **Use text** and return to voice with **Start speaking**.
4. Select **I’m stuck** to see the question in Spanish. Reveal a sentence starter and then a sample answer if needed. Voice input pauses while you read. Resume your mic to answer. In text mode, **Retry** replaces the last exchange.
5. After at least one reply, select **Finish & review**. Listen to a suggested phrase, try writing it from memory, then revisit the report in **History**. You can delete individual reports.

## Collect Toronto stamps

Open **Passport** in the practice room to explore ten illustrated stamps. Pick the café stamp and select **Practice now**. Finish a coffee order to see your first two stamps on the review. Hints are welcome. [How stamps work](docs/product.md#a-toronto-passport-for-practice).

## Explore Toronto

After signing in, open [Explore Toronto](https://sayback-ten.vercel.app/explore) at the top of the practice room. Each of the ten existing stamp designs has a public Toronto stop. Pick a marker or use the place list. You can rehearse from home. To earn the green city mark, tap **Collect nearby**. The first check-in of the day works at any stop within 100 metres. After that, SayBack looks for the nearest unvisited stop. You can then reflect with your coach. No visit is required to use the rest of SayBack.

Select the book and count above the map to open **My Toronto stamps**. Tap a stamp to see its stop. The flame in the signed-in navbar shows one daily streak across SayBack. Save the initial warm-up, finish a conversation with a review, or check in at any Toronto stop. Each Toronto calendar day counts once. Missing a full day resets the streak and keeps your stamps. Existing dated conversation and check-in streaks count. Undated visits cannot be counted retroactively.

The device asks for location permission on check-in. The API uses a single reading to verify proximity. The account stores the stamp codes, the latest activity date, the streak length, whether that day included a visit and whether the initial warm-up has already been credited. The stamp identifies a public place, so it can reveal a visit. Use **Remove visit** to delete that mark. The streak stays independent of the mark. Location reports can be simulated and are not proof of a conversation. [See the product notes](docs/product.md#explore-toronto).

## What runs where

- **Warm-up**. When you choose to save, the tab keeps the selected situation, answer choices and translation count for up to an hour to carry them through sign-in. They become part of your Supabase Auth profile. Existing saved warm-ups take priority. The exercise needs no microphone or AI calls.
- **Web**. Next.js and React render the conversation, subtitles, and a voice visualization driven by the audio signal. Supabase Auth manages the session.
- **API**. NestJS verifies the session with Supabase on each GraphQL POST. The [schema](apps/api/src/schema.ts) uses GraphQL.js. [Resolvers](apps/api/src/resolvers) bind the verified account to [services](apps/api/src/services). [Storage](apps/api/src/storage) uses Prisma with the Supabase PostgreSQL connection pooler. The browser has no direct table access.
- **Voice**. The server exchanges the browser's SDP offer with OpenAI. Audio then travels directly over WebRTC. The app uses gpt-realtime-mini for conversation and gpt-4o-mini-transcribe for learner captions.
- **Text and feedback**. The Responses API uses gpt-4.1-mini and structured output validated with Zod. Suggested corrections must quote a learner turn. SayBack counts hints itself.
- **Next practice**. For each topic in the 30 most recent reviews, take the latest attempt. Add the number of hints and one point for each corrected reply, then divide by the reply count. Suggest the topic with the highest positive result, breaking ties by recency. This prioritizes practice without assigning a proficiency score.

## Run locally

Use Node.js 24 and pnpm 10.33.4 from the package manifest. You need a separate Supabase project and a funded OpenAI API key with access to the models above.

```sh
git clone https://github.com/julianurregoar/sayback.git
cd sayback
pnpm install --frozen-lockfile
cp .env.example .env.local
```

1. Run [setup.sql](apps/api/prisma/setup.sql) once in the new project's Supabase SQL Editor. The script creates two tables, enables row-level security, and revokes browser access. Run [rls.sql](apps/api/prisma/rls.sql), [visits.sql](apps/api/prisma/visits.sql), [streak.sql](apps/api/prisma/streak.sql) and [activity.sql](apps/api/prisma/activity.sql) once as the migration owner. Assign a strong, unique password to the new `sayback_api` login using an administrator session (for example, with the interactive psql command `\password sayback_api`). Use the restricted login for the application pooler URL, replacing `postgres.PROJECT` with `sayback_api.PROJECT`. The runtime checks for active row policies and sets the verified identity only inside a transaction. Prisma also filters by owner.
2. Fill the root `.env.local` with the public Supabase URL and publishable key, a transaction pooler `DATABASE_URL` with a URL-encoded password, and server-only `OPENAI_API_KEY`. Use a hosted Supabase pooler compatible with the bundled Supabase CA.
3. Enable email/password signup. Allow `http://localhost:3003/` under Auth redirect URLs. The assessment deployment allows immediate email signup. If email confirmation is enabled, confirm the account before signing in. Google is optional. Configure a Google web client with `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` and store its credentials in Supabase Auth.
4. For the interactive map, enable Maps JavaScript API in a billing-enabled Google Cloud project. Set `NEXT_PUBLIC_GOOGLE_MAPS_KEY` to a browser key restricted to that API and the exact local website, such as `http://localhost:3003/*`. Use a separate restricted production key. Without a key, use the place list and external Maps links. Map loads can incur charges.
5. Run `pnpm dev`. This generates Prisma and starts [Next.js](http://localhost:3003) and [NestJS](http://localhost:4000/graphql). Next.js proxies GraphQL locally. A GET checks API health. Send operations by authenticated POST.

## Request security

Send one GraphQL operation per POST with a Supabase bearer token and uncompressed `application/json` up to 100 KiB. The API accepts a single root field with an optional alias, at most 24 fields total and four levels including the root. Fragments, nested aliases, introspection and subscriptions are disabled. Keep conversation content in variables.

Each API instance allows 600 identity checks per minute across callers and 60 operations per verified learner per minute. The counters reset on restart. A busy instance can return HTTP 429 to any caller, and separate instances have independent counters. Use an edge rate limit for deployment-wide protection. Daily practice quotas are temporarily disabled.

Run `pnpm audit` and `pnpm check` after dependency changes. Review the scoped overrides in `pnpm-workspace.yaml` when upgrading NestJS or Prisma. The offline HTTP tests use a local listener and a stub identity provider. The landing tests check browser headers on the running web app.

## Verification and deployment

- `pnpm check` runs ESLint, Prettier verification, unit tests and both builds. Use `pnpm format` or `pnpm lint:fix` to apply fixes.
- `pnpm test:rls` verifies real database isolation with two random identities inside a rolled-back transaction. Run it with the restricted connection.
- `pnpm test` runs offline tests for practice logic, quotas, validation, and owner-scoped service calls.
- `pnpm test:coverage` generates Prisma, creates a temporary PostgreSQL cluster on a private Unix socket, applies the three SQL scripts, and runs the API and isolation suites. Install PostgreSQL server tools with `pg_config` on PATH and run as a non-root user on macOS or Linux. The suite uses simulated Supabase and OpenAI responses and needs no credentials. It shuts down and removes the cluster on exit.
- [Security and coverage](.github/workflows/security.yml) runs on pushes, pull requests and merge groups. It fails on missing API source files, less than 90% API line coverage, less than 95% API branch coverage or less than 95% combined branch coverage across authentication, HTTP, limits, GraphQL, resolvers, storage, coach, city and practice code. It also checks high and critical dependency advisories, builds both apps and runs desktop and mobile landing tests. Browser checks are separate from API coverage.
- `pnpm test:e2e` runs Playwright with a running server. See [test setup and live voice opt-in](tests/e2e/README.md). Live checks create real test accounts and consume API quota.
- Deploy from the repository root using Vercel Services. [vercel.json](vercel.json) sends /graphql to the coach service and pages to the web service. Set the four required environment variables and optional browser map key on Vercel, allow the deployed origin in Supabase Auth, and deploy with `vercel deploy --prod`.

## Boundaries and trade-offs

The app stores completed transcripts and reports, with no raw audio saved by SayBack. OpenAI processes voice and text. Use fictional details. Leaving before review discards the session. Speech recognition can mishear words, so the feedback focuses on the transcript and does not score pronunciation.

Voice starts, text replies, hints and reviews currently have no daily cap. This can increase provider costs. When the product is ready, restore the commented quota wiring in `apps/api/src/schema.ts` and update the uncapped practice test. The preserved policy allows five voice starts and 60 text, hint or review requests per account per UTC day, with shared limits of 35 and 500. The five-minute voice timer is enforced in the browser. These are usage controls, not a billing guarantee. Before broader release, I would enforce call duration server-side, and verify emails. The API must remain the trusted source of the learner identity. The database policies defend against a missing application predicate, but an attacker with direct database credentials could set a different transaction identity.

Built from scratch for the Casper Studios assessment with Codex assistance on implementation, testing and deployment. My existing projects informed the architecture.
