-- Free trial is now 15 days (was 14). Decided 5 Dec 2026.
-- Only NEW trials get 15 days: restaurants already on a trial keep their current end date.
-- Safe with the code already in production (no column dropped or renamed). Safe to re-run.

-- 1. Self-signup restaurants: the column default sets the trial end.
alter table public.restaurants alter column trial_ends_at set default (now() + interval '15 days');

-- 2. Restaurants HQ sets up for a client: the trial starts when the owner accepts the invite.
--    Same function as 0039, with 15 days instead of 14.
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
      update restaurants set trial_ends_at = now() + interval '15 days' where id = r.id;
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
