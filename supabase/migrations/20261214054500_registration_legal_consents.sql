-- Registro explícito de aceptación de términos y política de privacidad.
-- La aceptación se inserta junto con la cuenta mediante una RPC de servidor;
-- no se expone lectura/escritura a anon/authenticated ni se utiliza Supabase Auth.

create table if not exists public.app_user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  terms_version text not null check (char_length(terms_version) between 1 and 40),
  privacy_version text not null check (char_length(privacy_version) between 1 and 40),
  terms_accepted boolean not null default true check (terms_accepted),
  privacy_accepted boolean not null default true check (privacy_accepted),
  marketing_opt_in boolean not null default false,
  accepted_at timestamptz not null default now(),
  constraint app_user_consents_version_unique unique (user_id, terms_version, privacy_version)
);

create index if not exists app_user_consents_user_accepted_idx
  on public.app_user_consents (user_id, accepted_at desc);

alter table public.app_user_consents enable row level security;
revoke all on table public.app_user_consents from public, anon, authenticated;
grant select, insert on table public.app_user_consents to service_role;

create or replace function public.register_app_user_with_consent(
  p_email text,
  p_password_hash text,
  p_display_name text,
  p_terms_version text,
  p_privacy_version text
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  created_user public.app_users%rowtype;
begin
  if p_email is null or p_email <> lower(p_email) or char_length(p_email) > 254
     or p_password_hash is null or char_length(p_password_hash) < 40 or char_length(p_password_hash) > 512
     or p_display_name is null or char_length(btrim(p_display_name)) < 2 or char_length(p_display_name) > 80
     or p_terms_version is null or char_length(p_terms_version) not between 1 and 40
     or p_privacy_version is null or char_length(p_privacy_version) not between 1 and 40 then
    raise exception 'invalid registration payload' using errcode = '22023';
  end if;

  insert into public.app_users (email, password_hash, display_name)
  values (p_email, p_password_hash, btrim(p_display_name))
  returning * into created_user;

  insert into public.app_user_consents (
    user_id, terms_version, privacy_version, terms_accepted, privacy_accepted, marketing_opt_in
  ) values (
    created_user.id, p_terms_version, p_privacy_version, true, true, false
  );

  return jsonb_build_object(
    'id', created_user.id,
    'email', created_user.email,
    'display_name', created_user.display_name,
    'created_at', created_user.created_at
  );
end;
$$;

revoke all on function public.register_app_user_with_consent(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.register_app_user_with_consent(text, text, text, text, text) to service_role;
