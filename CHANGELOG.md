# Changelog

All notable changes to ClipMaster AI. Format: `## [version] — date — phase`.

## [0.3.1] — 2026-12-09 — Import page: YouTube links no longer silently "work"

### Fixed
- **YouTube links pretended to import (reported bug).** The old Import page accepted any https URL and showed "Import saved as a draft project" even for a YouTube watch link, although it never fetched a video byte. The user pasted `https://youtu.be/6XrikHXHchs` (MrBeast "Would You Get Buried Alive For $5,000,000?") and the app did nothing useful.
- New `src/lib/link-import.ts`: `classifyVideoLink()` detects YouTube (`youtube.com`, `youtu.be`, Shorts), TikTok and Instagram watch/share links and classifies them `platform-blocked`. The Import page now shows a clear red/amber message in plain language — the link cannot be clipped directly, ClipMaster never downloads videos from other platforms, YouTube blocks it, unauthorised downloads are not supported — plus the correct steps for the user's own video (YouTube Studio → Content → three dots → Download, then upload the file on the Upload page). Saving the link is now opt-in via "Save this link as a reference only" and the project is labelled "Reference only — no video attached".
- **Real direct-file import implemented.** A `.mp4` / `.mov` / `.webm` URL is now actually fetched in the browser with real progress and Cancel, its Content-Type checked (must be `video/*`), validated with the existing rules (500 MB warn / 2 GB refuse), registered with `registerSessionFile()`, saved as a project, and the user is taken to AI Clips with the file ready for Export. Fetch failures (CORS, 404, not a video) show the exact error with file upload as the fallback.
- No YouTube / TikTok / Instagram downloader, yt-dlp, or platform-bypass code was added — by design.

### Verification
- `npm test`: **87 passed, 0 failed** (was 74; +13 new link-import checks, including the exact reported youtu.be URL).
- `npx tsc --noEmit`: clean.
- `npm run build`: pass.

## [0.3.0] — 2026-12-09 — Phase 11 QA + Phase 12 deploy preparation

### QA results (all re-run this phase, exact)
- `npm test`: **74 passed, 0 failed** (was 72; +2 new job-kind checks).
- `npx tsc --noEmit`: clean, exit 0.
- `npm run build`: pass, 19/19 static pages (17/17 after middleware removal —
  the middleware route no longer generates a page entry).
- Smoke test (`next start`, fresh server): `/`, `/dashboard`, `/upload`,
  `/generate`, `/editor`, `/export`, `/publish`, `/login`, `/register`,
  `/api/health` all HTTP 200.
- Bundle: First Load JS 166–172 kB per route (largest `/export` + `/generate`
  at 172 kB; shared 87.4 kB). FFmpeg stays lazy: `@ffmpeg/ffmpeg` lives in a
  separate chunk (`877.*.js`) loaded only from the export page, not in First
  Load. No bundle optimisation was needed — sizes are already small.
- Secrets check: `grep -ri "api[_-]?key\s*="` returns only `.env.example`
  placeholders. No secrets in the repo.
- Viewport meta confirmed present in rendered HTML (Next.js default);
  responsive classes (`sm:`/`md:`/`lg:`) present in all pages + AppShell.
  No headless-browser screenshot check was possible from this environment —
  responsive QA is manual (see checklist).

### Bug found + fixed
- **POST /api/jobs accepted any `kind` string** (e.g. `"bogus"` → 201).
  The route only checked presence/type. Fixed: `JOB_KINDS` allowlist
  (`transcribe`, `clip`, `export`, `publish`, `render`) + `isValidJobKind()`
  in `src/lib/validation.ts`; route now returns 400 with the allowed list.
  Verified live: bogus → 400, missing kind → 400, `transcribe` → 201.
  (+2 tests; 72 → 74 checks.)

### Deploy preparation (Phase 12 — no live deploy yet)
- `DEPLOY.md` (exact free-tier steps: GitHub → Cloudflare Pages, build
  command, env vars, free-tier limits, pre-deploy checklist, what Syed
  must do), `wrangler.toml`, `.github/workflows/deploy.yml` (tests → build
  → deploy on push to main), `npm run build:pages` script.
