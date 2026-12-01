-- Phase 12a.1: receipt copies. Staff can find any paid bill and print it again.
-- Every print is counted, so a second print says "COPY" and the activity log shows who reprinted
-- (reprinting receipts is a classic way to hide cash taken from the till).
-- The restaurant's tax registration number (NTN / STRN / VAT no.) is printed on each receipt.
-- Run after 0030. Safe to re-run.

alter table public.bills add column if not exists print_count int not null default 0;
alter table public.restaurants add column if not exists tax_reg_no text not null default '';
do $$ begin
  alter table public.restaurants add constraint restaurants_tax_reg_chk check (char_length(tax_reg_no) <= 40);
exception when duplicate_object then null; end $$;

-- Counts one print of a paid bill and returns the new count (1 = the original, 2+ = copies).
create or replace function public.tp_receipt_printed(p_restaurant_id uuid, p_bill_id uuid) returns int
language sql set search_path = public, pg_temp as $$
  update bills set print_count = print_count + 1
   where id = p_bill_id and restaurant_id = p_restaurant_id and status = 'paid'
  returning print_count;
$$;
revoke all on function public.tp_receipt_printed(uuid, uuid) from public, anon, authenticated;
grant execute on function public.tp_receipt_printed(uuid, uuid) to service_role;
