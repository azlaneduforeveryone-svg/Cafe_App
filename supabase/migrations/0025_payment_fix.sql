-- Phase 10c fix: tp_record_payment read auth.users directly, but on this project the server
-- key (service_role) has no SELECT on auth.users, so EVERY payment record failed with
-- "permission denied for table users": manual payments, payment requests, and the Safepay
-- webhook. The owner's email now comes from a tiny SECURITY DEFINER helper that returns only
-- that one email; tp_record_payment is otherwise unchanged.

create or replace function public.tp_owner_email(p_restaurant_id uuid) returns text
language sql stable security definer set search_path = public, auth, pg_temp as $$
  select u.email::text
    from public.staff s join auth.users u on u.id = s.user_id
   where s.restaurant_id = p_restaurant_id and s.role = 'owner'
   order by s.created_at
   limit 1;
$$;
revoke execute on function public.tp_owner_email(uuid) from public, anon, authenticated;
grant execute on function public.tp_owner_email(uuid) to service_role;

create or replace function public.tp_record_payment(
  p_subscription_id uuid,
  p_txn_id          text,
  p_total           numeric,
  p_currency        text,
  p_period_start    timestamptz,
  p_period_end      timestamptz,
  p_method          text,
  p_description     text,
  p_tax_rate        numeric,
  p_tax_label       text,
  p_seller          jsonb,
  p_grace_days      int default 3,
  p_note            text default ''
) returns public.invoices
language plpgsql set search_path = public, pg_temp as $$
declare
  v_inv   public.invoices;
  v_sub   public.subscriptions;
  v_r     public.restaurants;
  v_year  int := extract(year from now() at time zone 'utc')::int;
  v_no    int;
  v_net   numeric(12, 2);
  v_email text;
begin
  if p_txn_id is null or length(p_txn_id) = 0 then
    raise exception 'missing_txn';
  end if;
  if p_total is null or p_total < 0 or p_period_end <= p_period_start then
    raise exception 'bad_amount_or_period';
  end if;

  select * into v_inv from invoices where provider_txn_id = p_txn_id;
  if found then
    return v_inv;                                   -- already recorded (webhook retry)
  end if;

  select * into v_sub from subscriptions where id = p_subscription_id for update;
  if not found then
    raise exception 'subscription_not_found';
  end if;
  select * into v_r from restaurants where id = v_sub.restaurant_id for update;

  v_email := public.tp_owner_email(v_r.id);

  insert into invoice_counters (year, last_no) values (v_year, 1)
  on conflict (year) do update set last_no = invoice_counters.last_no + 1
  returning last_no into v_no;

  -- Prices are tax-inclusive: split the total into net + tax.
  v_net := round(p_total / (1 + coalesce(p_tax_rate, 0) / 100), 2);

  insert into invoices (
    restaurant_id, subscription_id, number, period_start, period_end, description,
    currency, total, tax_rate, tax_label, net_amount, tax_amount, method, provider_txn_id,
    buyer, seller, note
  ) values (
    v_r.id, v_sub.id, 'TP-' || v_year || '-' || lpad(v_no::text, 5, '0'), p_period_start, p_period_end, p_description,
    p_currency, p_total, coalesce(p_tax_rate, 0), coalesce(p_tax_label, ''), v_net, p_total - v_net, p_method, p_txn_id,
    jsonb_build_object('name', v_r.name, 'slug', v_r.slug, 'country', v_r.country,
                       'email', coalesce(nullif(v_sub.customer_email, ''), v_email, '')),
    coalesce(p_seller, '{}'::jsonb), coalesce(p_note, '')
  ) returning * into v_inv;

  update subscriptions
     set status = 'active', current_period_end = p_period_end, updated_at = now()
   where id = v_sub.id;

  update restaurants
     set pro_until = greatest(coalesce(pro_until, now()), p_period_end + make_interval(days => greatest(p_grace_days, 0)))
   where id = v_r.id;

  return v_inv;
end;
$$;

revoke execute on function public.tp_record_payment(uuid, text, numeric, text, timestamptz, timestamptz, text, text, numeric, text, jsonb, int, text) from public, anon, authenticated;
grant execute on function public.tp_record_payment(uuid, text, numeric, text, timestamptz, timestamptz, text, text, numeric, text, jsonb, int, text) to service_role;
