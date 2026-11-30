-- Phase 11a: taxes and service charge on restaurant bills.
-- Each restaurant chooses whether menu prices already include tax, an optional service charge,
-- and up to 4 taxes, each with a cash rate and a card/digital rate and whether it also applies to
-- the service charge. No rates are built in: they change with each provincial or national budget.
--
-- Prices exclusive:  service = food x s%;  each tax = (food [+ service]) x rate;  added on top.
-- Prices inclusive:  net food = food / (1 + sum of rates);  each tax inside the food price is
--                    net x rate (shown, not added);  service = net x s%;  tax on service is added.
-- The tip is worked out on the food amount and is never taxed. The app shows a live preview with
-- the same rules (lib/billMath.ts); the amounts saved on the bill always come from here.

alter table public.restaurants add column if not exists tax_inclusive boolean not null default false;
alter table public.restaurants add column if not exists service_charge_pct numeric(5, 2) not null default 0;
alter table public.restaurants add column if not exists bill_taxes jsonb not null default '[]'::jsonb;
do $$ begin
  alter table public.restaurants add constraint restaurants_service_pct_chk check (service_charge_pct between 0 and 30);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.restaurants add constraint restaurants_bill_taxes_chk check (jsonb_typeof(bill_taxes) = 'array' and jsonb_array_length(bill_taxes) <= 4);
exception when duplicate_object then null; end $$;

alter table public.bills add column if not exists service_pct numeric(5, 2) not null default 0;
alter table public.bills add column if not exists service_amount numeric(12, 2) not null default 0;
alter table public.bills add column if not exists tax_lines jsonb not null default '[]'::jsonb;
alter table public.bills add column if not exists tax_total numeric(12, 2) not null default 0;
alter table public.bills add column if not exists tax_inclusive boolean not null default false;

/*
 * Service charge and taxes for a food amount and a payment method.
 * tax_lines: [{ "name", "rate", "amount", "included" }]  (amount = whole tax for that line)
 * added: what goes on top of the food amount (service + taxes not already inside the prices).
 */
create or replace function public.tp_bill_charges(
  p_restaurant_id uuid, p_subtotal numeric, p_method text,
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
  service_pct := coalesce(v_r.service_charge_pct, 0);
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
revoke execute on function public.tp_bill_charges(uuid, numeric, text) from public, anon, authenticated;
grant execute on function public.tp_bill_charges(uuid, numeric, text) to service_role;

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
  select * into v_c from public.tp_bill_charges(v_rid, v_lines.subtotal, p_method);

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
  select * into v_c from public.tp_bill_charges(p_restaurant_id, v_lines.subtotal, v_m);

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
