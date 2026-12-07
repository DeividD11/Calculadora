-- Secure account email changes and password changes for custom authentication.
-- All privileged operations are executed from Edge Functions after session validation.

create table if not exists public.email_change_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  new_email text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  constraint email_change_tokens_email_lowercase check (new_email = lower(new_email)),
  constraint email_change_tokens_email_length check (char_length(new_email) between 3 and 254),
  constraint email_change_tokens_hash_length check (char_length(token_hash) = 64)
);

create index if not exists email_change_tokens_user_created_idx
  on public.email_change_tokens (user_id, created_at desc);
create index if not exists email_change_tokens_pending_idx
  on public.email_change_tokens (expires_at)
  where used_at is null;

alter table public.email_change_tokens enable row level security;
revoke all on table public.email_change_tokens from public, anon, authenticated;
grant select, insert, update, delete on table public.email_change_tokens to service_role;

create or replace function public.change_password_and_revoke_sessions(
  p_user_id uuid,
  p_current_session_id uuid,
  p_password_hash text
)
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if p_password_hash is null or char_length(p_password_hash) < 40 or char_length(p_password_hash) > 512 then
    return false;
  end if;

  update public.app_users
  set password_hash = p_password_hash,
      updated_at = now()
  where id = p_user_id
    and status = 'active';

  if not found then
    return false;
  end if;

  update public.user_sessions
  set revoked_at = now()
  where user_id = p_user_id
    and id <> p_current_session_id
    and revoked_at is null;

  return true;
end;
$$;

create or replace function public.confirm_email_change(p_token_hash text)
returns table(success boolean, changed_email text)
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_token_id uuid;
  v_user_id uuid;
  v_new_email text;
begin
  select id, user_id, new_email
  into v_token_id, v_user_id, v_new_email
  from public.email_change_tokens
  where token_hash = p_token_hash
    and used_at is null
    and expires_at > now()
  for update;

  if v_token_id is null then
    return query select false, null::text;
    return;
  end if;

  update public.app_users
  set email = v_new_email,
      updated_at = now()
  where id = v_user_id
    and status = 'active';

  if not found then
    return query select false, null::text;
    return;
  end if;

  update public.email_change_tokens
  set used_at = now()
  where user_id = v_user_id
    and used_at is null;

  update public.user_sessions
  set revoked_at = now()
  where user_id = v_user_id
    and revoked_at is null;

  return query select true, v_new_email;
exception
  when unique_violation then
    return query select false, null::text;
end;
$$;

revoke all on function public.change_password_and_revoke_sessions(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.change_password_and_revoke_sessions(uuid, uuid, text) to service_role;
revoke all on function public.confirm_email_change(text) from public, anon, authenticated;
grant execute on function public.confirm_email_change(text) to service_role;
