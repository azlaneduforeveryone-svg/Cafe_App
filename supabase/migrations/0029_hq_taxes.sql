-- Phase 11b: Table & Bell's own tax setup in HQ, linked to the books.
--   hq_tax_codes  each tax with its rate and the account it posts to.
--     kind 'sales'      charged on Table & Bell invoices (one default per country), or paid on
--                        purchases and recoverable (input tax) when chosen on an expense.
--     kind 'withholding' income tax a client deducts from what it pays us (an asset: tax already
--                        paid), or tax we deduct from a supplier and must pay over (a liability).
-- Invoices remember which tax code they used. No rates are seeded: they change with budgets.

create table if not exists public.hq_tax_codes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 2 and 60),
  kind        text not null check (kind in ('sales', 'withholding')),
  rate        numeric(6, 3) not null check (rate >= 0 and rate < 100),
  country     text check (country in ('PK', 'SA')),
  account_id  uuid not null references public.acc_accounts (id) on delete restrict,
  is_default  boolean not null default false,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
-- One default sales tax per country (applied to new Table & Bell invoices for that country).
create unique index if not exists hq_tax_codes_default_uq on public.hq_tax_codes (country) where is_default and active and kind = 'sales';

alter table public.invoices add column if not exists tax_code_id uuid references public.hq_tax_codes (id) on delete restrict;

-- Accounts the tax codes post to (the existing 2100 Sales tax payable stays the output tax account).
insert into public.acc_accounts (code, name, type, role) values
  ('1300', 'Input sales tax recoverable', 'asset', 'input_tax'),
  ('1310', 'Income tax deducted at source', 'asset', 'wht_suffered'),
  ('2110', 'Withholding tax payable', 'liability', 'wht_payable')
on conflict (code) do nothing;

alter table public.hq_tax_codes enable row level security;
revoke all on public.hq_tax_codes from anon, authenticated;
grant select, insert, update on public.hq_tax_codes to service_role;

-- Expenses can carry recoverable input tax and tax withheld from the supplier.
alter table public.acc_expenses add column if not exists tax_code_id uuid references public.hq_tax_codes (id) on delete restrict;
alter table public.acc_expenses add column if not exists tax_amount numeric(14, 2) not null default 0 check (tax_amount >= 0);
alter table public.acc_expenses add column if not exists wht_code_id uuid references public.hq_tax_codes (id) on delete restrict;
alter table public.acc_expenses add column if not exists wht_amount numeric(14, 2) not null default 0 check (wht_amount >= 0);
