-- Añade tipado y metadatos a los registros del historial sin alterar los cálculos existentes.
alter table public.calculation_history
  add column if not exists record_type text not null default 'calculation',
  add column if not exists metadata jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'calculation_history_record_type_check'
      and conrelid = 'public.calculation_history'::regclass
  ) then
    alter table public.calculation_history
      add constraint calculation_history_record_type_check
      check (record_type in ('calculation', 'conversion'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'calculation_history_metadata_object_check'
      and conrelid = 'public.calculation_history'::regclass
  ) then
    alter table public.calculation_history
      add constraint calculation_history_metadata_object_check
      check (jsonb_typeof(metadata) = 'object');
  end if;
end;
$$;

create index if not exists calculation_history_user_type_created_idx
  on public.calculation_history (user_id, record_type, created_at desc);
