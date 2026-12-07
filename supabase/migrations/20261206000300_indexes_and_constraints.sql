-- Retención y consultas de mantenimiento eficientes.
create index if not exists user_sessions_active_refresh_idx
  on public.user_sessions (refresh_hash, refresh_expires_at)
  where revoked_at is null;
create index if not exists password_reset_tokens_pending_idx
  on public.password_reset_tokens (expires_at)
  where used_at is null;

-- Valores de sesión coherentes y defensas ante entradas excesivas.
alter table public.user_sessions
  add constraint user_sessions_user_agent_hash_length
  check (user_agent_hash is null or char_length(user_agent_hash) = 64);

-- No se concede acceso por defecto a roles públicos. Las tablas están accesibles
-- exclusivamente a través de Edge Functions autorizadas con la identidad propia.
