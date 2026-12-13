# Content review: what Ratul needs to approve or supply

Everything public was drafted from public GitHub repositories only. Nothing has been approved. Until an item
is approved, treat the site as a preview. Mark a file approved by setting `"review": {"status": "approved"}`.

## Decisions the plan reserves for the owner (§17)

These were not decided; the build uses placeholders that are easy to change.

- [ ] **Site name / domain.** The header uses `profile.name`; NEXUS names only the companion for now.
- [ ] **Typography and palette.** Newsreader / Hanken Grotesk / IBM Plex Mono on warm paper with rust and
      blue-grey accents. Tokens are in `apps/web/app/globals.css`; contrast was checked (text colours ≥ 4.5:1).
- [ ] **Robot artwork.** An original 2D SVG face (`apps/web/components/nexus/RobotFace.tsx`) with eight states.
      2D vs 3D is still open.
- [ ] **Featured projects and order.** Currently 1. Stochastic Inference Engine, 2. Nautilus, 3. Pact
      (`featured` / `order` in each `content/projects/*.json`).
- [ ] **Voice provider, personality, budget.** Uses the browser's built-in speech (free, no account). A hosted
      realtime voice would need a provider choice, a key and a budget.
- [ ] **Which demo is live.** Only the Stochastic Inference Engine simulation (real library, real compute).
- [ ] **Hosting and compute budget.** See `docs/DEPLOYMENT.md`.

## Profile and background (`content/profile.json`, `content/experience/experience.json`)

- [ ] Role line ("Engineer and researcher") and summary (written in first person, from the repos)
- [ ] Interests list
- [ ] Pronouns: not set. The assistant refers to Ratul by name only until this is filled in.
- [ ] Location: not set
- [ ] Education: **empty**. Nothing published until supplied.
- [ ] Work experience: **empty**
- [ ] Events: Atlassian Codegeist 2026 (Intent) and Meta Global AI Developer Hackathon 2026 (Nautilus).
      Confirm names, dates and that no placings/awards should be mentioned.
- [ ] Skills groups (inferred from code)

## Contact and résumé

- [ ] Public email (none published; the site never shows an address it wasn't given)
- [ ] LinkedIn URL
- [ ] Résumé PDF → put it in `apps/web/public/` and set `profile.resumePdf`. The /resume page currently says
      the PDF isn't published yet.

## Projects (`content/projects/*.json`)

For each: summary, problem, approach, decisions, results, limitations, status, links.

- [ ] **Stochastic Inference Engine**: "146 tests passing" was measured by running the repo's suite at commit
      `136977f` (Python 3.13, ~140 s). Confirm framing.
- [ ] **Nautilus**: personal contribution and teammates aren't stated in the repo.
- [ ] **Pact**: context (hackathon/course/personal?) and contribution.
- [ ] **MarketBugs**: **hidden** (`needs-owner`). The repository belongs to collaborator Raunak Mondal.
      Confirm Ratul's role and that featuring it is OK, then set status to `draft`/`approved`.
- [ ] **FrontEndSLM**: is this the "multi-agent SLM system" mentioned in the plan? Its results (e.g. build
      success 7/20 → 20/20) are quoted from the repo's own reports.
- [ ] **Intent**: status will change after Codegeist judging.
- [ ] **Assembly Snake**: feature or keep in the archive?
- [ ] **NEXUS** (this site): update after launch.
- [ ] Not found publicly, so not included: Dialectic-SLM, Exodus, a tokenization project. Supply repos or
      write-ups if they should appear.

## Radio (`content/radio/collection.json`)

- [ ] Spotify album / playlist / track URLs (open.spotify.com links), each with a frequency label and a
      one-line note. Empty until supplied; nothing autoplays.
- [ ] Spotify profile URL (optional)

## Screening Room (`content/films/collection.json`)

- [ ] Letterboxd username (set `LETTERBOXD_USERNAME` too, to enable the live diary)
- [ ] Favourite films, "now screening", ratings and notes
- [ ] Poster use: currently text-only "poster" cards; no studio artwork is used.

## Preview fixtures

`content/radio/example.json` and `content/films/example.json` are clearly fake examples, shown only with
`NEXUS_PREVIEW_FIXTURES=1` and always under an "example data" banner. Never enable this in production.
