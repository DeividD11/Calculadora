-- Sesiones temporales y persistentes + códigos de acceso por correo.
-- El frontend solo invoca Edge Functions; no obtiene permisos directos sobre estas tablas.

alter table public.user_sessions
  add column if not exists remember_me boolean not null default false;

comment on column public.user_sessions.remember_me is
  'Indica que el usuario solicitó persistir el token de renovación durante un máximo de 30 días.';

create table if not exists public.passwordless_login_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  code_hash text not null check (char_length(code_hash) = 64),
  salt text not null check (char_length(salt) between 32 and 64),
  attempts smallint not null default 0 check (attempts between 0 and 5),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  constraint passwordless_login_code_expiry check (expires_at > created_at)
);

create index if not exists passwordless_login_codes_user_recent_idx
  on public.passwordless_login_codes (user_id, created_at desc)
  where consumed_at is null;

create index if not exists passwordless_login_codes_expiry_idx
  on public.passwordless_login_codes (expires_at)
  where consumed_at is null;

alter table public.passwordless_login_codes enable row level security;
revoke all on table public.passwordless_login_codes from public, anon, authenticated;
grant select, insert, update, delete on table public.passwordless_login_codes to service_role;

-- También se conserva el modelo server-only de user_sessions.
revoke all on table public.user_sessions from public, anon, authenticated;
grant select, insert, update, delete on table public.user_sessions to service_role;
