-- Phase 10b: HQ can suspend a restaurant (abuse, fraud, a client's own request).
-- While suspended_at is set: staff screens show "account suspended", guest pages and the
-- kitchen display treat the restaurant as not found. Billing, invoices and data are kept.
alter table public.restaurants add column if not exists suspended_at timestamptz;
alter table public.restaurants add column if not exists suspended_reason text not null default '';
