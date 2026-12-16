# Redesign, Phase 1: audit and concepts

Status: Concept D approved with changes (see decision 013); home and Work pages built.

## Source of truth

- All facts come from `content/` (Zod-validated JSON): `profile.json`, `projects/*.json` (15 projects), `experience/`, `resumes.json`, `perimeter/`, `radio/`, `films/`, `drafts/`.
- The redesign changes presentation only. No schema changes, no route changes, no new claims.

## Feature inventory (all must survive)

| Area | What exists | Where |
| --- | --- | --- |
| Routes | `/`, `/work`, `/work/[slug]`, `/nexus`, `/perimeter`, `/about`, `/resume`, `/resume/[track]`, `/radio`, `/screening-room`, `/contact`, `/privacy` | `apps/web/app` |
| APIs | `assistant/chat`, `demo/simulate`, `films/activity`, `health` | `apps/web/app/api` |
| NEXUS | Robot companion (hero and docked states), conversation panel, typed navigation actions, keyword responder, opt-in on-device model (238 MB), opt-in natural voice (Kokoro on WebGPU, Piper otherwise), speech input, talk button | `components/nexus`, `lib/assistant`, `lib/voice` |
| Work | Project entries, case-study view, flow diagrams, section highlighter, project metadata | `components/work` |
| Demos | Stochastic Inference Engine live demo and charts | `components/demos` |
| Perimeter | Page, demo, logo, deck PDF | `components/perimeter` |
| Résumé | Track-specific résumés | `components/resume` |
| Radio | Tuner with Spotify embeds | `components/radio` |
| Screening Room | Posters, Letterboxd activity | `components/screening` |
| Layout | Header, footer | `components/layout` |
| Privacy and security | COOP same-origin, COEP off (keeps Spotify and Letterboxd working), privacy page describing every download | `next.config.ts`, `app/privacy` |

## Baseline

- Unit tests: 123 passing. End-to-end: 54 passing, 2 skipped. Typecheck, lint and build clean (branch commit 6a636fb).
- "Before" screenshots of the production site (desktop 1440×900 and iPhone 13) for home, work, about, nexus, radio, screening room, perimeter and one case study were captured for the Phase 6 comparison. They are working files, not committed.

## Problems with the current design, measured against the brief

- Oversized display headings, red index numbers and uppercase labels: all on the brief's avoid list.
- The home page shows three projects; the brief asks for four to six with real visuals.
- Radio and Screening Room live only in the top nav; the brief moves them under "More" with quiet entry points on the home page.
- No project images in the repo besides the Perimeter deck.
- Production bug: on the home page the hero robot covers the open chat panel. Fixed on the branch (6a636fb), not yet in production.

## Visual assets

Real visuals exist for Stochastic (live demo output), Nautilus and Pact (from their public repos), NEXUS (site screenshot) and Perimeter (deck). Needed from Ratul: Minerva, MarketBugs and the archive projects (architecture diagram, app screenshot or a results figure), and a real photo for About. Until then those tiles show a plain neutral block, never a generated image.

## Three concepts (home and Work page, real content)

All three use white and #F5F5F3, #171717 and #666666 text, #E5E5E5 borders, Inter, a single muted accent, the brief's first-person intro, and the nav Work / About / Résumé / NEXUS / More.

- **A · Index.** Large intro beside a small robot; selected work as alternating image and text rows; archive as a filtered list. Forest accent. Calm and editorial, but long: six projects take about six screens.
- **B · Notebook.** Academic layout with a sticky left sidebar (full nav, NEXUS card); projects as rows with a thumbnail; archive grouped by Research, AI/ML and Software. Navy accent. Very scannable, but the sidebar feels like a document rather than a portfolio, and it is the hardest to make work on mobile.
- **C · Gallery.** Top nav, intro with the robot in a quiet card, then a two-column grid of six selected projects (visual, name, one line, case study and demo links); a Now / Research / Off-the-clock strip; the Work page repeats the grid, then an All / Research / AI-ML / Software filter and a compact archive table. Navy accent.

**Recommendation: C.** Work starts within the first screen, six projects fit in three rows, it collapses to one column on mobile without a separate design, and the robot sits beside the intro without competing with it. To take from A: its lighter text-link buttons in the intro.

## Round two: Concept D

Ratul found A to C too plain and asked to keep the earlier site's typography and identity with C's structure,
and to make NEXUS the centrepiece. Concept D did that: the first design's warm palette and expressive headings,
a large robot beside the intro with text and voice input, the six-project gallery, Perimeter as its own band,
Research and Engineering side by side, Experience, and Radio and Screening Room as distinct rooms. Approved with
two changes: Supria Sans Medium as the typeface, and the short bio (with Perimeter) as the large opening text.
