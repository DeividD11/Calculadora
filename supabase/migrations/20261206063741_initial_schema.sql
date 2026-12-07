-- Calculadora: esquema inicial de autenticación propia y datos sincronizados.
-- Las tablas usan public para que la Edge Function pueda acceder al Data API con
-- una clave privada de servidor. No se concede acceso a anon/authenticated.

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text not null,
  display_name text not null default '',
  status text not null default 'active' check (status in ('active', 'disabled', 'pending')),
  email_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint app_users_email_lowercase check (email = lower(email)),
  constraint app_users_email_length check (char_length(email) between 3 and 254),
  constraint app_users_password_hash_length check (char_length(password_hash) between 40 and 512),
  constraint app_users_display_name_length check (char_length(display_name) <= 80)
);

create unique index if not exists app_users_email_unique on public.app_users (email);

create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  token_hash text not null unique,
  refresh_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  refresh_expires_at timestamptz not null,
  last_activity_at timestamptz not null default now(),
  revoked_at timestamptz,
  user_agent_hash text,
  constraint user_sessions_token_hash_length check (char_length(token_hash) = 64),
  constraint user_sessions_refresh_hash_length check (char_length(refresh_hash) = 64),
  constraint user_sessions_expiry_order check (refresh_expires_at >= expires_at)
);

create index if not exists user_sessions_user_active_idx
  on public.user_sessions (user_id, last_activity_at desc)
  where revoked_at is null;
create index if not exists user_sessions_expiry_idx on public.user_sessions (expires_at, refresh_expires_at);

create table if not exists public.calculation_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid not null,
  expression text not null,
  result text not null,
  mode text not null default 'standard' check (mode in ('standard', 'scientific')),
  angle_mode text check (angle_mode in ('DEG', 'RAD')),
  is_approximate boolean not null default false,
  created_at timestamptz not null default now(),
  constraint calculation_history_expression_length check (char_length(expression) between 1 and 512),
  constraint calculation_history_result_length check (char_length(result) between 1 and 256),
  constraint calculation_history_angle_mode check ((mode = 'standard' and angle_mode is null) or (mode = 'scientific' and angle_mode in ('DEG', 'RAD'))),
  constraint calculation_history_user_client_unique unique (user_id, client_id)
);

create index if not exists calculation_history_user_created_idx
  on public.calculation_history (user_id, created_at desc);

create table if not exists public.favorite_calculations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid not null,
  name text not null,
  expression text not null,
  description text not null default '',
  last_result text not null default '',
  mode text not null default 'standard' check (mode in ('standard', 'scientific')),
  angle_mode text check (angle_mode in ('DEG', 'RAD')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz,
  constraint favorite_calculations_name_length check (char_length(name) between 1 and 80),
  constraint favorite_calculations_expression_length check (char_length(expression) between 1 and 512),
  constraint favorite_calculations_description_length check (char_length(description) <= 500),
  constraint favorite_calculations_result_length check (char_length(last_result) <= 256),
  constraint favorite_calculations_user_client_unique unique (user_id, client_id)
);

create index if not exists favorite_calculations_user_created_idx
  on public.favorite_calculations (user_id, created_at desc);

create table if not exists public.user_preferences (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  default_mode text not null default 'standard' check (default_mode in ('standard', 'scientific')),
  angle_mode text not null default 'DEG' check (angle_mode in ('DEG', 'RAD')),
  precision smallint not null default 12 check (precision between 6 and 24),
  number_format text not null default 'auto' check (number_format in ('auto', 'plain')),
  history_enabled boolean not null default true,
  sync_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  constraint password_reset_tokens_hash_length check (char_length(token_hash) = 64)
);
create index if not exists password_reset_tokens_user_created_idx
  on public.password_reset_tokens (user_id, created_at desc);

create table if not exists public.app_rate_limits (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  attempts integer not null default 0 check (attempts >= 0),
  updated_at timestamptz not null default now()
);
create index if not exists app_rate_limits_updated_idx on public.app_rate_limits (updated_at);
