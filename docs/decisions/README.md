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

## 003: Assistant = structured output + typed actions, non-streaming (Superseded, Dec 2026)

Superseded: the hosted-model path was removed in December 2026 because its use was never approved. The
assistant now answers only through the local responder (004), optionally reworded on-device (010). The typed
action contract and double validation below still apply.

The model returns `{reply, sources, actions}` through structured outputs (Zod schema), then every action is
re-validated server-side and again in the browser before dispatch. Non-streaming keeps validation simple; replies
are short (low effort, 600-character questions). Stale actions are cancelled if the visitor navigated after
asking; duplicate action ids are ignored; `run_demo` only offers a button. Refusals and API errors fall back to the
local responder.

## 004: A deterministic local responder

`lib/assistant/local.ts` answers from the registry with
keyword routing. It says "I don't have that" rather than guessing. It also backs the 33-case evaluation set in CI.

## 005: Browser speech for voice (Provisional)

Voice uses Web Speech (SpeechRecognition + speechSynthesis): no provider account, no cost, nothing to leak. Trade-offs:
recognition isn't available in Firefox (the text composer always works), quality varies by browser, and Chrome's
recogniser sends audio to the browser vendor. Interruption: pressing the mic, sending a new message, Esc or Stop cancels
speech and any in-flight request. Swapping to a hosted realtime voice later means replacing `lib/voice/speech.ts`.

## 006: In-memory rate limits

Fixed-window counters per serverless instance. Good enough as a brake on Hobby; not a global budget. No paid model API is called, so there is
no model spend to cap. If abuse appears, move counters to a KV store.

## 007: Original 2D SVG robot (Provisional)

An original SVG face with eight states (dormant, idle, listening, thinking, speaking, happy, curious, error), driven
by a small store. Mouth and listening ring follow audio level. 2D keeps it light, accessible and reduced-motion
friendly; 3D remains an option after review.

## 008: Fonts and palette (superseded by 011)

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

## 011: Swiss editorial design (replaced by 013)

Ratul asked for a Swiss editorial look, designed so recruiters remember the work. One grotesque family (Inter
Tight for display, Inter for text), black and near-white with one red (`#e30613` for large numerals and rules,
`#c1000f` for red text; both pass WCAG AA at their sizes), a 12-column grid, flush-left type and heavy black
rules. Every project uses one format: a large red index, the title, a one-line `hook` from the content file,
and its key results in their own column. The home page opens with "three things to remember", the selected
projects (NEXUS among them), and a link to the full archive. Radio and Screening Room are reached from the top
navigation only. The robot keeps its own palette.

## 012: Opt-in natural voice (Kokoro-82M on WebGPU, Piper on CPU)

The browser's speech synthesis stays the default. Visitors can turn on Kokoro-82M (Apache-2.0) through
kokoro-js: the full-precision build on WebGPU, the 8-bit build on the CPU otherwise. Measured in headless
Chromium on this project's 4-core container (single-threaded WebAssembly, since the site isn't cross-origin
isolated), the CPU build loaded in about 12 s and generated speech about 2.4× slower than real time, so there are
pauses between sentences. The WebGPU path is untested on real hardware.

Update: Ratul found the voice too robotic. On devices without WebGPU the natural voice is now Piper (MIT, via
`@mintplex-labs/piper-tts-web`) with the LibriTTS-R medium voice (CC BY 4.0; `hfc_female` was rejected because
its data is CC BY-NC-SA, and the "high" Piper voices were 2× slower than real time). Measured on the same
container: first audio 0.9 s after the question, with each sentence ready before the previous one ends. Kokoro
stays the WebGPU voice. The default browser voice now prefers neural voices at neutral pitch.

## 013: Warm editorial design with NEXUS at the centre (replaces 011)

Ratul found the Swiss design and the plainer concepts that followed it too generic, and asked to combine the
earlier site's look with the clearer structure. Concept D (docs/redesign/PHASE1.md) was approved with two
changes: the type is Supria Sans Medium, and the home page opens with Ratul's short bio, with Perimeter in it,
in place of the headline. Colours come back from the first direction: warm paper, ink, rust for accents and
italic emphasis in headings, robot blue for NEXUS. The home page puts the large robot beside the bio, with its
greeting, a text box, a microphone button and suggested questions; nothing listens or speaks until the visitor
acts. Six projects lead a gallery with real images on coloured mats, then Perimeter, Research, Engineering,
Experience, and Radio and Screening Room as their own small rooms. The header shows Work, About, Résumé and
NEXUS, with Perimeter, Radio, Screening Room and Contact under More. The Work page repeats the gallery with
one filter and lists everything else in an archive. Large index numbers, status badges and uppercase labels
are gone.

Supria Sans is a commercial typeface. It loads from Ratul's Adobe Fonts web project when
`NEXT_PUBLIC_ADOBE_FONTS_KIT` is set (the CSP allows use.typekit.net and p.typekit.net, and the privacy page
then names Adobe Fonts). Until then Hanken Grotesk stands in.

Update: each résumé version is downloadable from the top of the résumé page as a one-page PDF in the layout of
Ratul's own résumé (Garamond, ruled section headings, dates on the right), built from `content/resumes.json` by
`apps/web/scripts/resumes/build-pdfs.mjs`. The PDFs leave out email and phone, and the script refuses to write
them, until Ratul chooses to publish them. Perimeter moved back into the top navigation.
