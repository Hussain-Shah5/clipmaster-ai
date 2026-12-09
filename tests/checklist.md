# Manual QA checklist (Phase 1)

- [ ] `npm run dev` loads `/` on desktop + mobile widths (375px, 768px, 1280px).
- [ ] All 14 routes render; sidebar highlights the active page; mobile menu toggles.
- [ ] `/register` validates email/password; sign-in persists demo user; sign-out works.
- [ ] `/upload` rejects a `.txt` file with an error; accepts an MP4 and shows preview + metadata.
- [ ] `/generate` → sample transcript produces 1–5 candidates with scores + explanations.
- [ ] `/editor` caption edits update the preview; SRT downloads.
- [ ] `/export` validation checklist shows pass/fail per rule; EDL JSON downloads.
- [ ] `/api/health` returns `{status:"ok"}`; `POST /api/jobs` validates `kind`.
- [ ] `npm test` passes (see run-tests.mjs output).
- [ ] No secrets in the repo (`grep -ri "api[_-]?key\s*=" --exclude-dir=node_modules` returns only .env.example placeholders).

# Manual QA checklist (Phases 3–10)

- [ ] `/login` + `/register` show "Demo mode — local session only" with no env vars; sign-in persists demo user; sign-out works.
- [ ] With `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` set, login attempts Supabase Auth and shows "Supabase Auth" mode (needs a real project to fully verify).
- [ ] `/upload` accepts multiple files; a `.txt` is rejected; a >2 GB file is refused; a >500 MB file warns; cancel stops the read; preview shows metadata.
- [ ] `/generate` imports an `.srt` file and produces candidates; pasted plain text parses with estimated timings; mic dictation works in Chrome (or shows unsupported message elsewhere); "Try Whisper model" shows the not-installed message, never fake success.
- [ ] Clip cards show an expandable score breakdown.
- [ ] `/export` quality check gates downloads; Render MP4 downloads a 9:16 MP4 for a small test file (needs network for the FFmpeg core CDN); offline, it offers SRT + EDL fallback with a clear reason.
- [ ] `/publish` YouTube title never exceeds 100 chars even for a very long topic; notes + checklist shown per platform.
- [ ] `npm test` passes (74 checks); `npm run build` passes.
- [ ] No secrets in the repo (`grep -ri "api[_-]?key\s*=" --exclude-dir=node_modules` returns only .env.example placeholders).

# Manual QA checklist (Phase 11–12) — verified 2026-12-09

- [x] `npm test` passes — **74 passed, 0 failed** (72 + 2 job-kind checks).
- [x] `npm run build` passes — 19/19 pages (17/17 after middleware removal).
- [x] `npx tsc --noEmit` clean.
- [x] Fresh-server smoke test: 9 pages + `/api/health` all HTTP 200.
- [x] `POST /api/jobs` rejects unknown `kind` with 400 (bug found + fixed this phase).
- [x] FFmpeg lazy-loaded (separate chunk, not in First Load JS 166–172 kB).
- [x] Viewport meta present in rendered HTML; responsive classes on all pages.
- [x] `npx @cloudflare/next-on-pages@1.13.16` builds; `wrangler pages dev` serves it (`/` 200, `/api/health` 200, bad-kind POST 400).
- [ ] Responsive screenshots at 375/768/1280 px — not verifiable from this environment (manual).
- [ ] GitHub remote + Cloudflare account — blocked, needs Syed (see DEPLOY.md).
- [ ] Live `*.pages.dev` URL verified — blocked until the above is done; no URL claimed.

