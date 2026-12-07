-- Retención y consultas de mantenimiento eficientes.
create index if not exists user_sessions_active_refresh_idx
  on public.user_sessions (refresh_hash, refresh_expires_at)
  where revoked_at is null;
create index if not exists password_reset_tokens_pending_idx
  on public.password_reset_tokens (expires_at)
  where used_at is null;

-- Instalación idempotente: permite registrar la migración incluso si el esquema
-- fue creado previamente fuera del historial de migraciones de Supabase.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'user_sessions_user_agent_hash_length'
      and conrelid = 'public.user_sessions'::regclass
  ) then
    alter table public.user_sessions
      add constraint user_sessions_user_agent_hash_length
      check (user_agent_hash is null or char_length(user_agent_hash) = 64);
  end if;
end;
$$;

-- Las tablas no otorgan permisos a anon/authenticated; únicamente las Edge
-- Functions autorizadas usan service_role desde el entorno seguro.
