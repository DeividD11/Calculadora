alter table public.calculation_history
  add column if not exists updated_at timestamptz not null default now();
update public.calculation_history
set updated_at = created_at
where updated_at is distinct from created_at;

create table if not exists public.app_sync_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid not null,
  device_id uuid not null,
  status text not null check (status in ('success', 'partial')),
  modules text[] not null check (cardinality(modules) between 1 and 5),
  summary jsonb not null default '{}'::jsonb check (jsonb_typeof(summary) = 'object'),
  started_at timestamptz not null,
  finished_at timestamptz not null,
  message text not null default '' check (char_length(message) <= 240),
  constraint app_sync_events_user_client_unique unique (user_id, client_id),
  constraint app_sync_events_dates check (finished_at >= started_at),
  constraint app_sync_events_modules check (modules <@ array['history','favorites','projects','tools','preferences']::text[])
);
alter table public.app_sync_events enable row level security;
revoke all on table public.app_sync_events from public, anon, authenticated;
grant all on table public.app_sync_events to service_role;
create index if not exists app_sync_events_user_finished_idx
  on public.app_sync_events (user_id, finished_at desc);
create index if not exists calculation_history_user_updated_idx
  on public.calculation_history (user_id, updated_at desc);
