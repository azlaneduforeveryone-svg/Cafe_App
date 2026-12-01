-- Phase 12a: counter orders. Staff take orders at the counter: takeaway, or for a walk-in at a table.
--
-- A takeaway is a table session with no table (kind = 'takeaway'), so it reuses everything a table
-- already has: orders, the kitchen, the bill, mark paid, receipts and loyalty. It gets a number that
-- restarts each business day (4:00 AM local), and its token opens a public status page for the slip QR.
-- Staff orders skip the approval step: they go to the kitchen at once.
-- Takeaway bills carry the restaurant's taxes but never the service charge.
-- Run after 0029. Safe to re-run.

alter table public.table_sessions alter column table_id drop not null;
alter table public.table_sessions add column if not exists kind text not null default 'table';
alter table public.table_sessions add column if not exists takeaway_no int;
alter table public.table_sessions add column if not exists customer_name text not null default '';
do $$ begin
  alter table public.table_sessions add constraint table_sessions_kind_chk check (
    (kind = 'table' and table_id is not null) or (kind = 'takeaway' and table_id is null and takeaway_no is not null));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.table_sessions add constraint table_sessions_customer_chk check (char_length(customer_name) <= 40);
exception when duplicate_object then null; end $$;
create index if not exists table_sessions_takeaway_idx on public.table_sessions (restaurant_id, opened_at desc) where kind = 'takeaway';

alter table public.restaurants add column if not exists takeaway_day date;
alter table public.restaurants add column if not exists takeaway_seq int not null default 0;

-- Who placed an order: the guest's phone, or staff at the counter.
alter table public.orders add column if not exists placed_by text not null default 'guest';
do $$ begin
  alter table public.orders add constraint orders_placed_by_chk check (placed_by in ('guest', 'staff'));
exception when duplicate_object then null; end $$;

-- Dine-in or takeaway, kept on the bill for reports.
alter table public.bills add column if not exists service_kind text not null default 'dine_in';
do $$ begin
  alter table public.bills add constraint bills_service_kind_chk check (service_kind in ('dine_in', 'takeaway'));
exception when duplicate_object then null; end $$;

create or replace function public.tp_is_takeaway(p_session_id uuid) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select coalesce((select kind = 'takeaway' from table_sessions where id = p_session_id), false);
$$;

create or replace function public.tp_bill_kind() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  new.service_kind := case when public.tp_is_takeaway(new.session_id) then 'takeaway' else 'dine_in' end;
  return new;
end $$;
drop trigger if exists bills_kind on public.bills;
create trigger bills_kind before insert on public.bills for each row execute function public.tp_bill_kind();

-- The old three-argument version is replaced by one with an optional takeaway flag.
drop function if exists public.tp_bill_charges(uuid, numeric, text);

create or replace function public.tp_bill_charges(
  p_restaurant_id uuid, p_subtotal numeric, p_method text, p_takeaway boolean default false,
  out service_pct numeric, out service_amount numeric, out tax_lines jsonb, out tax_total numeric,
  out inclusive boolean, out added numeric
)
language plpgsql stable set search_path = public, pg_temp as $$
declare
  v_r     public.restaurants;
  v_t     jsonb;
  v_rate  numeric;
  v_sum   numeric := 0;
  v_net   numeric;
  v_food  numeric;
  v_svc   numeric;
  v_cash  boolean := coalesce(p_method, 'cash') = 'cash';
