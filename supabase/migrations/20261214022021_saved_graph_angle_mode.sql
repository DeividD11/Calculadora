-- Preserve the trigonometric angle interpretation in each saved graph.
alter table public.saved_graphs
  add column if not exists angle_mode text not null default 'DEG'
  check (angle_mode in ('DEG', 'RAD'));
