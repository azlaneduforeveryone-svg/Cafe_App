-- Phase 10d fix: deleting a login that had posted a journal failed, because the foreign key
-- tried to set acc_journals.created_by to null and the books refuse any update. The creator
-- id is now a plain recorded value (like hq_audit.actor_id): it stays on the journal for good,
-- and the HQ audit log keeps the person's email.
alter table public.acc_journals drop constraint if exists acc_journals_created_by_fkey;