begin
  select * into v_r from restaurants where id = p_restaurant_id;
  -- The service charge is for table service: takeaway bills never carry it.
  service_pct := case when coalesce(p_takeaway, false) then 0 else coalesce(v_r.service_charge_pct, 0) end;
  inclusive := coalesce(v_r.tax_inclusive, false);
  tax_lines := '[]'::jsonb;
  tax_total := 0;

  if inclusive then
    for v_t in select * from jsonb_array_elements(coalesce(v_r.bill_taxes, '[]'::jsonb)) loop
      v_sum := v_sum + coalesce((v_t ->> case when v_cash then 'cash' else 'card' end)::numeric, 0);
    end loop;
    v_net := p_subtotal / (1 + v_sum / 100.0);
  else
    v_net := p_subtotal;
  end if;
  service_amount := round(v_net * service_pct / 100.0, 2);
  added := service_amount;

  for v_t in select * from jsonb_array_elements(coalesce(v_r.bill_taxes, '[]'::jsonb)) loop
    v_rate := coalesce((v_t ->> case when v_cash then 'cash' else 'card' end)::numeric, 0);
    continue when v_rate <= 0;
    v_food := round(v_net * v_rate / 100.0, 2);
    v_svc := case when coalesce((v_t ->> 'onService')::boolean, false) then round(service_amount * v_rate / 100.0, 2) else 0 end;
    tax_lines := tax_lines || jsonb_build_object('name', v_t ->> 'name', 'rate', v_rate, 'amount', v_food + v_svc, 'included', inclusive);
    tax_total := tax_total + v_food + v_svc;
    added := added + case when inclusive then v_svc else v_food + v_svc end;
  end loop;
end $$;

create or replace function public.tp_request_bill(
  p_session_id uuid, p_entry_id uuid, p_tip_pct int, p_split int, p_method text
) returns public.bills
language plpgsql set search_path = public, pg_temp as $$
declare
  v_rid   uuid;
  v_tid   uuid;
  v_b     public.bills;
  v_lines record;
  v_c     record;
  v_tip   int := greatest(0, least(30, coalesce(p_tip_pct, 0)));
begin
  if p_session_id is not null then
    select restaurant_id, table_id into v_rid, v_tid from table_sessions where id = p_session_id and closed_at is null;
  else
    select restaurant_id into v_rid from entries where id = p_entry_id and status = 'seated' and table_closed_at is null;
  end if;
  if v_rid is null then
    raise exception 'not_found';
  end if;
  if p_method not in ('cash', 'card', 'mada', 'apple_pay', 'google_pay', 'stc_pay', 'jazzcash', 'easypaisa', 'raast') then
    raise exception 'bad_method';
  end if;

  select * into v_lines from public.tp_bill_lines(p_session_id, p_entry_id);
  if v_lines.subtotal <= 0 then
    raise exception 'empty_bill';
  end if;
  select * into v_c from public.tp_bill_charges(v_rid, v_lines.subtotal, p_method, public.tp_is_takeaway(p_session_id));

  if p_session_id is not null then
    select * into v_b from bills where session_id = p_session_id for update;
  else
    select * into v_b from bills where entry_id = p_entry_id and session_id is null for update;
  end if;
  if found and v_b.status = 'paid' then
    raise exception 'bill_paid';
  end if;

  if found then
    update bills set
      subtotal = v_lines.subtotal,
      tip_pct = v_tip,
      tip_amount = round(v_lines.subtotal * v_tip / 100.0, 2),
      service_pct = v_c.service_pct, service_amount = v_c.service_amount,
      tax_lines = v_c.tax_lines, tax_total = v_c.tax_total, tax_inclusive = v_c.inclusive,
      total = v_lines.subtotal + v_c.added + round(v_lines.subtotal * v_tip / 100.0, 2),
      split_ways = greatest(1, least(20, coalesce(p_split, 1))),
      method = p_method,
      lines = v_lines.lines,
      requested_at = now()
    where id = v_b.id
    returning * into v_b;
  else
    insert into bills (restaurant_id, session_id, entry_id, table_id, subtotal, tip_pct, tip_amount,
                       service_pct, service_amount, tax_lines, tax_total, tax_inclusive, total, split_ways, method, lines, requested_at)
    values (
      v_rid, p_session_id, case when p_session_id is null then p_entry_id else (select entry_id from table_sessions where id = p_session_id) end, v_tid,
      v_lines.subtotal, v_tip, round(v_lines.subtotal * v_tip / 100.0, 2),
      v_c.service_pct, v_c.service_amount, v_c.tax_lines, v_c.tax_total, v_c.inclusive,
      v_lines.subtotal + v_c.added + round(v_lines.subtotal * v_tip / 100.0, 2),
      greatest(1, least(20, coalesce(p_split, 1))),
      p_method, v_lines.lines, now()
    )
    returning * into v_b;
  end if;

  -- Tell the floor (one open bill call per table).
  if p_session_id is not null then
    insert into service_alerts (restaurant_id, table_id, session_id, alert_type)
    values (v_rid, v_tid, p_session_id, 'bill')
    on conflict (session_id, alert_type) where status <> 'resolved' do nothing;
  end if;
  return v_b;
