-- Phase 15a: two paid plans with prices kept in HQ.
--   starter  = owner + 5 staff
--   business = owner + 20 staff
-- Same features in both; only the number of staff differs. Prices are in PKR (every subscription is
-- charged in PKR). Changing a price affects new checkouts only: a subscription keeps the amount it
-- started with. Safe to re-run. Works with the code already in production (adds only).

create table if not exists public.hq_plans (
  code            text primary key check (code in ('starter', 'business')),
  price_pkr       numeric(12, 2) not null check (price_pkr > 0 and price_pkr < 10000000),
  staff_limit     int not null check (staff_limit between 1 and 200),
  -- Safepay subscriptions charge a fixed amount per Safepay plan, so each price needs its own plan id.
  safepay_plan_id text not null default '',
  sort            int not null default 0,
  updated_at      timestamptz not null default now(),
  updated_by      text not null default ''
);
alter table public.hq_plans enable row level security;
-- No policies: only the server (service role) reads or writes plans.
revoke all on public.hq_plans from public, anon, authenticated;
grant select, insert, update on public.hq_plans to service_role;

insert into public.hq_plans (code, price_pkr, staff_limit, sort)
values ('starter', 2999, 5, 1), ('business', 5499, 20, 2)
on conflict (code) do nothing;

-- The plan a restaurant is on. Trials and Pro-by-hand count as Business.
alter table public.restaurants add column if not exists plan_tier text not null default 'business';
do $$ begin
  alter table public.restaurants add constraint restaurants_plan_tier_chk check (plan_tier in ('starter', 'business'));
exception when duplicate_object then null; end $$;

-- The plan each checkout was for, so a payment moves the restaurant onto the right plan.
-- (subscriptions.plan_code already exists from 0004 and holds 'pro_monthly'; it is left as it is.)
alter table public.subscriptions add column if not exists plan_tier text not null default 'business';
do $$ begin
  alter table public.subscriptions add constraint subscriptions_plan_tier_chk check (plan_tier in ('starter', 'business'));
exception when duplicate_object then null; end $$;

-- Staff seats besides the owner: the plan's limit while the restaurant has access, otherwise 2.
create or replace function public.tp_seat_limit(r public.restaurants) returns int
language sql stable set search_path = public, pg_temp as $$
  select case
    when public.tp_is_pro(r) then coalesce((select p.staff_limit from public.hq_plans p where p.code = r.plan_tier), 20)
    else 2
  end;
$$;
revoke all on function public.tp_seat_limit(public.restaurants) from public, anon, authenticated;
grant execute on function public.tp_seat_limit(public.restaurants) to service_role;

-- Same as 0014, with the seat count taken from the plan.
create or replace function public.tp_accept_invite(p_token_hash text, p_user_id uuid, p_phone text)
returns public.staff
language plpgsql set search_path = public, pg_temp as $$
declare
  i     public.staff_invites;
  r     public.restaurants;
  seats int;
  used  int;
  s     public.staff;
begin
  select * into i from staff_invites where token_hash = p_token_hash for update;
  if not found or i.used_at is not null or i.expires_at < now() then raise exception 'invite_invalid'; end if;
  if exists (select 1 from staff where user_id = p_user_id) then raise exception 'already_staff'; end if;
  select * into r from restaurants where id = i.restaurant_id for update;

  if i.role = 'owner' then
    if exists (select 1 from staff where restaurant_id = r.id and role = 'owner') then raise exception 'owner_exists'; end if;
    if r.onboarded_by is not null and r.plan = 'free' and r.pro_until is null then
      update restaurants set trial_ends_at = now() + interval '14 days' where id = r.id;
    end if;
  else
    seats := public.tp_seat_limit(r);
    select count(*) into used from staff where restaurant_id = r.id and role <> 'owner';
    if used >= seats then raise exception 'seats_full'; end if;
  end if;

  insert into staff (user_id, restaurant_id, name, role, phone, invited_by)
  values (p_user_id, r.id, i.name, i.role, coalesce(p_phone, ''), i.created_by)
  returning * into s;
  update staff_invites set used_at = now() where id = i.id;
  insert into staff_activity (restaurant_id, staff_id, staff_name, staff_role, action, target)
  values (r.id, p_user_id, i.name, i.role, 'staff_joined', i.name);
  return s;
end $$;

revoke all on function public.tp_accept_invite(text, uuid, text) from public, anon, authenticated;
grant execute on function public.tp_accept_invite(text, uuid, text) to service_role;
