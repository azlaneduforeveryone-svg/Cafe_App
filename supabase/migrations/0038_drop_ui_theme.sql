-- Removes the dashboard theme column added in 0037 (theme idea dropped).
-- Run ONLY after the code without themes is live in production: the 0037-era code reads this column at login.
alter table public.staff drop constraint if exists staff_ui_theme_chk;
alter table public.staff drop column if exists ui_theme;
