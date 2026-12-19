-- Add a distinct, versioned history record for verified solver procedures.
-- User identity remains derived from the custom session in cloud-data.
alter table public.calculation_history
  drop constraint if exists calculation_history_record_type_check;

alter table public.calculation_history
  add constraint calculation_history_record_type_check
  check (record_type in ('calculation', 'conversion', 'finance', 'template', 'solution'));
