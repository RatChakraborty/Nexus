# Known limitations

Verified locally (not on Vercel): production build, all pages, the local assistant, action dispatch and the live
demo against the real library. Not verified: the Claude model path (no API key was available), voice in real
browsers with a real microphone, and any Vercel deployment.

- **Content**: facts now come from the owner's résumé; open items (PDF, email, teammate credits) are in `CONTENT_REVIEW.md`.
- **Radio and Screening Room are empty** until Spotify links and a Letterboxd username are supplied.
- **Model path untested end to end.** Unit tests cover the mapping from model output to validated actions; the
  request itself has only been exercised without a key.
- **Voice** depends on browser support (Chrome/Edge/Safari; not Firefox). Recognition accuracy and the synthetic
  voice are whatever the browser provides. Mobile Safari may stop recognition after silence; press the mic again.
- **Rate limits are per instance**, so the effective limit scales with the number of warm instances.
- **Demo cold starts** on Vercel Python may take several seconds the first time.
- **Analytics**: none installed.
- **Performance targets** in the plan (LCP, INP, CLS) haven't been measured in the field.
