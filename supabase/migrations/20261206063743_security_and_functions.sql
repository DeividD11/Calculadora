-- Seguridad de defensa en profundidad: RLS activado, sin políticas para roles
-- públicos/autenticados. Solo las Edge Functions usan la clave privilegiada.

alter table public.app_users enable row level security;
alter table public.user_sessions enable row level security;
alter table public.calculation_history enable row level security;
alter table public.favorite_calculations enable row level security;
alter table public.user_preferences enable row level security;
alter table public.password_reset_tokens enable row level security;
alter table public.app_rate_limits enable row level security;

revoke all on table public.app_users from public, anon, authenticated;
revoke all on table public.user_sessions from public, anon, authenticated;
revoke all on table public.calculation_history from public, anon, authenticated;
revoke all on table public.favorite_calculations from public, anon, authenticated;
revoke all on table public.user_preferences from public, anon, authenticated;
revoke all on table public.password_reset_tokens from public, anon, authenticated;
revoke all on table public.app_rate_limits from public, anon, authenticated;

grant select, insert, update, delete on table public.app_users to service_role;
grant select, insert, update, delete on table public.user_sessions to service_role;
grant select, insert, update, delete on table public.calculation_history to service_role;
grant select, insert, update, delete on table public.favorite_calculations to service_role;
grant select, insert, update, delete on table public.user_preferences to service_role;
grant select, insert, update, delete on table public.password_reset_tokens to service_role;
grant select, insert, update, delete on table public.app_rate_limits to service_role;

-- Función invoker: la función usa los mismos permisos del rol que la ejecuta.
-- La Edge Function invoca con service_role y la función no es pública.
create or replace function public.consume_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  current_attempts integer;
  allowed boolean;
begin
  if p_bucket_key is null or char_length(p_bucket_key) <> 64 then
    raise exception 'invalid rate limit bucket';
  end if;
  if p_limit < 1 or p_limit > 10000 or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid rate limit configuration';
  end if;

  insert into public.app_rate_limits as limits (bucket_key, window_started_at, attempts, updated_at)
  values (p_bucket_key, now(), 1, now())
  on conflict (bucket_key) do update
  set window_started_at = case
        when limits.window_started_at + make_interval(secs => p_window_seconds) <= now() then now()
        else limits.window_started_at
      end,
      attempts = case
        when limits.window_started_at + make_interval(secs => p_window_seconds) <= now() then 1
        else limits.attempts + 1
      end,
      updated_at = now()
  returning attempts into current_attempts;

  allowed := current_attempts <= p_limit;
  return allowed;
end;
$$;

-- Restablece contraseña y consume el token en una sola transacción.
create or replace function public.complete_password_reset(
  p_token_hash text,
  p_password_hash text
) returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  target_user uuid;
begin
  if p_token_hash is null or char_length(p_token_hash) <> 64 then return false; end if;
  if p_password_hash is null or char_length(p_password_hash) < 40 or char_length(p_password_hash) > 512 then return false; end if;

  update public.password_reset_tokens
  set used_at = now()
  where token_hash = p_token_hash
    and used_at is null
    and expires_at > now()
  returning user_id into target_user;

  if target_user is null then return false; end if;

  update public.app_users
  set password_hash = p_password_hash, updated_at = now()
  where id = target_user and status = 'active';

  if not found then return false; end if;

  update public.user_sessions
  set revoked_at = now()
  where user_id = target_user and revoked_at is null;

  return true;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.complete_password_reset(text, text) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
grant execute on function public.complete_password_reset(text, text) to service_role;


-- Mantiene el event trigger, pero elimina su invocación desde roles públicos/API.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
