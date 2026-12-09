# ClipMaster AI — Architecture (Phases 1–10)

## Principles

- **Zero budget first:** browser-side processing by default; server only for tiny metadata APIs.
- **Pluggable AI:** the clipping engine is an interface; rule-based heuristics ship now,
  Whisper-style transcription and hosted LLMs plug in later without rewriting the UI.
- **Enterprise-ready shape, free-tier reality:** multi-tenant tables + RLS from day one,
  billing/credits modelled as data, never activated.

## System overview

```
Browser (Next.js, Tailwind)
  ├─ Upload (multi-file queue, validation, metadata probe, chunked local read, cancel)
  ├─ FFmpeg.wasm (Phases 7–9) — lazy-loaded on click, 9:16 render, SRT+EDL fallback
  ├─ Transcription (Phase 5) — import (working) / Web Speech mic (experimental) / Whisper stub
  ├─ Clipping engine (src/lib/clipping-engine.ts) — rule-based, transparent scores
  ├─ Caption engine (src/lib/captions.ts) — SRT/VTT, editable, styled
  ├─ Publishing prep (src/lib/publish.ts) — per-platform metadata, manual checklists
  └─ Auth (src/lib/auth.ts + supabase.ts) — Supabase Auth when configured, labelled demo session otherwise
Cloudflare Pages  → static frontend (free subdomain)
Cloudflare Workers → /api/health, /api/jobs (lightweight, free tier)
Supabase (free)   → Postgres + Auth + Storage (Phase 3 wired; schema + RLS in place)
```

## Data flow (clip pipeline)

1. **Read metadata** — `<video>` element / ffprobe-style probe (browser).
2. **Extract audio** — FFmpeg.wasm (Phase 7); sample transcript used until then.
3. **Transcribe** — segments `{start, end, text}`.
4. **Sentence boundaries** — punctuation-aware splitter (`splitIntoSentences`).
5. **Context analysis + scoring** — transparent heuristic (see below).
6. **Candidates** — consecutive-sentence windows 15–60 s, scored, deduped.
7. **Titles** — derived from the strongest sentence, never invented claims.
8. **Edit → validate → export** — 9:16, duration, audio, subtitle sync, integrity.

## Scoring (transparent heuristic — NOT a virality prediction)

`score = base 40 + length fit (0–15) + keyword hits (≤18) + question (+10) +
exclamation (+8) + numbers (+6) + emotion words (≤10)`, clamped 0–100.
Every candidate stores its full breakdown and a human-readable explanation.
Keywords are generic engagement signals ("how to", "secret", "mistake", "free",
"never", "best"); they measure *textual salience*, nothing more.

## Auth + database (Phase 3, wired)

- `src/lib/supabase.ts` — env-based client (`NEXT_PUBLIC_SUPABASE_URL` /
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`); returns `null` in demo mode, never crashes.
  No keys hardcoded.
- `src/lib/auth.ts` — `signInWithEmail` / `signUpWithEmail` / `signOut` /
  `getCurrentUser` / `requireAuth` guard helper. Supabase Auth when configured,
  labelled local demo session otherwise. The UI always shows which mode is active.
- `src/middleware.ts` — pass-through by design in this phase (demo mode has no
  server session to check). Documented follow-up: cookie-based guard via
  `@supabase/ssr` once a real project is connected.
- RLS (supabase/schema.sql) is the enforcement layer, not the middleware:
  every tenant table enforces `owner_id = auth.uid()`.

## Transcription (Phase 5)

Pluggable `TranscriptionProvider` interface (`transcribe(source)`):
`importProvider` (SRT/VTT/plain/JSON — working), `WebSpeechProvider`
(live mic dictation, Chrome/Edge, experimental, cannot process files),
`OpenSourceModelProvider` (Whisper via Transformers.js — lazy stub, not
installed, fails gracefully with instructions). No paid APIs, no uploads.

## Export (Phases 7–9)

`src/lib/export.ts` — `renderClipMp4()` dynamically imports `@ffmpeg/ffmpeg`
only on user click; loads the core (v0.12.6) from jsDelivr at render time;
9:16 crop/scale + volume + burned-in SRT; progress + `AbortSignal` cancel;
500 MB browser-memory limit. Any failure returns the SRT + EDL fallback
with a clear reason instead of throwing. `checkMp4Renderable`,
`buildFfmpegArgs`, `buildCropFilter`, `buildEDL` are pure and unit-tested.

## Publishing prep (Phase 10)

`src/lib/publish.ts` — per-platform rules (YouTube title ≤100, TikTok ≤150,
Instagram ≤150; durations 60/180/90 s), `generateMetadata()` with truncation
+ warnings, hashtag caps, best-practice notes, manual checklists. No API
calls, no unauthorised download code.

## Database (supabase/schema.sql)

`users` (via Supabase Auth) · `organizations` · `organization_members` ·
`projects` · `source_videos` · `processing_jobs` · `transcripts` ·
`candidate_clips` · `final_clips` · `templates` · `export_history` ·
`connected_accounts` · `publishing_jobs` · `analytics_events` · `usage_credits` (future billing, inert).

**Row Level Security:** every tenant table has `owner_id = auth.uid()` (or org
membership) policies for SELECT/INSERT/UPDATE/DELETE. No user can read another
user's rows; the API never trusts a client-supplied user id.

## Security

- Secrets only in server env vars; `NEXT_PUBLIC_*` only for the public anon key.
- File validation before any processing (type, extension, size, duration cap).
- No large files through serverless request bodies — direct-to-storage uploads only.
- Error logging is local/console in Phase 1; no PII leaves the browser.

## AI provider abstraction (current)

```ts
interface TranscriptionProvider {
  id: string; name: string; description: string;
  supports: ("file" | "mic" | "text")[];
  transcribe(source: TranscriptionSource): Promise<TranscriptSegment[]>;
  cancel?(): void;
}
interface HighlightProvider { score(sentences: Sentence[]): Promise<ScoredSentence[]> }
```

`RuleBasedProvider` implements highlighting today; `importProvider` implements
transcription today. A Whisper provider (browser/local) or a hosted provider can
replace either behind the same interface; hosted providers require an explicit
user opt-in + cost warning (rule 8).

## Deployment

- **Phases 1–10:** `npm run dev` / `npm run build` locally; `npm test` (72 checks).
- **Phase 12:** GitHub → Cloudflare Pages (free). Next.js on Pages needs the
  `@cloudflare/next-on-pages` adapter for SSR/API routes; **pinned to 1.13.16**
  (1.12.0 fails on this repo with an `async_hooks` bundling error; 1.13.16
  builds and serves it, verified locally — despite its Next >= 14.3 peer
  range, it works with this repo's Next 14.2.35). API routes export
  `runtime = "edge"`; the pass-through `src/middleware.ts` was removed in
  Phase 11 because the adapter could not bundle it and it made no auth
  decision (client guard in `src/lib/auth.ts` + RLS remain). Build command
  `npx -y @cloudflare/next-on-pages@1.13.16` (or `npm run build:pages`),
  output `.vercel/output/static`. Full steps in `DEPLOY.md`. Verify before
  claiming a live URL.
