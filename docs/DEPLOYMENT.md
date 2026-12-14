# Deployment runbook (Vercel Hobby)

Nothing has been deployed yet. This is the plan the code is prepared for; it has been verified locally with
`next build && next start` and the simulation service under uvicorn, not on Vercel.

## Projects

Create two Vercel projects from this repository.

### 1. `nexus-web` (the site)

| Setting | Value |
|---|---|
| Framework | Next.js (auto-detected) |
| Root Directory | `apps/web` |
| Include files outside the root directory | **On** (the build reads `../../content`) |
| Node.js | 22.x |
| Build / install commands | defaults (`npm install`, `next build`) |

Environment variables (Production and Preview). All are optional; see `apps/web/.env.example`.

| Name | Purpose | Secret |
|---|---|---|
| `ANTHROPIC_API_KEY` | Enables the model-backed assistant | yes |
| `NEXUS_MODEL` | Model id, default `claude-opus-5-5` | no |
| `ASSISTANT_RATE_PER_MINUTE` / `ASSISTANT_RATE_PER_HOUR` | Per-IP limits (defaults 8 / 60) | no |
| `ASSISTANT_DAILY_MODEL_CAP` | Model calls per instance per day before falling back to the local responder (default 400) | no |
| `ASSISTANT_DISABLE_MODEL` | `1` = kill switch, local responder only | no |
| `SIMULATION_API_URL` | Base URL of `nexus-sim`, no trailing slash | no |
| `SIMULATION_SHARED_SECRET` | Must equal the value on `nexus-sim` | yes |
| `DEMO_RATE_PER_MINUTE` | Per-IP demo runs (default 10) | no |
| `LETTERBOXD_USERNAME` | Overrides the Letterboxd username in content (the diary is on by default) | no |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL once a domain is chosen | no |

### 2. `nexus-sim` (the live demo backend)

| Setting | Value |
|---|---|
| Framework | Other |
| Root Directory | `services/simulation-api` |
| Python | 3.12 (the library needs ≥ 3.10) |

`vercel.json` rewrites every path to the FastAPI app in `api/index.py`, with a 15 s function limit. Set
`SIMULATION_SHARED_SECRET` (generate one with `openssl rand -hex 32`) and leave `SIMULATION_ALLOWED_ORIGINS`
empty: the site calls it server-to-server.

Risks to check on the first deploy:

- Bundle size: numpy + scipy + the library is roughly 150–200 MB installed. That's under Vercel's Python
  function limit at the time of writing, but confirm in the build log.
- The library is installed from a pinned Git commit; the build image needs network access to GitHub.
- Cold starts import numpy/scipy (a few seconds). The site's proxy allows 15 s, and the demo UI says when it
  times out rather than showing anything fabricated.
- If Vercel Python doesn't work out, the same service runs anywhere that runs `uvicorn app.main:app`
  (Fly.io, Render, Railway); only `SIMULATION_API_URL` changes.

## Order of operations

1. Deploy `nexus-sim`, then open `https://<sim>/health`, which should report `{"ok": true, "version": ...}`.
2. Set `SIMULATION_API_URL` and the shared secret on `nexus-web`, then deploy.
3. Open `https://<web>/api/health`. It reports which optional features are on, e.g.
   `{"assistant":"local","simulation":true,"letterboxd":true}`.
4. Smoke test on the production URL:
   - the 30-second recruiter path: home → featured project → résumé → contact
   - ask NEXUS "show me the simulation demo", press Run, and confirm live results with a provenance line
   - unset `SIMULATION_API_URL` on a preview and confirm the demo says it isn't connected
   - try voice in Chrome desktop and mobile Safari (permission prompt, interruption, End session)

## Cost controls

- Assistant: per-IP minute/hour limits, a per-instance daily model cap, a 600-character input limit, at most
  16 turns of history, low effort, and a cached system prompt. `ASSISTANT_DISABLE_MODEL=1` turns the model off
  without a redeploy of code (redeploy to apply env changes).
- Also set a monthly spend limit on the Anthropic Console workspace that owns the key. The in-app limits are
  in-memory per serverless instance, so they're a brake, not a hard budget.
- Demo: per-IP limit, a 100,000-cell budget per run (paths × steps), 2 concurrent runs per instance, 8 s timeout.

## Rollback

Vercel → project → Deployments → pick the last good deployment → **Promote to Production**. Environment
variable changes need a redeploy to take effect. To shed load fast: set `ASSISTANT_DISABLE_MODEL=1` and/or
remove `SIMULATION_API_URL`, then redeploy. The static site, résumé and contact keep working either way.

## Health checks

| URL | Expect |
|---|---|
| `/api/health` (web) | 200 with feature flags |
| `/health` (sim) | 200 `{"ok": true}` with the library version and limits |
