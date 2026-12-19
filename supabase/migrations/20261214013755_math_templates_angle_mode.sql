-- Keep the selected DEG/RAD setting with each reusable mathematical template.
alter table public.math_templates
  add column if not exists angle_mode text not null default 'DEG';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'math_templates_angle_mode_check'
      and conrelid = 'public.math_templates'::regclass
  ) then
    alter table public.math_templates
      add constraint math_templates_angle_mode_check
      check (angle_mode in ('DEG', 'RAD'));
  end if;
end
$$;
