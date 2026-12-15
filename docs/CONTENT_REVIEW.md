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

## Updated from the résumé (Dec 2026)

Ratul supplied the résumé and confirmed that the projects were their own idea and implementation; several
were team projects. Applied:

- Education (CMU, expected May 2029, coursework, AIME), research position (convex geometry & ML), skills.
- LinkedIn added. **Email and phone are not published**: say which, if any, should appear on Contact.
- New projects: Minerva, I.N.S.I.G.H.T., ASL translation benchmark, molecular embeddings paper, Greek
  linguistic evolution. Private projects say so on the page, and their figures are marked as owner-reported.
- MarketBugs is now public, credited as a team project whose idea and implementation were Ratul's.
- Résumé figures added to Nautilus (−59%, Muse 7/9 vs baseline), FrontEndSLM (critique 0/11 → 20/20).

## Still open

- [x] Résumé: no download, by choice. /resume has a version per role (software engineering, ML, research,
      general) using the bullets from the project bank. Mapping is a guess: research = page 5, ML = page 6,
      SWE = page 7, general = page 8. Confirm or relabel.
- [x] Perimeter has its own page at /perimeter, with the deck's content rebuilt as native sections and an
      interactive allowed / blocked / learned walkthrough. Co-founded August 2026. /work/perimeter redirects.
- [x] Perimeter: market size ($13.5B by 2032) and the $500K raise are on the page (owner approved). It
      is not listed under Work or featured; it lives only at /perimeter and in the main navigation.
- [ ] Perimeter: the deck gives no source for $13.5B, and "Boot Camp" (what the raise scales) isn't
      explained. Add a source and a one-line definition?
- [x] EXODUS (15-112 term project) added at /work/exodus from the owner's write-up.
- [ ] EXODUS: semester (the date shown, Dec 2026, is when details were given), public repo or private,
      screenshots or a gameplay video. Any measured win rates against each opponent would make a good
      Results section.
- [ ] Email / phone on the Contact page (neither is shown today).
- [ ] Teammates to credit by name on team projects (currently only "team project" is said).
- [ ] Paper venue and link for the molecular embeddings paper.
- [ ] ASL benchmark: the accuracy figures, if they should be shown.
- [ ] Intent and NEXUS aren't on the résumé: keep them on the site?
- [ ] Featured projects and order (currently Stochastic Inference Engine, Nautilus, Pact).
- [ ] Pronouns (the assistant uses Ratul's name until set).

## Radio (`content/radio/collection.json`)

- [x] Three albums, in the owner's order: The New Abnormal (The Strokes), Academy Award Themes
      (London Philharmonic Orchestra), Starboy (The Weeknd). No notes, at the owner's request.
- [x] Spotify profile (Chakrate) linked.

## Screening Room (`content/films/collection.json`)

- [x] Letterboxd username: Ulratak. The live diary reads the public RSS feed (latest 50 entries,
      ratings, likes and rewatches only; review text is never read).
- [x] Four favourites, in order: Cinema Paradiso, Memories of Murder, Cloud Atlas, Minari
      (ratings are the owner's own on Letterboxd).
- [x] No reviews or notes: the owner rates, doesn't review.
- [ ] Intro line ("Ratul doesn't write reviews, just ratings…"): written from the owner's message; confirm wording.
- [ ] "Now screening" (optional).
- Posters are Letterboxd's own poster images, loaded from a.ltrbxd.com (already allowed by the CSP).

## Preview fixtures

`content/radio/example.json` and `content/films/example.json` are clearly fake examples, shown only with
`NEXUS_PREVIEW_FIXTURES=1` and always under an "example data" banner. Never enable this in production.
