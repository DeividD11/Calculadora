-- Graph mode: typed graph records and user-owned saved graphs.
-- Access is mediated by cloud-data after validating the custom application session.
alter table public.calculation_history
  drop constraint if exists calculation_history_record_type_check;

alter table public.calculation_history
  add constraint calculation_history_record_type_check
  check (record_type in ('calculation', 'conversion', 'finance', 'template', 'solution', 'graph'));

create table if not exists public.saved_graphs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  functions jsonb not null check (jsonb_typeof(functions) = 'array'),
  viewport jsonb not null check (jsonb_typeof(viewport) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz,
  constraint saved_graphs_user_client_unique unique (user_id, client_id)
);

alter table public.saved_graphs enable row level security;
revoke all on table public.saved_graphs from public, anon, authenticated;
grant all on table public.saved_graphs to service_role;

create index if not exists saved_graphs_user_updated_idx
  on public.saved_graphs (user_id, updated_at desc);
