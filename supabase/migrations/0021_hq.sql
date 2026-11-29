-- Phase 10a: Table & Bell HQ, the company back office at /hq.
-- hq_staff: company employees (never restaurant staff) and what each may do.
--   The main controller (owner) is NOT stored here: it is the login set in the server
--   setting HQ_OWNER_EMAIL, so nobody can make themselves owner by editing this table.
-- hq_audit: every HQ action. Rows can be added, never changed or deleted.
-- tp_sign_out_user: ends every session of one login (deactivated employee, account help).
-- All three are reachable only from the server (service role), like the rest of the app.

create table if not exists public.hq_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null,
  perms text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint hq_staff_perms_known check (perms <@ array['clients','subscriptions','account_help','invoices','finance']::text[])
);
alter table public.hq_staff enable row level security;
revoke all on public.hq_staff from anon, authenticated;

create table if not exists public.hq_audit (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  actor_email text not null,
  action text not null,
  target_type text,
  target_id text,
  target_label text,
  details jsonb not null default '{}'::jsonb
);
create index if not exists hq_audit_at_idx on public.hq_audit (at desc);
create index if not exists hq_audit_target_idx on public.hq_audit (target_type, target_id);
alter table public.hq_audit enable row level security;
revoke all on public.hq_audit from anon, authenticated;

-- Append-only, even for the server key.
create or replace function public.tp_hq_audit_lock() returns trigger
language plpgsql as $$
begin
  raise exception 'hq_audit is append-only';
end $$;
drop trigger if exists hq_audit_no_change on public.hq_audit;
create trigger hq_audit_no_change before update or delete on public.hq_audit
  for each row execute function public.tp_hq_audit_lock();
drop trigger if exists hq_audit_no_truncate on public.hq_audit;
create trigger hq_audit_no_truncate before truncate on public.hq_audit
  for each statement execute function public.tp_hq_audit_lock();

-- Ends every session (and so every refresh token) of one login. Access tokens already
-- handed out stop working at their next check, because their session no longer exists.
create or replace function public.tp_sign_out_user(p_user_id uuid) returns int
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare n int;
begin
  delete from auth.sessions where user_id = p_user_id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.tp_sign_out_user(uuid) from public, anon, authenticated;
grant execute on function public.tp_sign_out_user(uuid) to service_role;
