-- Phase 12b: sales and tax collected, built from paid bills (the money actually taken).
-- Unlike tp_report (which counts approved orders linked to waitlist tickets), this covers every
-- paid bill: dine-in, takeaway, counter and QR orders alike. Days are business days (4:00 AM local).
-- net = total - tip - tax: what the restaurant earned before tax, service charge included.
-- Run after 0031. Safe to re-run.

create index if not exists bills_paid_idx on public.bills (restaurant_id, paid_at) where status = 'paid';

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
           (x->>'amount')::numeric as amount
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
                                  'taxable', case when rate > 0 then round(sum(amount) * 100 / rate, 2) else 0 end) as x
          from t group by name, rate, cash) q), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(dd order by dd->>'d') from (
        select jsonb_build_object('d', d, 'bills', count(*), 'net', sum(net), 'service', sum(service_amount), 'tax', sum(tax_total),
                                  'tips', sum(tip_amount), 'total', sum(total),
                                  'cash', sum(total) filter (where method = 'cash'),
                                  'other', sum(total) filter (where method <> 'cash')) as dd
          from b group by d) q), '[]'::jsonb)
  );
$$;
revoke all on function public.tp_sales_report(uuid, date, date, int) from public, anon, authenticated;
grant execute on function public.tp_sales_report(uuid, date, date, int) to service_role;
