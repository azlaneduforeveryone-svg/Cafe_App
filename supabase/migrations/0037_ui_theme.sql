-- Phase 14a: each staff member picks their own dashboard look, Warm (default) or Mono.
-- Run after 0036. Safe to re-run.
alter table public.staff add column if not exists ui_theme text not null default 'warm';
do $$ begin
  alter table public.staff add constraint staff_ui_theme_chk check (ui_theme in ('warm', 'mono'));
exception when duplicate_object then null; end $$;
