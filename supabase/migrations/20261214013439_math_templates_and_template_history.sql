-- Plantillas privadas por cuenta y ejecuciones reutilizables en el historial.
-- La identidad de usuario se valida en cloud-data con la sesión personalizada;
-- no se habilita acceso directo desde anon/authenticated.

alter table public.calculation_history
  drop constraint if exists calculation_history_record_type_check;

alter table public.calculation_history
  add constraint calculation_history_record_type_check
  check (record_type in ('calculation', 'conversion', 'finance', 'template'));

create table if not exists public.math_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  category text not null default 'General' check (char_length(category) between 1 and 60),
  expression text not null check (char_length(expression) between 1 and 512),
  result_unit text not null default '' check (char_length(result_unit) <= 24),
  variables jsonb not null default '[]'::jsonb check (jsonb_typeof(variables) = 'array'),
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz,
  constraint math_templates_user_client_unique unique (user_id, client_id)
);

alter table public.math_templates enable row level security;
revoke all on table public.math_templates from public, anon, authenticated;
grant all on table public.math_templates to service_role;

create index if not exists math_templates_user_updated_idx
  on public.math_templates (user_id, updated_at desc);

create index if not exists math_templates_user_favorite_idx
  on public.math_templates (user_id, is_favorite, updated_at desc);
