# NEXUS

Ratul Chakraborty's portfolio: a work-first editorial site with a persistent robot companion, NEXUS, that can
answer questions about the work from approved content, navigate the site on the visitor's behalf, and open a
live project demo.

> **Status: draft for owner review.** Every public claim on the site was drafted from public repositories and
> still needs Ratul's approval. See [docs/CONTENT_REVIEW.md](docs/CONTENT_REVIEW.md).

## What's here

| Path | What it is |
|---|---|
| `apps/web` | Next.js (App Router, TypeScript) site, the NEXUS companion, assistant API routes, demo proxy |
| `services/simulation-api` | Small FastAPI service that runs the real `stochastic-inference-engine` library for the live demo |
| `content` | The canonical public content registry (JSON, validated with Zod at build time) |
| `docs` | Deployment runbook, content review checklist, decision log, known limitations |

Routes: `/`, `/work`, `/work/[slug]`, `/about`, `/resume`, `/radio`, `/screening-room`, `/contact`, `/privacy`.

## How it fits together

```
browser ──► Next.js pages (static) ──► content/*.json (validated registry)
   │
   ├─► /api/assistant/chat ──► local grounded responder ──► reply + sources + typed actions
   │        (optional: a small model in the visitor's browser rewords that reply; no hosted model API)
   │        actions are Zod-validated on the server AND again in the browser before dispatch
   │
   ├─► /api/demo/simulate ──► services/simulation-api ──► stochastic-inference-engine (pinned commit)
   └─► /api/films/activity ─► Letterboxd RSS (only if LETTERBOXD_USERNAME is set)
```

- **The site works with no keys at all.** The assistant uses a deterministic local responder over the same
  registry, and never calls a hosted model API. Without `SIMULATION_API_URL` the demo says it isn't connected and
  computes nothing. Radio and Screening Room show honest empty states until the owner adds content.
- **The assistant never acts outside its contract.** Replies are mapped onto nine typed actions
  (`navigate`, `open_project`, `highlight_section`, `open_resume`, `open_radio`, `open_screening_room`,
  `show_contact`, `configure_demo`, `run_demo`). Unknown slugs, routes or out-of-range parameters are dropped.
  `run_demo` only offers a button; the visitor presses it.
- **Voice** uses the browser's own speech recognition and synthesis (no provider account, no audio leaves the
  browser except through the browser vendor's recogniser). The microphone opens only after a click and closes on
  End session, Esc or navigation away. This is a provisional choice; see the decision log.

## Local development

Requirements: Node 22+, Python 3.10+.

```bash
cd apps/web && npm install && npm run dev
```

Optional live demo, in a second terminal:

```bash
cd services/simulation-api && python -m venv .venv && .venv/bin/pip install -r requirements-dev.txt && .venv/bin/uvicorn app.main:app --port 8000
```

Then start the web app with `SIMULATION_API_URL=http://127.0.0.1:8000`. Copy `apps/web/.env.example` to
`apps/web/.env.local` for the other options.

## Checks

```bash
cd apps/web && npm run lint && npm run typecheck && npm test
```

```bash
cd apps/web && npm run build && npm run test:e2e
```

```bash
cd services/simulation-api && .venv/bin/pytest -q
```

`npm test` includes the 33-case assistant evaluation set (`apps/web/tests/eval/assistant-eval.json`) run
against the local responder. CI (`.github/workflows/ci.yml`) runs all of the above.

## Editing content

All public facts live in `content/`. The build fails if a file doesn't match its schema (for example a result
without measurement context, a non-HTTPS link, or a Spotify URL that isn't on `open.spotify.com`). Each file has
a `review.status` of `draft`, `needs-owner` or `approved`; projects marked `needs-owner` are kept off the public
site and out of the assistant until approved.

## Deployment

Two Vercel projects from this one repository. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
