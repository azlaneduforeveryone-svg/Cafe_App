-- Phase 12b fix: exact taxable value on the tax report.
-- Each tax line on a bill now records the value it was charged on ("base"). Before, the report worked
-- the taxable value back from the rounded tax, which can be a cent out per bill and drift over a month.
-- Run after 0033. Safe to re-run.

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
    -- base: the value this tax was charged on, before tax (food, plus service when the tax applies to it).
    tax_lines := tax_lines || jsonb_build_object('name', v_t ->> 'name', 'rate', v_rate, 'amount', v_food + v_svc, 'included', inclusive,
      'base', round(v_net, 2) + case when coalesce((v_t ->> 'onService')::boolean, false) then service_amount else 0 end);
    tax_total := tax_total + v_food + v_svc;
    added := added + case when inclusive then v_svc else v_food + v_svc end;
  end loop;
end $$;

create or replace function public.tp_sales_report(p_restaurant_id uuid, p_from date, p_to date, p_offset_min int)
returns jsonb
language sql stable set search_path = public, pg_temp as $$
  with b as (
    select bl.*,
           ((bl.paid_at at time zone 'utc') + make_interval(mins => p_offset_min - 240))::date as d,
           (bl.total - bl.tip_amount - bl.tax_total) as net
      from bills bl
     where bl.restaurant_id = p_restaurant_id and bl.status = 'paid'
       and bl.paid_at >= ((p_from::timestamp - make_interval(mins => p_offset_min - 240)) at time zone 'utc')
       and bl.paid_at <  (((p_to + 1)::timestamp - make_interval(mins => p_offset_min - 240)) at time zone 'utc')
  ), t as (
    select x->>'name' as name, (x->>'rate')::numeric as rate, (b.method = 'cash') as cash,
           (x->>'amount')::numeric as amount,
           -- Taxable value: saved on the line since 0034; for older bills with one tax and no service
           -- it is the bill's net; otherwise worked back from the tax (may be a cent out).
           case when x ? 'base' then (x->>'base')::numeric
                when jsonb_array_length(b.tax_lines) = 1 and b.service_amount = 0 then b.net
                when (x->>'rate')::numeric > 0 then round((x->>'amount')::numeric * 100 / (x->>'rate')::numeric, 2)
                else 0 end as taxable
      from b, jsonb_array_elements(b.tax_lines) x
  )
  select jsonb_build_object(
    'totals', (select jsonb_build_object(
        'bills', count(*), 'net', coalesce(sum(net), 0), 'service', coalesce(sum(service_amount), 0),
        'tax', coalesce(sum(tax_total), 0), 'tips', coalesce(sum(tip_amount), 0), 'total', coalesce(sum(total), 0)) from b),
    'methods', coalesce((select jsonb_agg(m order by m->>'method') from (
        select jsonb_build_object('method', method, 'bills', count(*), 'total', sum(total), 'tips', sum(tip_amount)) as m
          from b group by method) q), '[]'::jsonb),
    'kinds', coalesce((select jsonb_agg(k order by k->>'kind') from (
        select jsonb_build_object('kind', service_kind, 'bills', count(*), 'net', sum(net), 'service', sum(service_amount),
                                  'tax', sum(tax_total), 'tips', sum(tip_amount), 'total', sum(total)) as k
          from b group by service_kind) q), '[]'::jsonb),
    'taxes', coalesce((select jsonb_agg(x order by x->>'name', (x->>'rate')::numeric) from (
        select jsonb_build_object('name', name, 'rate', rate, 'cash', cash, 'amount', sum(amount),
                                  'taxable', sum(taxable)) as x
          from t group by name, rate, cash) q), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(dd order by dd->>'d') from (
        select jsonb_build_object('d', d, 'bills', count(*), 'net', sum(net), 'service', sum(service_amount), 'tax', sum(tax_total),
                                  'tips', sum(tip_amount), 'total', sum(total),
                                  'cash', sum(total) filter (where method = 'cash'),
                                  'other', sum(total) filter (where method <> 'cash')) as dd
          from b group by d) q), '[]'::jsonb)
  );
$$;
