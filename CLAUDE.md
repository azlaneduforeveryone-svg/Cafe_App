# Table & Bell (tablepulse-app): rules for Claude

Read AGENTS.md too (Next.js 16 has breaking changes; check node_modules/next/dist/docs before writing Next.js code).

## Stack
- Next.js 16 (App Router), TypeScript, Supabase (Frankfurt), Vercel. Production: tableandbell.com.
- Migrations live in supabase/migrations, numbered. Latest applied: 0037_ui_theme.sql (0038 drops it again; run 0038 only after the no-theme code is in production).
- HQ back office lives in app/hq/(console)/; gates are requireHq / hqActor in lib/hq.ts. Every HQ page needs aal2 (2FA).

## Hard rules
- Never print, paste, log or commit secret values. Never commit .env.local, .env.local.tokyo-backup, any .env* file or *.private.sql.
- Never change the owner login's (HQ_OWNER_EMAIL) password, 2FA or sessions. Use separate test logins only.
- Test data only. Name test records with "TEST" or "QA" so the pre-launch clean-up can find them.
- Don't publish where the data is stored (no region in public pages or docs).
- No public mention of the Qalandari name or photos.
- Do not refactor. Change only what the task needs; report failures rather than working around them.
- `git add` named files only, never `git add -A` or `git add .`.
- No em dashes or en dashes in user-facing text.

## Accounting rules (HQ finance)
- Journals and audit rows are append-only. Never edit or delete them; correct with a new journal or a reversal.
- Issued documents (TP invoices, PR, CN, JV) are immutable.
- Sales tax on invoices posts to the tax code's account (2100); input tax on expenses always posts to 1300 (role input_tax).
- WHT deducted by a client: 1310. WHT we withhold from a supplier: 2110.
- Books in PKR, financial year 1 July to 30 June.

## Before every commit
npx tsc --noEmit, npm run lint, npm run build must all pass. (`npx next lint` no longer exists in Next.js 16.)

## Branches: preview first, never straight to main
- All new work is committed and pushed to the `preview` branch, never to `main`. Vercel builds it as a Preview deployment.
- Report the Preview deployment URL and wait. Only merge `preview` into `main` (production) when Azlan says so in chat.
- Preview and production share the same Supabase database. A migration run for a preview test changes live data, so
  migrations must work with the code already in production (add columns with defaults; never drop or rename in the same step).

### Pre-approved: OneDrive build lock
The project sits in a OneDrive folder, which sometimes locks build output. If `npm run build` fails with
`EPERM` (operation not permitted) on a path inside `.next`, you may delete the whole `.next` folder and run
the build once more without asking. `.next` is generated output only. This applies only to `.next`:
never delete anything else, and if the delete fails or the build fails again for any other reason, stop and report.

## Test records to remove before launch
Restaurant QA Phase10c Cafe; invoices TP-2026-00001 to 00005; PR-2026-00001, 00002; CN-2026-00001, 00002; journals JV-2026-00001 to 00011 plus the Phase 11b reclass and correction journals; test expenses (Vercel, TEST supplier, TEST supplier 2); TEST tax codes (switched off).
