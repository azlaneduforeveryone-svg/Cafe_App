-- Phase 10a fix: the server key (service_role) needs table rights on the HQ tables.
-- New tables on this project don't get them by default (same as 0001). anon and
-- authenticated still get nothing; the audit log stays append-only through its trigger.
grant select, insert, update on public.hq_staff to service_role;
grant select, insert on public.hq_audit to service_role;
grant usage, select on sequence public.hq_audit_id_seq to service_role;
