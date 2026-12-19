-- Reusable statistical analyses are private account data and are synchronized
-- only through cloud-data after validating the application's custom session.
create table if not exists public.saved_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  analysis_type text not null check (analysis_type in ('descriptive', 'frequency', 'regression', 'comparison')),
  datasets jsonb not null check (jsonb_typeof(datasets) = 'object'),
  options jsonb not null default '{}'::jsonb check (jsonb_typeof(options) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz,
  constraint saved_analyses_user_client_unique unique (user_id, client_id)
);

alter table public.saved_analyses enable row level security;
revoke all on table public.saved_analyses from public, anon, authenticated;
grant all on table public.saved_analyses to service_role;

create index if not exists saved_analyses_user_updated_idx
  on public.saved_analyses (user_id, updated_at desc);
