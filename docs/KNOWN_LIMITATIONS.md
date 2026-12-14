# Known limitations

Verified locally (not on Vercel): production build, all pages, the local assistant, action dispatch and the live
demo against the real library. Not verified: the Claude model path (no API key was available), voice in real
browsers with a real microphone, and any Vercel deployment.

- **Content**: facts now come from the owner's résumé; open items (PDF, email, teammate credits) are in `CONTENT_REVIEW.md`.
- **Radio is empty** until Spotify links are supplied. The Screening Room's recent diary depends on Letterboxd's public RSS feed; if it is down, the last good copy (per server instance) or a short notice is shown, and the favourites still render.
- **Model path untested end to end.** Unit tests cover the mapping from model output to validated actions; the
  request itself has only been exercised without a key.
- **Voice** depends on browser support (Chrome/Edge/Safari; not Firefox). Recognition accuracy and the synthetic
  voice are whatever the browser provides. Mobile Safari may stop recognition after silence; press the mic again.
- **On-device model**: a 0.5B model is slow on CPU (WebAssembly) and can still word things loosely; numbers
  and links are checked against the source text, other wording is not. Needs about 500 MB of download and
  several GB of free memory; it is not offered when the browser reports less than 4 GB. Tested in headless
  Chromium only (see the session notes), not on phones or Safari.
- **Rate limits are per instance**, so the effective limit scales with the number of warm instances.
- **Demo cold starts** on Vercel Python may take several seconds the first time.
- **Analytics**: none installed.
- **Performance targets** in the plan (LCP, INP, CLS) haven't been measured in the field.
