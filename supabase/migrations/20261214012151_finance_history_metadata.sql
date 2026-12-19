-- Extend the existing history discriminator without changing or recreating user data.
-- Finance records reuse calculation_history.metadata and the existing account sync flow.
alter table public.calculation_history
  drop constraint if exists calculation_history_record_type_check;

alter table public.calculation_history
  add constraint calculation_history_record_type_check
  check (record_type in ('calculation', 'conversion', 'finance'));

-- Keep history browsing efficient by user, record type, and recency.
create index if not exists calculation_history_user_type_created_idx
  on public.calculation_history (user_id, record_type, created_at desc);
