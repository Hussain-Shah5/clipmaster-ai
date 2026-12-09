# ClipMaster AI

**Zero-budget, browser-first AI video clipping platform.**
Next.js 14 · React 18 · TypeScript · Tailwind CSS · Supabase (free tier, Phase 3) · FFmpeg.wasm (planned, Phase 7)

> **Status: Phases 3–10 — auth wiring, upload hardening, transcription import,
> highlight scoring, browser MP4 export, publishing prep.** The app runs fully
> locally with **no API keys, no paid services, no account required**. Demo data lives
> in the browser (localStorage). Nothing is uploaded to any server.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build check
npm test           # clipping-engine unit checks (node, no deps)
```

## Zero-cost rules (binding)

1. Never activate a paid service automatically. 2. Never buy a domain.
3. Never subscribe to a paid API. 4. Never enable paid cloud resources.
5. Never ask for payment details during development. 6. Prefer browser-side processing.
7. Keep processing costs visible. 8. Warn before any operation that could incur charges.
9. Use free subdomains initially. 10. Ship a working demo with sample/authorised video only.

## Free-tier limits (checked, Phase 1)

| Service | Free tier (as used here) | Limit that matters |
|---|---|---|
| Cloudflare Pages | Free | 500 builds/mo, unlimited bandwidth for static sites |
| Cloudflare Workers | Free | 100k requests/day (API routes only) |
| Supabase | Free | 500 MB DB, 1 GB storage, 50k monthly active users |
| GitHub | Free | Unlimited public repos |
| Browser (FFmpeg.wasm) | Free | Limited by device RAM; MP4 render refused above ~500 MB with a clear message; core loads from jsDelivr CDN at render time (first render only) |

If a feature cannot work inside these limits, the app says so and offers the best free alternative.

## Routes (all 14, all working in demo mode)

`/` landing · `/login` · `/register` · `/dashboard` · `/upload` · `/import` ·
`/generate` · `/editor` · `/history` · `/export` · `/publish` · `/analytics` ·
`/templates` · `/settings`

## How the demo works (no upload needed)

1. Open `/generate` → **"Use sample transcript"** loads `public/sample/sample-transcript.json`.
2. Or bring your own transcript: import an `.srt` / `.vtt` / `.txt` / `.json` file, paste
   text (format auto-detected), or dictate live from your mic (Chrome/Edge, experimental).
   The open-source Whisper model is **not** bundled — see "Transcription" below.
3. The rule-based clipping engine scores sentences (transparent breakdown, **heuristic — not a virality prediction**), merges them into 15–60 s candidates, removes overlaps, and suggests titles.
4. Open a candidate in `/editor`, adjust trim/captions, run **Export check** in `/export`
   (duration, 9:16, audio, subtitle sync, integrity) and download an SRT + edit decision
   list (EDL JSON) — or **Render MP4 in your browser** (FFmpeg.wasm, lazy-loaded on click,
   9:16 with burned-in captions). If rendering can't run (offline, file too large), you
   get the SRT + EDL fallback with a clear explanation instead of a silent failure.
5. `/publish` generates per-platform titles (YouTube ≤100 chars), descriptions, hashtags
   and a manual upload checklist. No platform API calls — publishing is manual in the MVP.

## Authentication (Phase 3)

| Mode | When | What happens |
|---|---|---|
| **Demo** (default) | No Supabase env vars set | Local session in localStorage; any email + 6+ char password signs in. Clearly labelled "Demo mode" in the UI. No server account exists. |
| **Supabase Auth** | `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` set | Real email/password auth via Supabase (free tier). Session persisted by supabase-js. |

Environment variables (see `.env.example` — placeholders only, never real keys):

| Variable | Required? | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | No | Supabase project URL. Blank = demo mode. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Public anon key (safe in frontend; RLS protects the data). Blank = demo mode. |
| `SUPABASE_SERVICE_ROLE_KEY` | No, server-only | Never use with `NEXT_PUBLIC_`, never in client code. Not needed in this phase. |

**Row Level Security** (`supabase/schema.sql`): every tenant table enforces
`owner_id = auth.uid()` (or org membership) for SELECT/INSERT/UPDATE/DELETE.
No user can read another user's rows — the API never trusts a client-supplied user id.
Server-side session guard via `@supabase/ssr` in middleware is the documented
follow-up once a real project is connected (see `src/middleware.ts`).

## Transcription (Phase 5) — what is real

| Provider | Status | Notes |
|---|---|---|
| Transcript import (SRT/VTT/text/JSON) | ✅ Working | Parses files you supply; plain-text timings are estimates (~150 wpm). |
| Web Speech API (mic dictation) | ⚠️ Experimental | Chrome/Edge only; live microphone input — **cannot** transcribe an uploaded file. Timings estimated from arrival time. |
| Whisper via Transformers.js | ❌ Not installed | Lazy stub: loads only on user action, fails gracefully with instructions. Model weights (hundreds of MB) are deliberately not bundled. |

No transcription path calls a paid API or uploads audio anywhere.

## Deploy (Phase 12, free)

Full steps: see `DEPLOY.md`. Summary:

1. Push this repo to GitHub (public, free).
2. Cloudflare Pages → Connect GitHub repo → Build command
   `npx -y @cloudflare/next-on-pages@1.13.16`, output `.vercel/output/static`
   (pinned 1.13.16 — 1.12.0 fails on this repo, see DEPLOY.md; or
   `npm run build:pages` locally).
3. Add Supabase URL/anon key in Pages environment variables to switch from demo mode to real auth.
4. No live URL is claimed until a deploy is verified end-to-end.

## Project layout

```
src/app/            14 routes + api/health + api/jobs
src/components/     AppShell, Dropzone, VideoPreview, ClipCard, CaptionEditor
src/lib/            clipping-engine.ts, captions.ts, validation.ts, storage.ts,
                    supabase.ts, auth.ts, upload.ts, session-files.ts,
                    transcription.ts, export.ts, publish.ts
src/middleware.ts   pass-through + documented @supabase/ssr follow-up
supabase/schema.sql full schema + Row Level Security (RLS)
public/sample/      sample transcript JSON for the no-upload demo
tests/              node test runner (72 checks) + manual checklist
```

## Security

- No secrets in frontend code; `.env.example` contains placeholders only.
- Auth: Supabase Auth when configured, labelled local demo session otherwise (Phase 3);
  RLS in `supabase/schema.sql` enforces owner-only access.
- Upload validation: MP4/MOV/WebM only, MIME + extension + size checks (500 MB warn,
  2 GB refuse), metadata probe + chunked local read with real progress and cancel;
  never via serverless request bodies.
- MP4 rendering is browser-only (FFmpeg.wasm); files over 500 MB are refused for
  rendering with an SRT + EDL fallback.

## Changelog

See `CHANGELOG.md`. Architecture decisions: see `ARCHITECTURE.md`.
