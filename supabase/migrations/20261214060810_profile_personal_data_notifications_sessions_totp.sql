-- Perfil ampliado, preferencias por canal, metadatos legibles de sesiones y TOTP.
-- Acceso únicamente desde Edge Functions con la autenticación personalizada.

create table if not exists public.user_profiles (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  first_name text not null default '' check (char_length(first_name) <= 60),
  last_name text not null default '' check (char_length(last_name) <= 60),
  bio text not null default '' check (char_length(bio) <= 240),
  job_title text not null default '' check (char_length(job_title) <= 100),
  company text not null default '' check (char_length(company) <= 100),
  website_url text not null default '' check (char_length(website_url) <= 2048),
  social_url text not null default '' check (char_length(social_url) <= 2048),
  phone_country_code text not null default '+57' check (phone_country_code ~ '^\+[1-9][0-9]{0,3}$'),
  phone_number text not null default '' check (char_length(phone_number) <= 24),
  phone_verified_at timestamptz,
  country text not null default '' check (char_length(country) <= 80),
  city text not null default '' check (char_length(city) <= 100),
  address text not null default '' check (char_length(address) <= 240),
  timezone text not null default 'America/Bogota' check (char_length(timezone) <= 64),
  preferred_language text not null default 'es' check (preferred_language in ('es','en','pt','fr')),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_notification_preferences (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  email_security boolean not null default true,
  email_account_activity boolean not null default true,
  email_product_updates boolean not null default false,
  push_security boolean not null default false,
  push_account_activity boolean not null default false,
  push_product_updates boolean not null default false,
  sms_security boolean not null default false,
  sms_account_activity boolean not null default false,
  sms_product_updates boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.user_sessions
  add column if not exists user_agent text,
  add column if not exists ip_country text;

create table if not exists public.app_user_totp_factors (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  secret_ciphertext text not null,
  secret_iv text not null,
  status text not null default 'pending' check (status in ('pending','active','disabled')),
  pending_expires_at timestamptz,
  last_used_step bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.app_user_totp_backup_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  constraint app_user_totp_backup_codes_hash_unique unique(code_hash),
  constraint app_user_totp_backup_codes_hash_length check (char_length(code_hash) = 64)
);

create index if not exists app_user_totp_backup_codes_pending_idx
  on public.app_user_totp_backup_codes(user_id, created_at)
  where used_at is null;

create table if not exists public.app_login_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  token_hash text not null unique,
  remember_me boolean not null default false,
  auth_method text not null check (auth_method in ('password','email_code')),
  attempts smallint not null default 0 check (attempts between 0 and 5),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  constraint app_login_challenges_hash_length check (char_length(token_hash) = 64)
);

create index if not exists app_login_challenges_pending_idx
  on public.app_login_challenges(expires_at)
  where consumed_at is null;

alter table public.user_profiles enable row level security;
alter table public.user_notification_preferences enable row level security;
alter table public.app_user_totp_factors enable row level security;
alter table public.app_user_totp_backup_codes enable row level security;
alter table public.app_login_challenges enable row level security;

revoke all on table public.user_profiles, public.user_notification_preferences,
  public.app_user_totp_factors, public.app_user_totp_backup_codes, public.app_login_challenges
  from public, anon, authenticated;

grant select, insert, update, delete on table public.user_profiles,
  public.user_notification_preferences, public.app_user_totp_factors,
  public.app_user_totp_backup_codes, public.app_login_challenges to service_role;

revoke all on table public.user_sessions from public, anon, authenticated;
grant select, insert, update, delete on table public.user_sessions to service_role;

comment on table public.user_profiles is 'Datos personales de perfil; acceso exclusivo mediante Edge Functions con sesión propia.';
comment on table public.user_notification_preferences is 'Preferencias de canales y categorías; el almacenamiento no implica que cada canal tenga un proveedor de entrega configurado.';
comment on table public.app_user_totp_factors is 'Factores TOTP con secreto cifrado en el servidor; no accesibles desde clientes públicos.';
comment on table public.app_user_totp_backup_codes is 'Hashes de códigos de recuperación de un solo uso para TOTP.';
comment on table public.app_login_challenges is 'Desafíos de segundo factor de corta duración para la autenticación personalizada.';
