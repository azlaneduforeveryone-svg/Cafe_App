-- Phase 10d: Table & Bell's own books, double entry, in PKR (the business is in Pakistan).
-- Financial year 1 July to 30 June. Foreign currency (SAR) is converted at a rate typed for
-- each posting. Journals and their lines can never be edited or deleted: a mistake is fixed
-- by posting a reversal. Nothing can be posted on or before the lock date.
-- Everything is reached only from the server (service role), like the rest of the app.

create table if not exists public.acc_accounts (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[0-9]{3,6}$'),
  name        text not null check (length(name) between 2 and 80),
  type        text not null check (type in ('asset', 'liability', 'equity', 'income', 'expense')),
  role        text unique,            -- system role used by automatic postings (bank, revenue, ...)
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.acc_settings (
  id           int primary key default 1 check (id = 1),
  locked_until date,                  -- nothing dated on or before this can be posted
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null
);
insert into public.acc_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.acc_journals (
  id          uuid primary key default gen_random_uuid(),
  number      text not null unique,
  date        date not null,
  memo        text not null check (length(memo) between 1 and 300),
  source      text not null check (source in ('manual', 'invoice', 'credit_note', 'expense', 'reversal')),
  source_id   uuid,
  currency    text not null default 'PKR' check (currency ~ '^[A-Z]{3}$'),
  fx_rate     numeric(14, 6) not null default 1 check (fx_rate > 0),
  reverses    uuid references public.acc_journals (id) on delete restrict,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
-- One automatic posting per document, and one reversal per journal.
create unique index if not exists acc_journals_source_uq on public.acc_journals (source, source_id) where source in ('invoice', 'credit_note', 'expense');
create unique index if not exists acc_journals_reverses_uq on public.acc_journals (reverses) where reverses is not null;
create index if not exists acc_journals_date_idx on public.acc_journals (date desc);

create table if not exists public.acc_lines (
  id           bigserial primary key,
  journal_id   uuid not null references public.acc_journals (id) on delete restrict,
  account_id   uuid not null references public.acc_accounts (id) on delete restrict,
  debit        numeric(14, 2) not null default 0 check (debit >= 0),
  credit       numeric(14, 2) not null default 0 check (credit >= 0),
  fc_amount    numeric(14, 2),        -- the same line in the journal's own currency (signed: + debit, - credit)
  description  text not null default '',
  check ((debit = 0) <> (credit = 0))
);
create index if not exists acc_lines_account_idx on public.acc_lines (account_id);
create index if not exists acc_lines_journal_idx on public.acc_lines (journal_id);

create table if not exists public.acc_expenses (
  id            uuid primary key default gen_random_uuid(),
  date          date not null,
  vendor        text not null check (length(vendor) between 1 and 120),
  description   text not null default '',
  account_id    uuid not null references public.acc_accounts (id) on delete restrict,
  paid_from_id  uuid not null references public.acc_accounts (id) on delete restrict,
  amount        numeric(14, 2) not null check (amount > 0),
  currency      text not null check (currency ~ '^[A-Z]{3}$'),
  fx_rate       numeric(14, 6) not null check (fx_rate > 0),
  receipt_path  text,
  journal_id    uuid references public.acc_journals (id) on delete restrict,
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists acc_expenses_date_idx on public.acc_expenses (date desc);

-- Append-only books.
create or replace function public.tp_acc_lock() returns trigger language plpgsql as $$
begin
  raise exception 'books_are_append_only';
end $$;
drop trigger if exists acc_journals_no_change on public.acc_journals;
create trigger acc_journals_no_change before update or delete on public.acc_journals for each row execute function public.tp_acc_lock();
drop trigger if exists acc_lines_no_change on public.acc_lines;
create trigger acc_lines_no_change before update or delete on public.acc_lines for each row execute function public.tp_acc_lock();
drop trigger if exists acc_journals_no_truncate on public.acc_journals;
create trigger acc_journals_no_truncate before truncate on public.acc_journals for each statement execute function public.tp_acc_lock();
drop trigger if exists acc_lines_no_truncate on public.acc_lines;
create trigger acc_lines_no_truncate before truncate on public.acc_lines for each statement execute function public.tp_acc_lock();

/*
 * Posts one balanced journal. p_lines: [{ "account_id", "debit", "credit", "fc_amount", "description" }]
 * with debit/credit already in PKR. Refuses: unbalanced, zero, inactive account, a date on or
 * before the lock, a document already posted, a journal already reversed.
 */
create or replace function public.tp_acc_post(
  p_date date, p_memo text, p_source text, p_source_id uuid, p_currency text, p_fx numeric,
  p_lines jsonb, p_actor uuid, p_reverses uuid default null
) returns uuid
language plpgsql set search_path = public, pg_temp as $$
declare
  v_lock date;
  v_id   uuid;
  v_dr   numeric(14, 2) := 0;
  v_cr   numeric(14, 2) := 0;
  v_l    jsonb;
  v_n    int := 0;
begin
  select locked_until into v_lock from acc_settings where id = 1 for share;
  if v_lock is not null and p_date <= v_lock then raise exception 'period_locked'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 2 then raise exception 'two_lines_needed'; end if;

  for v_l in select * from jsonb_array_elements(p_lines) loop
    if not exists (select 1 from acc_accounts where id = (v_l ->> 'account_id')::uuid and active) then
      raise exception 'bad_account';
    end if;
    v_dr := v_dr + coalesce((v_l ->> 'debit')::numeric, 0);
    v_cr := v_cr + coalesce((v_l ->> 'credit')::numeric, 0);
  end loop;
  if v_dr <= 0 or v_dr <> v_cr then raise exception 'not_balanced'; end if;

  insert into acc_journals (number, date, memo, source, source_id, currency, fx_rate, reverses, created_by)
  values (tp_next_doc_no('JV'), p_date, left(trim(p_memo), 300), p_source, p_source_id, p_currency, p_fx, p_reverses, p_actor)
  returning id into v_id;

  for v_l in select * from jsonb_array_elements(p_lines) loop
    insert into acc_lines (journal_id, account_id, debit, credit, fc_amount, description)
    values (v_id, (v_l ->> 'account_id')::uuid, coalesce((v_l ->> 'debit')::numeric, 0), coalesce((v_l ->> 'credit')::numeric, 0),
            nullif(v_l ->> 'fc_amount', '')::numeric, left(coalesce(v_l ->> 'description', ''), 200));
    v_n := v_n + 1;
  end loop;
  return v_id;
end $$;

-- Starting chart of accounts (codes can be added to later; system roles drive automatic postings).
insert into public.acc_accounts (code, name, type, role) values
  ('1000', 'Cash in hand', 'asset', 'cash'),
  ('1010', 'Bank account', 'asset', 'bank'),
  ('1020', 'Safepay clearing', 'asset', 'card_clearing'),
  ('1100', 'Accounts receivable', 'asset', 'receivable'),
  ('1500', 'Computer equipment', 'asset', null),
  ('2000', 'Accounts payable', 'liability', 'payable'),
  ('2100', 'Sales tax payable', 'liability', 'tax_payable'),
  ('3000', 'Owner''s capital', 'equity', 'capital'),
  ('3100', 'Owner''s drawings', 'equity', 'drawings'),
  ('4000', 'Subscription revenue', 'income', 'revenue'),
  ('4900', 'Other income', 'income', null),
  ('5000', 'Payment processing fees', 'expense', null),
  ('6000', 'Hosting and software', 'expense', null),
  ('6010', 'Email, domain and phone', 'expense', null),
  ('6100', 'Marketing', 'expense', null),
  ('6200', 'Professional fees', 'expense', null),
  ('6300', 'Bank charges', 'expense', null),
  ('6400', 'Salaries and contractors', 'expense', null),
  ('6900', 'Exchange differences', 'expense', 'fx'),
  ('6990', 'Other expenses', 'expense', null)
on conflict (code) do nothing;

-- Receipts: private storage, read only through short-lived signed links made by the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hq-receipts', 'hq-receipts', false, 3145728, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 3145728, allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

alter table public.acc_accounts enable row level security;
alter table public.acc_settings enable row level security;
alter table public.acc_journals enable row level security;
alter table public.acc_lines    enable row level security;
alter table public.acc_expenses enable row level security;
revoke all on public.acc_accounts, public.acc_settings, public.acc_journals, public.acc_lines, public.acc_expenses from anon, authenticated;
grant select, insert, update on public.acc_accounts, public.acc_settings, public.acc_expenses to service_role;
-- delete on expenses only so the app can undo an expense whose posting failed (never used on posted ones).
grant delete on public.acc_expenses to service_role;
grant select, insert on public.acc_journals, public.acc_lines to service_role;
grant usage, select on sequence public.acc_lines_id_seq to service_role;
revoke execute on function public.tp_acc_post(date, text, text, uuid, text, numeric, jsonb, uuid, uuid) from public, anon, authenticated;
grant execute on function public.tp_acc_post(date, text, text, uuid, text, numeric, jsonb, uuid, uuid) to service_role;
