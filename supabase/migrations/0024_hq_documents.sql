-- Phase 10c: HQ invoices. Two new documents next to the existing tax invoices (TP-YYYY-NNNNN):
--   payment_requests  PR-YYYY-NNNNN  "please pay" (proforma, not a tax invoice). When the money
--                                    arrives HQ marks it paid: that issues the real invoice through
--                                    tp_record_payment and extends Pro, exactly like a manual payment.
--   credit_notes      CN-YYYY-NNNNN  a refund or correction against one invoice. Credit notes on one
--                                    invoice can never add up to more than the invoice total.
-- Issued documents are never edited or deleted; a mistake is corrected with a credit note.

create table if not exists public.doc_counters (
  series  text not null,
  year    int  not null,
  last_no int  not null,
  primary key (series, year)
);

create or replace function public.tp_next_doc_no(p_series text) returns text
language plpgsql set search_path = public, pg_temp as $$
declare
  v_year int := extract(year from now() at time zone 'utc')::int;
  v_no   int;
begin
  insert into doc_counters (series, year, last_no) values (p_series, v_year, 1)
  on conflict (series, year) do update set last_no = doc_counters.last_no + 1
  returning last_no into v_no;
  return p_series || '-' || v_year || '-' || lpad(v_no::text, 5, '0');
end $$;

create table if not exists public.payment_requests (
  id            uuid primary key default gen_random_uuid(),
  number        text not null unique,
  restaurant_id uuid not null references public.restaurants (id) on delete restrict,
  issued_at     timestamptz not null default now(),
  due_at        timestamptz not null,
  months        int not null check (months between 1 and 24),
  amount        numeric(12, 2) not null check (amount > 0),
  currency      text not null check (currency ~ '^[A-Z]{3}$'),
  description   text not null,
  note          text not null default '',
  buyer         jsonb not null,
  seller        jsonb not null,
  status        text not null default 'open' check (status in ('open', 'paid', 'cancelled')),
  invoice_id    uuid references public.invoices (id) on delete restrict,
  paid_at       timestamptz,
  cancelled_at  timestamptz,
  created_by    uuid references auth.users (id) on delete set null
);
create index if not exists payment_requests_restaurant_idx on public.payment_requests (restaurant_id, issued_at desc);

create table if not exists public.credit_notes (
  id            uuid primary key default gen_random_uuid(),
  number        text not null unique,
  invoice_id    uuid not null references public.invoices (id) on delete restrict,
  restaurant_id uuid not null references public.restaurants (id) on delete restrict,
  issued_at     timestamptz not null default now(),
  currency      text not null,
  total         numeric(12, 2) not null check (total > 0),
  tax_rate      numeric(5, 2) not null default 0,
  tax_label     text not null default '',
  net_amount    numeric(12, 2) not null,
  tax_amount    numeric(12, 2) not null,
  reason        text not null check (length(reason) >= 3),
  ended_pro     boolean not null default false,
  buyer         jsonb not null,
  seller        jsonb not null,
  created_by    uuid references auth.users (id) on delete set null
);
create index if not exists credit_notes_invoice_idx on public.credit_notes (invoice_id);
create index if not exists credit_notes_restaurant_idx on public.credit_notes (restaurant_id, issued_at desc);

-- Issues a credit note, refusing anything over what is left to credit on the invoice.
-- p_end_pro: also end the restaurant's paid Pro time now (a refund for the whole service).
create or replace function public.tp_issue_credit_note(
  p_invoice_id uuid, p_total numeric, p_reason text, p_end_pro boolean, p_actor uuid
) returns public.credit_notes
language plpgsql set search_path = public, pg_temp as $$
declare
  v_inv     public.invoices;
  v_used    numeric(12, 2);
  v_net     numeric(12, 2);
  v_cn      public.credit_notes;
begin
  select * into v_inv from invoices where id = p_invoice_id for update;
  if not found then raise exception 'invoice_not_found'; end if;
  if v_inv.status <> 'paid' then raise exception 'invoice_not_paid'; end if;
  if p_total is null or p_total <= 0 then raise exception 'bad_amount'; end if;
  if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'reason'; end if;
  select coalesce(sum(total), 0) into v_used from credit_notes where invoice_id = v_inv.id;
  if v_used + p_total > v_inv.total then raise exception 'over_invoice_total'; end if;

  v_net := round(p_total / (1 + coalesce(v_inv.tax_rate, 0) / 100), 2);
  insert into credit_notes (number, invoice_id, restaurant_id, currency, total, tax_rate, tax_label,
                            net_amount, tax_amount, reason, ended_pro, buyer, seller, created_by)
  values (tp_next_doc_no('CN'), v_inv.id, v_inv.restaurant_id, v_inv.currency, p_total, v_inv.tax_rate,
          v_inv.tax_label, v_net, p_total - v_net, trim(p_reason), coalesce(p_end_pro, false),
          v_inv.buyer, v_inv.seller, p_actor)
  returning * into v_cn;

  if coalesce(p_end_pro, false) then
    update restaurants set pro_until = now() where id = v_inv.restaurant_id and pro_until > now();
  end if;
  return v_cn;
end $$;

alter table public.doc_counters     enable row level security;
alter table public.payment_requests enable row level security;
alter table public.credit_notes     enable row level security;
revoke all on public.doc_counters, public.payment_requests, public.credit_notes from anon, authenticated;
grant select, insert, update on public.doc_counters, public.payment_requests to service_role;
grant select, insert on public.credit_notes to service_role;
revoke execute on function public.tp_next_doc_no(text) from public, anon, authenticated;
revoke execute on function public.tp_issue_credit_note(uuid, numeric, text, boolean, uuid) from public, anon, authenticated;
grant execute on function public.tp_next_doc_no(text) to service_role;
grant execute on function public.tp_issue_credit_note(uuid, numeric, text, boolean, uuid) to service_role;
