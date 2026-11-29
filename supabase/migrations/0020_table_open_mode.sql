-- Phase 9a: who may open a table by scanning its QR code (QA report SEC-08).
-- Each seating section in restaurants.sections may carry "guestOpen": true (guests seat
-- themselves, e.g. the hall). Sections without it are staff-opened (e.g. the family section):
-- scanning a closed table there does not open it, the guest is asked to wait for staff.
-- guest_open_default covers tables that have no section.
-- Joining a table that staff (or a guest) already opened works as before in every section.
alter table public.restaurants add column if not exists guest_open_default boolean not null default false;

create or replace function public.tp_scan_table(p_table_id uuid, p_secret text, p_hours int default 8)
returns public.table_sessions
language plpgsql set search_path = public, pg_temp as $$
declare
  v_t public.restaurant_tables;
  v_s public.table_sessions;
  v_guest_open boolean;
begin
  select * into v_t from restaurant_tables where id = p_table_id for update;
  if not found or p_secret is null or length(p_secret) < 32 or v_t.qr_secret <> p_secret then
    raise exception 'not_found';
  end if;
  -- Sessions left open for too long close themselves.
  update table_sessions set closed_at = now()
   where table_id = v_t.id and closed_at is null and opened_at < now() - make_interval(hours => p_hours);
  select * into v_s from table_sessions where table_id = v_t.id and closed_at is null;
  if found then
    return v_s;
  end if;

  -- No open session: only sections set to "guests open by scanning" may open one.
  select case
           when v_t.section_id = '' then r.guest_open_default
           else exists (
             select 1 from jsonb_array_elements(r.sections) e
              where e->>'id' = v_t.section_id and coalesce((e->>'guestOpen')::boolean, false)
           )
         end
    into v_guest_open
    from restaurants r where r.id = v_t.restaurant_id;
  if not coalesce(v_guest_open, false) then
    raise exception 'staff_open';
  end if;

  insert into table_sessions (restaurant_id, table_id, opened_by) values (v_t.restaurant_id, v_t.id, 'guest')
  returning * into v_s;
  return v_s;
end $$;
revoke execute on function public.tp_scan_table(uuid, text, int) from public, anon, authenticated;
grant execute on function public.tp_scan_table(uuid, text, int) to service_role;

-- QA report NEW-01: check a limit without counting a hit, so login can count only wrong passwords.
create or replace function public.tp_rate_peek(p_key text, p_window_seconds int, p_max int)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select r.hits < p_max or r.window_start < now() - make_interval(secs => p_window_seconds)
       from public.rate_limits r where r.key = left(p_key, 200)),
    true);
$$;
revoke execute on function public.tp_rate_peek(text, int, int) from public, anon, authenticated;
grant execute on function public.tp_rate_peek(text, int, int) to service_role;

-- QA report NEW-03: "Now serving" must start fresh each business day. Remember when it last
-- changed; the app shows nothing until the first party of the day is called.
alter table public.restaurants add column if not exists now_serving_at timestamptz;

create or replace function public.tp_touch_now_serving()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.now_serving is distinct from old.now_serving then
    new.now_serving_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists restaurants_now_serving_at on public.restaurants;
create trigger restaurants_now_serving_at
  before update of now_serving on public.restaurants
  for each row execute function public.tp_touch_now_serving();
