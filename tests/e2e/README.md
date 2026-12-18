# Browser checks

Install dependencies from the repository root and download Playwright’s headless Chromium once.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install --only-shell chromium
pnpm test:e2e --list
```

Start the API on port 4000 and the web UI on port 3003 in separate terminals after configuring the app. Use the exact local URL in the web app's Supabase redirect allowlist.

```sh
pnpm --filter api dev
pnpm --filter web dev
```

The landing checks cover skipping to signup and correcting a warm-up mistake on desktop and a Pixel 5 viewport. They run without credentials or AI calls. The authentication test also checks that saved phrases survive a new session and lead into the matching practice situation.

```sh
pnpm test:e2e landing.spec.ts
SAYBACK_E2E_TARGET=production pnpm test:e2e landing.spec.ts
```

Run the full desktop suite and the mobile landing check with `pnpm test:e2e`. Authentication and conversation tests can create real disposable accounts and reviews, use AI quota, and incur API charges even on localhost if it uses hosted services. Prefer a dedicated test backend. No personal account or browser profile is needed.

The target defaults to http://localhost:3003. The only alternate target is https://sayback-ten.vercel.app via `SAYBACK_E2E_TARGET=production`. Tests run sequentially without retries. Screenshots, video and tracing are disabled to avoid retaining sign-in or conversation data.

Run `pnpm test:e2e voice-recovery.spec.ts` for simulated calls on desktop and mobile. These tests stub authentication, GraphQL and WebRTC. They cover short interruptions, automatic reconnection, the five-minute limit, lost transcriptions, switching modes and compact Spanish controls.

The microphone-denial test checks the text recovery path. For a real WebRTC handshake and first spoken response, run `SAYBACK_LIVE_VOICE=1 pnpm test:e2e voice.spec.ts`. The browser supplies a silent MediaStream so no personal microphone is accessed. The live call can incur provider charges.

## City visits

`pnpm test:e2e city.spec.ts` uses a disposable account and simulated browser locations. It checks denial, distance, precision, collection, persistence, reflection and removal without using a physical GPS. Set `SAYBACK_LIVE_MAP=1` locally to also require an interactive Google marker. Production checks require the live map. Opening the map can incur a Google Maps load.