- Adapter findings (verified, not assumed):
  - `@cloudflare/next-on-pages@1.12.0` **fails** on this repo:
    `Could not resolve "async_hooks"` during worker bundling (tested twice).
  - `@cloudflare/next-on-pages@1.13.16` **works** with Next 14.2.35 despite
    its Next >= 14.3 peer range. Pinned everywhere; do not downgrade.
  - Required changes: API routes export `runtime = "edge"`; pass-through
    `src/middleware.ts` removed (it made no auth decision; client guard +
    RLS remain; re-add with `@supabase/ssr` when Supabase is connected).
- Deploy-path smoke test: `npx @cloudflare/next-on-pages@1.13.16` builds
  (`.vercel/output`, 4.0 MB, `_worker.js` present) and `wrangler pages dev`
  serves it: `/` 200, `/generate` 200, `/api/health` 200 with correct JSON,
  bad-kind POST → 400.

### Known limitations / blocked
- **No GitHub remote, no Cloudflare account**: `git remote -v` empty,
  `gh auth status` not logged in, no `CLOUDFLARE_API_TOKEN` /
  `CLOUDFLARE_ACCOUNT_ID`, no `~/.wrangler`. Nothing was created or pushed.
  Blocked on Syed: create a free GitHub repo + free Cloudflare account
  (see DEPLOY.md "What still needs Syed"). No live URL is claimed.
- No real file transcription (Whisper not installed, deliberate) and MP4
  rendering needs the jsDelivr CDN on first render — unchanged from 0.2.0.
- Responsive layouts verified by code inspection + rendered HTML only, not
  by screenshot at 375/768/1280 px (no headless browser in this env).

## [0.2.0] — 2026-12-09 — Phases 3–10: Auth, upload, transcription, export, publishing

### Added
- **Phase 3 — Auth + DB wiring:** `src/lib/supabase.ts` (env-based client, `null`
  in demo mode, never crashes, no hardcoded keys), `src/lib/auth.ts` (Supabase
  Auth sign-in/sign-up/sign-out, current user, `requireAuth` guard helper),
  `src/middleware.ts` (pass-through + documented `@supabase/ssr` follow-up).
  `/login`, `/register` and `AppShell` show the active auth mode label
  ("Demo mode — local session only" vs "Supabase Auth"). RLS in
  `supabase/schema.sql` remains the enforcement layer (owner-only access).
  New deps: `@supabase/supabase-js` 2.120.0.
- **Phase 4 — Upload hardening:** `src/lib/upload.ts` (multi-file queue builder,
  cancellable HTMLVideoElement metadata probe, real chunked local-read progress
  via `AbortController`), `src/lib/session-files.ts` (in-memory File store so
  `/export` can render without re-upload). `Dropzone` accepts multiple files;
  `/upload` shows a per-file queue with validation warnings/errors, preview,
  cancel and remove. Files stay client-side; MP4/MOV/WebM, MIME + extension +
  size checks (500 MB warn, 2 GB refuse).
- **Phase 5 — Transcription:** `src/lib/transcription.ts` — pluggable
  `TranscriptionProvider` interface; working import provider (SRT/VTT/plain
  text/JSON parsers with auto-detect; plain-text timings are labelled estimates);
  Web Speech API mic-dictation provider (experimental, Chrome/Edge, mic-only —
  cannot transcribe files); open-source Whisper stub that lazy-loads only on
  user action and fails gracefully with enablement instructions (model not
  bundled, not installed). `/generate` wired to all three.
- **Phase 6 — Highlight detection:** score breakdown now visible in the UI
  (`ClipCard` expandable breakdown: base/length/keywords/question/exclamation/
  numbers/emotion); edge-case tests added (very short transcript, no questions,
  heavy overlap dedupe).
