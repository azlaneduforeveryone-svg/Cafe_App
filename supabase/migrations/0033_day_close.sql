-- Phase 12c: cash drawer / day close. Once per business day, staff count the till.
-- Expected cash = opening float + cash bills (tips paid in cash included) - cash paid out.
-- The app works out the cash sales itself at the moment of closing; staff only type the float,
-- what was paid out and what they counted. A close can't be edited afterwards (over/short stays on record).
-- Run after 0032. Safe to re-run.

create table if not exists public.cash_closes (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references public.restaurants (id) on delete cascade,
  business_day   date not null,
  opening_float  numeric(12, 2) not null default 0 check (opening_float >= 0),
  cash_bills     int not null default 0,
  cash_sales     numeric(12, 2) not null default 0,
  cash_tips      numeric(12, 2) not null default 0,
  other_sales    numeric(12, 2) not null default 0,
  paid_out       numeric(12, 2) not null default 0 check (paid_out >= 0),
  paid_out_note  text not null default '' check (char_length(paid_out_note) <= 200),
  expected       numeric(12, 2) not null,
  counted        numeric(12, 2) not null check (counted >= 0),
  difference     numeric(12, 2) not null,
  note           text not null default '' check (char_length(note) <= 300),
  closed_by      uuid,
  closed_by_name text not null default '',
  closed_at      timestamptz not null default now(),
  unique (restaurant_id, business_day)
);
alter table public.cash_closes enable row level security;
grant select, insert, delete on public.cash_closes to service_role;
revoke all on public.cash_closes from anon, authenticated;

-- A close is a record: no edits. (Deleting stays possible only so deleting a restaurant can cascade.)
create or replace function public.tp_cash_close_lock() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'locked';
end $$;
drop trigger if exists cash_closes_lock on public.cash_closes;
create trigger cash_closes_lock before update on public.cash_closes for each row execute function public.tp_cash_close_lock();

-- Cash and other takings for one business day (4:00 AM local to 4:00 AM next day).
create or replace function public.tp_day_takings(p_restaurant_id uuid, p_day date, p_offset_min int,
  out cash_bills int, out cash_sales numeric, out cash_tips numeric, out other_sales numeric)
language sql stable set search_path = public, pg_temp as $$
  select count(*) filter (where method = 'cash')::int,
         coalesce(sum(total) filter (where method = 'cash'), 0),
         coalesce(sum(tip_amount) filter (where method = 'cash'), 0),
         coalesce(sum(total) filter (where method <> 'cash'), 0)
    from bills
   where restaurant_id = p_restaurant_id and status = 'paid'
     and paid_at >= ((p_day::timestamp - make_interval(mins => p_offset_min - 240)) at time zone 'utc')
     and paid_at <  (((p_day + 1)::timestamp - make_interval(mins => p_offset_min - 240)) at time zone 'utc');
$$;

-- Errors: already_closed, bad_amount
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
  perform 1 from cash_closes where restaurant_id = p_restaurant_id and business_day = p_day;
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

revoke all on function public.tp_cash_close_lock() from public, anon, authenticated;
revoke all on function public.tp_day_takings(uuid, date, int) from public, anon, authenticated;
revoke all on function public.tp_close_day(uuid, date, int, numeric, numeric, text, numeric, text, uuid, text) from public, anon, authenticated;
grant execute on function public.tp_day_takings(uuid, date, int) to service_role;
grant execute on function public.tp_close_day(uuid, date, int, numeric, numeric, text, numeric, text, uuid, text) to service_role;
