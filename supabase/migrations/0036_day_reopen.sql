-- Phase 13c: reopening a day close. A close is still never edited or deleted: reopening marks it
-- "reopened" (who, when, why) and the day can be closed again; the new close becomes the official one.
-- Owner and manager can reopen. The owner can give one employee a one-time permission that lasts 2 hours.
-- Run after 0035. Safe to re-run.

alter table public.cash_closes add column if not exists reopened_at timestamptz;
alter table public.cash_closes add column if not exists reopened_by uuid;
alter table public.cash_closes add column if not exists reopened_by_name text not null default '';
alter table public.cash_closes add column if not exists reopen_reason text not null default '';
do $$ begin
  alter table public.cash_closes add constraint cash_closes_reopen_reason_chk check (char_length(reopen_reason) <= 300);
exception when duplicate_object then null; end $$;

-- One official close per day: the one not reopened.
alter table public.cash_closes drop constraint if exists cash_closes_restaurant_id_business_day_key;
create unique index if not exists cash_closes_one_open_per_day on public.cash_closes (restaurant_id, business_day) where reopened_at is null;
grant update on public.cash_closes to service_role;

-- The only change ever allowed: marking a close reopened, once. Every amount stays as it was.
create or replace function public.tp_cash_close_lock() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if old.reopened_at is not null or new.reopened_at is null
     or (to_jsonb(new) - array['reopened_at', 'reopened_by', 'reopened_by_name', 'reopen_reason'])
        is distinct from (to_jsonb(old) - array['reopened_at', 'reopened_by', 'reopened_by_name', 'reopen_reason']) then
    raise exception 'locked';
  end if;
  return new;
end $$;

-- Temporary permissions the owner gives one employee (today: reopening a day close).
create table if not exists public.staff_grants (
  id              uuid primary key default gen_random_uuid(),
  restaurant_id   uuid not null references public.restaurants (id) on delete cascade,
  user_id         uuid not null,
  permission      text not null check (permission in ('cash.reopen')),
  granted_by      uuid,
  granted_by_name text not null default '',
  expires_at      timestamptz not null,
  used_at         timestamptz,
  revoked_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists staff_grants_lookup on public.staff_grants (restaurant_id, user_id, permission) where used_at is null and revoked_at is null;
alter table public.staff_grants enable row level security;
grant select, insert, update, delete on public.staff_grants to service_role;
revoke all on public.staff_grants from anon, authenticated;

create or replace function public.tp_close_day(
  p_restaurant_id uuid, p_day date, p_offset_min int, p_float numeric, p_paid_out numeric, p_paid_out_note text,
  p_counted numeric, p_note text, p_staff uuid, p_staff_name text
) returns public.cash_closes
language plpgsql set search_path = public, pg_temp as $$
declare
  v_t record;
  v_c public.cash_closes;
  v_expected numeric;
begin
  if p_float is null or p_float < 0 or p_paid_out is null or p_paid_out < 0 or p_counted is null or p_counted < 0
     or p_float > 100000000 or p_paid_out > 100000000 or p_counted > 100000000 then
    raise exception 'bad_amount';
  end if;
  perform 1 from cash_closes where restaurant_id = p_restaurant_id and business_day = p_day and reopened_at is null;
  if found then raise exception 'already_closed'; end if;
  select * into v_t from public.tp_day_takings(p_restaurant_id, p_day, p_offset_min);
  v_expected := round(p_float + v_t.cash_sales - p_paid_out, 2);
  insert into cash_closes (restaurant_id, business_day, opening_float, cash_bills, cash_sales, cash_tips, other_sales,
                           paid_out, paid_out_note, expected, counted, difference, note, closed_by, closed_by_name)
  values (p_restaurant_id, p_day, round(p_float, 2), v_t.cash_bills, v_t.cash_sales, v_t.cash_tips, v_t.other_sales,
          round(p_paid_out, 2), left(coalesce(p_paid_out_note, ''), 200), v_expected, round(p_counted, 2),
          round(p_counted - v_expected, 2), left(coalesce(p_note, ''), 300), p_staff, left(coalesce(p_staff_name, ''), 80))
  returning * into v_c;
  return v_c;
exception when unique_violation then
  raise exception 'already_closed';
end $$;

/*
 * Reopens the official close of a day. p_grant: the employee's one-time permission (null for owner/manager,
 * whose role the app has already checked); it is used up in the same transaction.
 * Errors: not_closed, no_grant, bad_reason
 */
create or replace function public.tp_reopen_day(
  p_restaurant_id uuid, p_day date, p_staff uuid, p_staff_name text, p_reason text, p_grant uuid
) returns public.cash_closes
language plpgsql set search_path = public, pg_temp as $$
declare
  v_c public.cash_closes;
  v_reason text := left(btrim(coalesce(p_reason, '')), 300);
begin
  if char_length(v_reason) < 3 then raise exception 'bad_reason'; end if;
  if p_grant is not null then
    update staff_grants set used_at = now()
     where id = p_grant and restaurant_id = p_restaurant_id and user_id = p_staff and permission = 'cash.reopen'
       and used_at is null and revoked_at is null and expires_at > now();
    if not found then raise exception 'no_grant'; end if;
  end if;
  update cash_closes set reopened_at = now(), reopened_by = p_staff, reopened_by_name = left(coalesce(p_staff_name, ''), 80), reopen_reason = v_reason
   where restaurant_id = p_restaurant_id and business_day = p_day and reopened_at is null
  returning * into v_c;
  if not found then raise exception 'not_closed'; end if;
  return v_c;
end $$;

revoke all on function public.tp_reopen_day(uuid, date, uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.tp_reopen_day(uuid, date, uuid, text, text, uuid) to service_role;
