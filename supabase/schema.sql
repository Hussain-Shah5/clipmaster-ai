-- ClipMaster AI — Supabase (PostgreSQL) schema, Phase 1 (ready for Phase 3 wiring).
-- Auth: Supabase Auth (auth.users). RLS ON for every tenant table.
-- Run in the Supabase SQL editor on the FREE tier. No paid add-ons required.
create extension if not exists "pgcrypto";

-- Organizations (future teams; single-user orgs by default)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null, owner_id uuid not null references auth.users(id) on delete cascade,
  plan text not null default 'free', created_at timestamptz not null default now()
);
create table if not exists public.organization_members (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member', primary key (org_id, user_id)
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  org_id uuid references public.organizations(id) on delete set null,
  title text not null, status text not null default 'draft',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.source_videos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text, original_name text not null, duration_seconds numeric,
  width int, height int, size_bytes bigint, status text not null default 'uploaded',
  created_at timestamptz not null default now()
);
create table if not exists public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null, status text not null default 'queued', progress int not null default 0,
  error text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.transcripts (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.source_videos(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  language text not null default 'en', segments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.candidate_clips (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  start_seconds numeric not null, end_seconds numeric not null, score int not null,
  score_breakdown jsonb not null default '{}'::jsonb, title text, excerpt text,
  explanation text, status text not null default 'candidate',
  created_at timestamptz not null default now()
);
create table if not exists public.final_clips (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid references public.candidate_clips(id) on delete set null,
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text, duration_seconds numeric, width int, height int,
  caption_style jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null, is_public boolean not null default false,
  config jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create table if not exists public.export_history (
  id uuid primary key default gen_random_uuid(),
  clip_id uuid references public.final_clips(id) on delete set null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  preset text not null, format text not null default 'mp4', file_size_bytes bigint,
  created_at timestamptz not null default now()
);
create table if not exists public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider text not null, provider_user_id text, status text not null default 'connected',
  created_at timestamptz not null default now(),
  unique (owner_id, provider)
);
create table if not exists public.publishing_jobs (
  id uuid primary key default gen_random_uuid(),
  clip_id uuid references public.final_clips(id) on delete set null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider text not null, status text not null default 'draft',
  metadata jsonb not null default '{}'::jsonb, published_url text,
  created_at timestamptz not null default now()
);
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  clip_id uuid references public.final_clips(id) on delete set null,
  event_type text not null, value numeric, created_at timestamptz not null default now()
);
-- Future billing (INERT in Phase 1 — modelled, never activated, no provider wired)
create table if not exists public.usage_credits (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  balance_minutes int not null default 60, updated_at timestamptz not null default now()
);

-- Row Level Security: users only ever see their own rows.
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.projects enable row level security;
alter table public.source_videos enable row level security;
alter table public.processing_jobs enable row level security;
alter table public.transcripts enable row level security;
alter table public.candidate_clips enable row level security;
alter table public.final_clips enable row level security;
alter table public.templates enable row level security;
alter table public.export_history enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.publishing_jobs enable row level security;
alter table public.analytics_events enable row level security;
alter table public.usage_credits enable row level security;

-- Owner-only policies (SELECT/INSERT/UPDATE/DELETE) on every tenant table.
-- Pattern repeated per table; org tables additionally allow members via organization_members.
create policy "owners full access" on public.projects            for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.source_videos      for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.processing_jobs    for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.transcripts        for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.candidate_clips   for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.final_clips       for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.export_history    for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.connected_accounts for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.publishing_jobs   for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.analytics_events  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.usage_credits     for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners full access" on public.organizations     for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "members read org" on public.organization_members for select using (user_id = auth.uid());
create policy "owners manage members" on public.organization_members for all using (
  exists (select 1 from public.organizations o where o.id = org_id and o.owner_id = auth.uid()));
create policy "owners or public read" on public.templates for select using (owner_id = auth.uid() or is_public = true);
create policy "owners write templates" on public.templates for insert with check (owner_id = auth.uid());
create policy "owners update templates" on public.templates for update using (owner_id = auth.uid());
create policy "owners delete templates" on public.templates for delete using (owner_id = auth.uid());