end $$;

create or replace function public.tp_mark_paid(p_restaurant_id uuid, p_session_id uuid, p_entry_id uuid, p_method text)
returns public.bills
language plpgsql set search_path = public, pg_temp as $$
declare
  v_b     public.bills;
  v_lines record;
  v_no    int;
  v_tid   uuid;
  v_c     record;
  v_m     text;
begin
  if p_session_id is not null then
    select table_id into v_tid from table_sessions where id = p_session_id and restaurant_id = p_restaurant_id;
    if not found then raise exception 'not_found'; end if;
    select * into v_b from bills where session_id = p_session_id for update;
  else
    perform 1 from entries where id = p_entry_id and restaurant_id = p_restaurant_id;
    if not found then raise exception 'not_found'; end if;
    select * into v_b from bills where entry_id = p_entry_id and session_id is null for update;
  end if;
  if found and v_b.status = 'paid' then
    return v_b;                                   -- already paid: nothing changes
  end if;
  if p_method is not null and p_method not in ('cash', 'card', 'mada', 'apple_pay', 'google_pay', 'stc_pay', 'jazzcash', 'easypaisa', 'raast') then
    raise exception 'bad_method';
  end if;

  select * into v_lines from public.tp_bill_lines(p_session_id, p_entry_id);
  if v_lines.subtotal <= 0 then
    raise exception 'empty_bill';
  end if;
  v_m := coalesce(p_method, v_b.method, 'cash');
  select * into v_c from public.tp_bill_charges(p_restaurant_id, v_lines.subtotal, v_m, public.tp_is_takeaway(p_session_id));

  update restaurants set next_receipt = next_receipt + 1 where id = p_restaurant_id returning next_receipt - 1 into v_no;

  if v_b.id is not null then
    update bills set
      status = 'paid', paid_at = now(), receipt_no = v_no, lines = v_lines.lines,
      subtotal = v_lines.subtotal,
      tip_amount = round(v_lines.subtotal * tip_pct / 100.0, 2),
      service_pct = v_c.service_pct, service_amount = v_c.service_amount,
      tax_lines = v_c.tax_lines, tax_total = v_c.tax_total, tax_inclusive = v_c.inclusive,
      total = v_lines.subtotal + v_c.added + round(v_lines.subtotal * tip_pct / 100.0, 2),
      method = v_m
    where id = v_b.id
    returning * into v_b;
  else
    insert into bills (restaurant_id, session_id, entry_id, table_id, status, subtotal,
                       service_pct, service_amount, tax_lines, tax_total, tax_inclusive, total, method, lines, receipt_no, paid_at)
    values (p_restaurant_id, p_session_id,
            case when p_session_id is null then p_entry_id else (select entry_id from table_sessions where id = p_session_id) end,
            v_tid, 'paid', v_lines.subtotal,
            v_c.service_pct, v_c.service_amount, v_c.tax_lines, v_c.tax_total, v_c.inclusive,
            v_lines.subtotal + v_c.added, v_m, v_lines.lines, v_no, now())
    returning * into v_b;
  end if;

  -- Rounds still waiting for approval can't join a paid bill.
  update orders set status = 'cancelled'
   where status = 'submitted'
     and ((p_session_id is not null and session_id = p_session_id)
       or (p_session_id is null and entry_id = p_entry_id and session_id is null));

  if p_session_id is not null then
    update service_alerts set status = 'resolved', resolved_at = now()
     where session_id = p_session_id and alert_type = 'bill' and status <> 'resolved';
  end if;
  return v_b;