- **Phases 7–9 — Browser clipping / captions / export:** `src/lib/export.ts` —
  `renderClipMp4()` dynamically imports `@ffmpeg/ffmpeg` 0.12.15 only on user
  click (never in the main bundle), loads core 0.12.6 from jsDelivr at render
  time, renders 9:16 (1080×1920, or 16:9 long-form) with crop position, volume
  and burned-in SRT subtitles, progress + cancel. 500 MB browser-memory limit.
  Any failure returns the SRT + EDL fallback with a clear explanation.
  `/export` gained a Render MP4 section (source file from session or re-select,
  progress bar, cancel, fallback download); quality checklist still gates export.
  New deps: `@ffmpeg/ffmpeg` 0.12.15, `@ffmpeg/util` 0.12.2.
- **Phase 10 — Publishing prep:** `src/lib/publish.ts` — per-platform rules
  (YouTube title ≤100, TikTok/Instagram ≤150; durations 60/180/90 s),
  `generateMetadata()` with truncation + warnings, hashtag caps, best-practice
  notes, manual upload checklists. `/publish` uses it. No API calls, no
  unauthorised download code.
- **Tests:** `tests/run-tests.mjs` expanded from 14 to **72 checks** covering
  clipping edge cases, upload validation, caption formats, transcription
  parsers + provider fallback, export decisions + FFmpeg args, publish
  metadata limits, Supabase demo-mode fallback. **72 passed, 0 failed.**
  `npm run build` passes (14 routes + middleware).

### Known limitations (Phases 3–10)
- No live Supabase project connected yet — auth runs in labelled demo mode
  until env vars are set; no live deployment yet (Phase 12); no URL claimed.
- No real file transcription yet: Whisper model not installed (deliberate —
  hundreds of MB). Import + mic dictation work today.
- MP4 rendering needs network access to the jsDelivr CDN for the FFmpeg core
  on first render, and refuses files over 500 MB; fallback is SRT + EDL.
- Publishing is metadata + manual instructions only (no platform API calls).
- Server-side auth guard via `@supabase/ssr` is documented, not yet implemented.

### Next
- Phase 11: full test + optimize pass (incl. manual QA checklist).
- Phase 12: deploy to GitHub + Cloudflare Pages (free tier), verify live URL.

## [0.1.0] — 2026-12-09 — Phase 1: Architecture & repository scaffold

### Added
- Next.js 14 (App Router) + React 18 + TypeScript + Tailwind CSS repo; `npm run build` passes.
- All 14 routes as real working pages (dark premium SaaS theme, responsive):
  `/` `/login` `/register` `/dashboard` `/upload` `/import` `/generate` `/editor`
  `/history` `/export` `/publish` `/analytics` `/templates` `/settings`.
- `src/lib/clipping-engine.ts` — metadata probe, sentence splitter, transparent
  rule-based highlight scoring (labelled heuristic, not virality prediction),
  overlap dedupe, title suggestions.
- `src/lib/captions.ts` — SRT/VTT generation, caption templates, word highlighting.
- `src/lib/validation.ts` — video file, clip, and export validation.
- `src/lib/storage.ts` — localStorage/IndexedDB demo store (projects, jobs, clips).
- Components: `AppShell`, `Dropzone`, `VideoPreview`, `ClipCard`, `CaptionEditor`.
- `supabase/schema.sql` — full schema (users, orgs, projects, videos, jobs,
  transcripts, clips, templates, exports, connected accounts, publishing,
  analytics, usage credits) with RLS policies.
- API routes: `GET /api/health`, `GET/POST /api/jobs` (in-memory demo, no paid service).
- `public/sample/sample-transcript.json` — demo transcript; full demo works with no upload.
- `tests/run-tests.mjs` — clipping-engine checks (timestamps, scores, dedupe, titles).
- Docs: `README.md`, `ARCHITECTURE.md`, `.env.example` (placeholders only).

### Known limitations (Phase 1)
- Auth is local demo mode; Supabase Auth lands in Phase 3.
- No real transcription yet (Phase 5); sample transcript or pasted transcript only.
- No FFmpeg.wasm rendering yet (Phase 7); export produces SRT + EDL JSON, not MP4.
- No live deployment yet (Phase 12); no URL claimed.
- Publishing is metadata + manual instructions only (no platform API calls).

### Next
- Phase 2: polish dashboard/responsive QA. Phase 3: Supabase Auth + RLS wiring.
