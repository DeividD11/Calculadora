-- Advanced history/favorites organization. All user data remains private and is
-- accessed only by cloud-data after validating the application's own session.
alter table public.calculation_history
  add column if not exists tags text[] not null default '{}',
  add column if not exists usage_count integer not null default 0,
  add column if not exists last_used_at timestamptz;
alter table public.calculation_history
  drop constraint if exists calculation_history_tags_limit,
  add constraint calculation_history_tags_limit check (cardinality(tags) <= 12),
  drop constraint if exists calculation_history_usage_limit,
  add constraint calculation_history_usage_limit check (usage_count between 0 and 100000);

alter table public.favorite_calculations
  add column if not exists tags text[] not null default '{}',
  add column if not exists usage_count integer not null default 0,
  add column if not exists record_type text not null default 'calculation',
  add column if not exists metadata jsonb not null default '{}'::jsonb,
  add column if not exists is_approximate boolean not null default false;
alter table public.favorite_calculations
  drop constraint if exists favorite_calculations_tags_limit,
  add constraint favorite_calculations_tags_limit check (cardinality(tags) <= 12),
  drop constraint if exists favorite_calculations_usage_limit,
  add constraint favorite_calculations_usage_limit check (usage_count between 0 and 100000),
  drop constraint if exists favorite_calculations_record_type_check,
  add constraint favorite_calculations_record_type_check check (record_type in ('calculation','conversion','finance','template','solution','graph')),
  drop constraint if exists favorite_calculations_metadata_object,
  add constraint favorite_calculations_metadata_object check (jsonb_typeof(metadata) = 'object');

create table if not exists public.saved_favorite_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid not null,
  name text not null check (char_length(name) between 1 and 64),
  description text not null default '' check (char_length(description) <= 240),
  color text not null default '#64748b' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  favorite_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_favorite_collections_user_client_unique unique (user_id, client_id),
  constraint saved_favorite_collections_size check (cardinality(favorite_ids) <= 500)
);
alter table public.saved_favorite_collections enable row level security;
revoke all on table public.saved_favorite_collections from public, anon, authenticated;
grant all on table public.saved_favorite_collections to service_role;
create index if not exists saved_favorite_collections_user_updated_idx
  on public.saved_favorite_collections (user_id, updated_at desc);
create index if not exists calculation_history_user_usage_idx
  on public.calculation_history (user_id, usage_count desc);
