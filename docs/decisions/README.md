# Decision log

Short architecture decision records. Status is **Accepted** unless noted; "Provisional" means the owner
should confirm (plan §17).

## 001: Monorepo with a Next.js site and a separate Python service

The site is TypeScript/Next.js (App Router) for static pages, route handlers and Vercel support. The demo needs
the real Python library, so it runs in `services/simulation-api` (FastAPI) behind a server-side proxy at
`/api/demo/simulate`. The browser never talks to the Python service directly, which keeps the shared secret,
rate limits and response validation on our side.

## 002: Content as validated JSON, not MDX or a CMS

Public facts live in `content/*.json` and are validated with Zod at build time. Results must carry
measurement context and a source; links must be HTTPS; Spotify links must be `open.spotify.com`. The site and
the assistant read the same registry, so the assistant can't cite anything the site doesn't show. JSON over MDX
because case-study sections are structured (the assistant highlights sections by name) and a CMS adds an
account and a failure mode for a one-person site.

## 003: Assistant = structured output + typed actions, non-streaming

The model returns `{reply, sources, actions}` through structured outputs (Zod schema), then every action is
re-validated server-side and again in the browser before dispatch. Non-streaming keeps validation simple; replies
are short (low effort, 600-character questions). Stale actions are cancelled if the visitor navigated after
asking; duplicate action ids are ignored; `run_demo` only offers a button. Refusals and API errors fall back to the
local responder.

## 004: A deterministic local responder as the fallback

Without a key, over the daily cap, or on a model error, `lib/assistant/local.ts` answers from the registry with
keyword routing. It says "I don't have that" rather than guessing. It also backs the 33-case evaluation set in CI.

## 005: Browser speech for voice (Provisional)

Voice uses Web Speech (SpeechRecognition + speechSynthesis): no provider account, no cost, nothing to leak. Trade-offs:
recognition isn't available in Firefox (the text composer always works), quality varies by browser, and Chrome's
recogniser sends audio to the browser vendor. Interruption: pressing the mic, sending a new message, Esc or Stop cancels
speech and any in-flight request. Swapping to a hosted realtime voice later means replacing `lib/voice/speech.ts`.

## 006: In-memory rate limits

Fixed-window counters per serverless instance. Good enough as a brake on Hobby; not a global budget. The real
spend ceiling is the Anthropic Console workspace limit. If abuse appears, move counters to a KV store.

## 007: Original 2D SVG robot (Provisional)

An original SVG face with eight states (dormant, idle, listening, thinking, speaking, happy, curious, error), driven
by a small store. Mouth and listening ring follow audio level. 2D keeps it light, accessible and reduced-motion
friendly; 3D remains an option after review.

## 008: Fonts and palette (Provisional)

Newsreader (display), Hanken Grotesk (body) and IBM Plex Mono via `next/font` (self-hosted at build, no runtime
Google requests). Warm paper background with ink, rust and blue-grey accents; text colours meet WCAG AA.

## 009: Hide `needs-owner` content

Content that needs permission (e.g. a collaborator's repository) is excluded from pages, the sitemap and the
assistant until approved. `NEXUS_SHOW_UNREVIEWED=1` shows it for local review.

## 010: Opt-in on-device model (transformers.js)

Visitors can turn on a fine-tuned Qwen2.5-0.5B-Instruct (4-bit ONNX, published as
`LutarianBlackBeard/nexus-qwen2.5-0.5b-instruct-onnx`), run in a Web Worker by transformers.js on WebGPU or
WebAssembly.
Hosting costs nothing: Hugging Face serves the weights, and the ONNX Runtime files are copied into `public/ort` at
build time (`scripts/copy-ort.mjs`) instead of loading from a CDN.

The model never chooses actions. The keyword responder still picks sources and site actions in the browser, and
the model only rewrites explanatory answers from those sources. A reply is rejected, and the keyword answer is
used instead, if it is empty, contains a link, or contains a number that isn't in the source text. Navigation,
contact, résumé, refusals and fallbacks always use the fixed answers. The stock model invented facts
and slipped into first person, so it was LoRA fine-tuned on 148 rewordings generated from the site's content
(`scripts/finetune`). On 98 test questions the 4-bit export passes the checks 96% of the time (100% on three
projects held out of training), against 13% for the stock model. Asymmetric 4-bit quantization was chosen over
symmetric (87%). Every reply is still checked, since the model can drop details or word them tersely.