end $$;

/*
 * An order taken by staff. Goes straight to the kitchen (accepted). Prices come from the menu.
 *   p_target 'takeaway': starts a new takeaway (p_name optional) with today's next number
 *   p_target 'session' : adds to an open takeaway or table session (p_id = session id)
 *   p_target 'table'   : orders for a table (p_id = table id), opening it first if nobody is there
 * Errors: not_found, table_closed, too_many_rounds, bill_paid, empty, too_many, item_unavailable, invalid
 */
create or replace function public.tp_counter_order(
  p_restaurant_id uuid, p_target text, p_id uuid, p_name text, p_items jsonb, p_note text
) returns public.orders
language plpgsql set search_path = public, pg_temp as $$
declare
  v_s       public.table_sessions;
  v_o       public.orders;
  v_p       record;
  v_round   int;
  v_day     date;
  v_no      int;
  v_country text;
begin
  select country into v_country from restaurants where id = p_restaurant_id;
  if not found then raise exception 'not_found'; end if;
  -- Price the cart first, so a bad cart never leaves an empty takeaway or an opened table behind.
  select * into v_p from public.tp_price_lines(p_restaurant_id, p_items);

  if p_target = 'takeaway' then
    v_day := ((now() at time zone 'utc') + make_interval(mins => public.tp_offset_min(v_country) - 240))::date;
    update restaurants
       set takeaway_seq = case when takeaway_day = v_day then takeaway_seq + 1 else 1 end, takeaway_day = v_day
     where id = p_restaurant_id
    returning takeaway_seq into v_no;
    insert into table_sessions (restaurant_id, table_id, opened_by, kind, takeaway_no, customer_name)
    values (p_restaurant_id, null, 'staff', 'takeaway', v_no, left(btrim(coalesce(p_name, '')), 40))
    returning * into v_s;
  elsif p_target = 'session' then
    select * into v_s from table_sessions where id = p_id and restaurant_id = p_restaurant_id and closed_at is null for update;
    if not found then raise exception 'table_closed'; end if;
  elsif p_target = 'table' then
    perform 1 from restaurant_tables where id = p_id and restaurant_id = p_restaurant_id;
    if not found then raise exception 'not_found'; end if;
    select * into v_s from table_sessions where table_id = p_id and closed_at is null for update;
    if not found then
      insert into table_sessions (restaurant_id, table_id, opened_by) values (p_restaurant_id, p_id, 'staff') returning * into v_s;
    end if;
  else
    raise exception 'invalid';
  end if;

  select coalesce(max(round), 0) into v_round from orders where session_id = v_s.id and kind = 'table';
  if v_round >= 30 then raise exception 'too_many_rounds'; end if;
  insert into orders (restaurant_id, entry_id, session_id, table_id, kind, round, status, items, total, note, accepted_at, placed_by)
  values (p_restaurant_id, v_s.entry_id, v_s.id, v_s.table_id, 'table', v_round + 1, 'accepted', v_p.lines, v_p.total,
          left(coalesce(p_note, ''), 200), now(), 'staff')
  returning * into v_o;
  return v_o;
end $$;

revoke all on function public.tp_is_takeaway(uuid) from public, anon, authenticated;
revoke all on function public.tp_bill_kind() from public, anon, authenticated;
revoke all on function public.tp_bill_charges(uuid, numeric, text, boolean) from public, anon, authenticated;
revoke all on function public.tp_counter_order(uuid, text, uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.tp_is_takeaway(uuid) to service_role;
grant execute on function public.tp_bill_charges(uuid, numeric, text, boolean) to service_role;
grant execute on function public.tp_counter_order(uuid, text, uuid, text, jsonb, text) to service_role;
