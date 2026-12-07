-- Perfil editable de la cuenta propia y almacenamiento privado de avatares.
-- La identidad se valida mediante X-Session-Token en la Edge Function profile;
-- no se habilita Supabase Auth ni acceso público al bucket.

alter table public.app_users
  add column if not exists username text,
  add column if not exists avatar_path text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.app_users'::regclass
      and conname = 'app_users_username_format'
  ) then
    alter table public.app_users
      add constraint app_users_username_format
      check (
        username is null
        or (
          username = lower(username)
          and char_length(username) between 3 and 24
          and username ~ '^[a-z0-9][a-z0-9._-]{2,23}$'
        )
      );
  end if;
end $$;

create unique index if not exists app_users_username_unique
  on public.app_users (username)
  where username is not null;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'avatars',
  'avatars',
  false,
  1572864,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Los clientes públicos nunca acceden directamente al perfil; las operaciones
-- se realizan desde la Edge Function usando la clave privada del servidor.
revoke all on table public.app_users from anon, authenticated;
grant select, update on table public.app_users to service_role;
