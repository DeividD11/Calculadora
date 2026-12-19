-- La RPC de registro se ejecuta como invoker: la Edge Function usa service_role,
-- mientras que los roles públicos no pueden ejecutarla.
create or replace function public.register_app_user_with_consent(
  p_email text,
  p_password_hash text,
  p_display_name text,
  p_terms_version text,
  p_privacy_version text
) returns jsonb
language plpgsql
security invoker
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

  insert into public.app_users (
    email, password_hash, display_name, terms_accepted_at,
    accepted_terms_version, accepted_privacy_version
  ) values (
    p_email, p_password_hash, btrim(p_display_name), now(),
    p_terms_version, p_privacy_version
  ) returning * into created_user;

  insert into public.app_user_consents (
    user_id, terms_version, privacy_version, terms_accepted,
    privacy_accepted, marketing_opt_in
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
