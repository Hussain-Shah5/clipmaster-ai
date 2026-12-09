# Deploy — ClipMaster AI (Phase 12)

Zero-budget, free-tier-only deployment. **No live URL is claimed until a deploy
is verified end-to-end with an HTTP check.** Nothing here creates a paid
account, buys a domain, or needs payment details.

## Status

- Repo: local git only — **no GitHub remote configured** (`git remote -v` is
  empty) and `gh` is not logged in. Syed must create the GitHub repo (or
  approve one) before anything can be pushed.
- No Cloudflare credentials exist on this machine (no `CLOUDFLARE_API_TOKEN`,
  no `CLOUDFLARE_ACCOUNT_ID`, no `~/.wrangler`). Nothing was created.
- Deploy path **verified locally in Phase 11**: `npx @cloudflare/next-on-pages@1.13.16`
  builds this repo and `wrangler pages dev` serves it (`/` 200, `/generate`
  200, `/api/health` 200, `POST /api/jobs` with a bad kind → 400). The only
  step not done is the actual upload to Cloudflare, which needs an account.

## Why this adapter version

- This repo runs **Next.js 14.2.35**.
- `@cloudflare/next-on-pages` **1.12.0 FAILS on this repo**: after the Next
  build succeeds, the adapter's worker bundling fails with
  `Could not resolve "async_hooks"` (Next 14.2's edge runtime uses
  `@next/request-context`, which the 1.12 bundler cannot resolve). Tested
  twice, with and without the pass-through middleware — same failure.
- **1.13.16 WORKS** (verified 2026-12-09): full adapter build completes and
  `wrangler pages dev` serves the output correctly, even though 1.13.x
  declares a Next >= 14.3 peer range (no stable 14.3 exists; the range is
  effectively Next 15). The peer warning is advisory — the build passes and
  the served app passes the smoke test. Pin 1.13.16 everywhere and do not
  downgrade to 1.12.0.
- Two code changes were needed for the adapter (Phase 11):
  - `/api/health` and `/api/jobs` export `runtime = "edge"` (adapter
    requirement for non-static routes).
  - The pass-through `src/middleware.ts` was **removed**: it made no auth
    decision (see its own header note), and keeping it added a second
    failure surface. Server auth guard is a documented follow-up — install
    `@supabase/ssr` and re-add middleware when a real Supabase project is
    connected. Client-side `requireAuth` + RLS remain the active guards.

## Option A — Cloudflare dashboard (recommended, no tokens needed)

1. **GitHub:** create a new repo (e.g. `clipmaster-ai`, public, free) at
   https://github.com/new — no README/license/gitignore (the repo already has
   its own files).
2. **Push** from this machine:
   ```bash
   cd ~/workspace/clipmaster-ai
   git remote add origin https://github.com/<your-username>/clipmaster-ai.git
   git push -u origin main
   ```
   (If the default branch is `master`, push that instead — check `git branch`.)
3. **Cloudflare:** sign up free at https://dash.cloudflare.com/sign-up
   (email only, no card for the free plan) → Workers & Pages → Create →
   Pages → Connect to Git → pick `clipmaster-ai`.
4. **Build settings** (exact):
   - Framework preset: **Next.js** (or "None" — the build command below is
     what matters)
   - Build command: `npx -y @cloudflare/next-on-pages@1.13.16`
   - Build output directory: `.vercel/output/static`
   - Root directory: `/` (repo root)
   - Node.js version: 20 (set via `NODE_VERSION=20` env var if the dashboard
     offers it; the repo requires Node >= 18.17)
5. **Environment variables** (Pages → Settings → Environment variables;
   all optional — omit them and the app runs in labelled demo mode):
   - `NEXT_PUBLIC_SUPABASE_URL` — your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — your Supabase anon/public key
   - Never add `SUPABASE_SERVICE_ROLE_KEY` to Pages (server-only secret).
6. **Deploy** → wait for the build → open the `*.pages.dev` URL Cloudflare
   gives you and check: landing loads, `/generate` sample demo produces
   candidates, `/api/health` returns `{"status":"ok"}`.
7. That `*.pages.dev` URL is the free HTTPS subdomain. A custom domain is
   optional and not needed.

## Option B — GitHub Actions (automatic on every push to main)

Same repo setup as Option A steps 1–2, then:

1. Cloudflare dashboard → My Profile → API Tokens → Create Token →
   "Edit Cloudflare Workers" template → copy the token.
2. Cloudflare dashboard → Account ID (right sidebar) → copy it.
3. GitHub repo → Settings → Secrets and variables → Actions → New secret:
   - `CLOUDFLARE_API_TOKEN` = token from step 1
   - `CLOUDFLARE_ACCOUNT_ID` = account ID from step 2
   - (Optional) `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Push to `main` — `.github/workflows/deploy.yml` runs tests, builds with
   next-on-pages 1.13.16, and deploys. The workflow fails the deploy if
   `npm test` fails.

## Free-tier limits that apply (checked 2026-12-09)

- Cloudflare Pages free: 500 builds/month, 1 concurrent build, unlimited
  requests/bandwidth on the `*.pages.dev` domain for static + Workers assets.
  Workers free: 100,000 requests/day — the API routes (`/api/health`,
  `/api/jobs`) are demo-only and tiny; real traffic stays far under this.
- Supabase free: 500 MB database, 1 GB file storage, 50,000 monthly active
  users, 2 GB bandwidth. Auth + the schema in `supabase/schema.sql` fit
  comfortably. Apply the schema via Supabase Dashboard → SQL Editor.
- GitHub free: unlimited public repos, 2,000 Actions minutes/month.
- FFmpeg.wasm core loads from jsDelivr CDN at render time (first MP4 render
  only) — no hosting cost, but rendering needs network access.

## Pre-deploy checklist

- [ ] `npm run build` passes locally (19/19 pages)
- [ ] `npm test` passes (74 checks)
- [ ] `npx tsc --noEmit` clean
- [ ] No secrets in the repo (`grep -ri "api[_-]\?key\s*=" --exclude-dir=node_modules`
      returns only `.env.example` placeholders)
- [ ] GitHub repo created and code pushed
- [ ] Cloudflare Pages project connected, build command + output dir as above
- [ ] (Optional) Supabase project created, `supabase/schema.sql` applied,
      env vars set in Pages
- [ ] Live `*.pages.dev` URL opened and smoke-tested (`/`, `/generate`,
      `/api/health`); URL recorded in CHANGELOG — only then is it "live"

## What still needs Syed

1. **A GitHub account + a new repo** (free) — or approval to create one.
   Tello cannot create GitHub/Cloudflare accounts without Syed's login.
2. **A Cloudflare account** (free, email only) — or approval to connect the
   repo to it.
3. **(Optional) A Supabase project** (free) for real auth instead of demo
   mode — the app works without it.
4. After the first deploy, Syed confirms the live URL works; only then is
   Phase 12 marked complete.
