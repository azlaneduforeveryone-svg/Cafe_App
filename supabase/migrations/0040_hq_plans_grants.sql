-- Fix for 0039: this project grants table access explicitly, and 0039 forgot to.
-- Without it the server can't read or save plan prices, and accepting a staff invite fails
-- (the seat check in tp_accept_invite reads hq_plans). Safe to re-run.
revoke all on public.hq_plans from public, anon, authenticated;
grant select, insert, update on public.hq_plans to service_role;
