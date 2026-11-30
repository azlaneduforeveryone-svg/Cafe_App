import "server-only";
import { randomUUID } from "node:crypto";
import { adminClient } from "./supabase/admin";
import { logHq, type HqContext } from "./hq";
import { taxAccountFor } from "./hqTax";

/**
 * Table & Bell's own books (HQ, Phase 10d). Double entry in PKR; financial year 1 July to
 * 30 June; foreign currency converted at a rate typed for each posting. Journals can't be
 * edited or deleted (the database refuses): mistakes are fixed with a reversal.
 */

export const BASE = "PKR";
type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });
const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const r2 = (n: number) => Math.round(n * 100) / 100;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export type AccType = "asset" | "liability" | "equity" | "income" | "expense";
export const ACC_TYPES: AccType[] = ["asset", "liability", "equity", "income", "expense"];
export type Account = { id: string; code: string; name: string; type: AccType; role: string | null; active: boolean };

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

/** Date in Pakistan (the books' home) as YYYY-MM-DD. */
export const pkDate = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
/** Financial year that contains a date: FY 2026 = 1 Jul 2026 to 30 Jun 2027. */
export function fyOf(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  return m >= 7 ? y : y - 1;
}
export const fyRange = (y: number): [string, string] => [`${y}-07-01`, `${y + 1}-06-30`];
export const fyLabel = (y: number) => `FY ${y}-${String((y + 1) % 100).padStart(2, "0")}`;

// ---------------------------------------------------------------------------
// Accounts and settings
// ---------------------------------------------------------------------------

export async function listAccounts(includeInactive = false): Promise<Account[]> {
  let q = adminClient().from("acc_accounts").select("id, code, name, type, role, active").order("code");
  if (!includeInactive) q = q.eq("active", true);
  const { data } = await q;
  return (data ?? []) as Account[];
}

async function roleAccount(role: string): Promise<string | null> {
  const { data } = await adminClient().from("acc_accounts").select("id").eq("role", role).eq("active", true).maybeSingle();
  return (data?.id as string) ?? null;
}

export async function addAccount(ctx: HqContext, input: { code: string; name: string; type: string }): Promise<Result> {
  const code = input.code.trim();
  const name = input.name.trim().slice(0, 80);
  if (!/^[0-9]{3,6}$/.test(code) || name.length < 2 || !ACC_TYPES.includes(input.type as AccType)) return fail("fields");
  const { error } = await adminClient().from("acc_accounts").insert({ code, name, type: input.type });
  if (error) return fail(error.code === "23505" ? "code_taken" : "server_error");
  await logHq(ctx, "account_added", { type: "account", id: code, label: `${code} ${name}` }, { type: input.type });
  return ok(undefined);
}

export async function setAccountActive(ctx: HqContext, id: string, active: boolean): Promise<Result> {
  const db = adminClient();
  const { data: a } = await db.from("acc_accounts").select("code, name, role").eq("id", id).maybeSingle();
  if (!a) return fail("not_found");
  if (!active && a.role) return fail("system_account");
  const { error } = await db.from("acc_accounts").update({ active }).eq("id", id);
  if (error) return fail("server_error");
  await logHq(ctx, active ? "account_reactivated" : "account_deactivated", { type: "account", id: a.code as string, label: `${a.code} ${a.name}` });
  return ok(undefined);
}

export async function lockDate(): Promise<string | null> {
  const { data } = await adminClient().from("acc_settings").select("locked_until").eq("id", 1).maybeSingle();
  return (data?.locked_until as string) ?? null;
}

export async function setLockDate(ctx: HqContext, date: string | null): Promise<Result> {
  if (date && !ISO.test(date)) return fail("fields");
  const before = await lockDate();
  const { error } = await adminClient().from("acc_settings").update({ locked_until: date, updated_at: new Date().toISOString(), updated_by: ctx.userId }).eq("id", 1);
  if (error) return fail("server_error");
  await logHq(ctx, "books_lock_changed", { type: "books", id: "lock" }, { before, after: date });
  return ok(undefined);
}

// ---------------------------------------------------------------------------
// Posting
// ---------------------------------------------------------------------------

/** A line in the journal's own currency: positive = debit, negative = credit. */
type FcLine = { accountId: string; fc: number; description?: string };

const POST_ERR = ["period_locked", "two_lines_needed", "bad_account", "not_balanced", "acc_journals_source_uq", "acc_journals_reverses_uq"];

async function post(
  ctx: HqContext,
  j: { date: string; memo: string; source: string; sourceId?: string | null; currency: string; fx: number; lines: FcLine[]; reverses?: string | null },
): Promise<Result<string>> {
  if (!ISO.test(j.date)) return fail("bad_date");
  if (!/^[A-Z]{3}$/.test(j.currency) || !(j.fx > 0) || (j.currency === BASE && j.fx !== 1)) return fail("bad_rate");
  const lines = j.lines.filter((l) => r2(l.fc) !== 0);
  if (lines.length < 2) return fail("two_lines_needed");
  if (r2(lines.reduce((s, l) => s + l.fc, 0)) !== 0) return fail("not_balanced");

  // Convert each line to PKR, then put any rounding difference on the biggest line of the short side.
  const pk = lines.map((l) => ({ ...l, pkr: r2(Math.abs(l.fc) * j.fx), dr: l.fc > 0 }));
  const diff = r2(pk.filter((l) => l.dr).reduce((s, l) => s + l.pkr, 0) - pk.filter((l) => !l.dr).reduce((s, l) => s + l.pkr, 0));
  if (diff !== 0) {
    const side = pk.filter((l) => (diff > 0 ? !l.dr : l.dr)).sort((a, b) => b.pkr - a.pkr)[0];
    side.pkr = r2(side.pkr + Math.abs(diff));
  }
  const payload = pk.map((l) => ({
    account_id: l.accountId,
    debit: l.dr ? l.pkr : 0,
    credit: l.dr ? 0 : l.pkr,
    fc_amount: j.currency === BASE ? null : r2(l.fc),
    description: (l.description ?? "").slice(0, 200),
  }));
  return rawPost(ctx, { ...j, payload });
}

async function rawPost(
  ctx: HqContext,
  j: { date: string; memo: string; source: string; sourceId?: string | null; currency: string; fx: number; reverses?: string | null; payload: unknown[] },
): Promise<Result<string>> {
  const { data, error } = await adminClient().rpc("tp_acc_post", {
    p_date: j.date,
    p_memo: j.memo.slice(0, 300) || "Journal",
    p_source: j.source,
    p_source_id: j.sourceId ?? null,
    p_currency: j.currency,
    p_fx: j.fx,
    p_lines: j.payload,
    p_actor: ctx.userId,
    p_reverses: j.reverses ?? null,
  });
  if (error || !data) {
    const k = POST_ERR.find((e) => error?.message?.includes(e));
    if (!k) console.error("[tablepulse] posting failed:", error?.message);
    return fail(k === "acc_journals_source_uq" ? "already_posted" : k === "acc_journals_reverses_uq" ? "already_reversed" : (k ?? "server_error"));
  }
  return ok(data as string);
}

// ---------------------------------------------------------------------------
// Documents waiting to be posted (invoices and credit notes)
// ---------------------------------------------------------------------------

const METHOD_ROLE: Record<string, string> = { card: "card_clearing", bank_transfer: "bank", cheque: "bank", cash: "cash", other: "bank" };

export type ToPost = {
  kind: "invoice" | "credit_note";
  id: string;
  number: string;
  date: string;
  party: string;
  currency: string;
  total: number;
  net: number;
  tax: number;
  method: string;
  defaultRole: string;
  taxCodeId: string | null;
};

async function postedIds(source: string): Promise<Set<string>> {
  const { data } = await adminClient().from("acc_journals").select("source_id").eq("source", source).limit(5000);
  return new Set(((data ?? []) as { source_id: string }[]).map((r) => r.source_id));
}

export async function toPost(): Promise<ToPost[]> {
  const db = adminClient();
  const [inv, cns, pi, pc] = await Promise.all([
    db.from("invoices").select("id, number, issued_at, buyer, currency, total, net_amount, tax_amount, method, tax_code_id").eq("status", "paid").order("issued_at").limit(1000),
    db.from("credit_notes").select("id, number, issued_at, buyer, currency, total, net_amount, tax_amount, invoice:invoices(method, tax_code_id)").order("issued_at").limit(1000),
    postedIds("invoice"),
    postedIds("credit_note"),
  ]);
  type Doc = { id: string; number: string; issued_at: string; buyer: { name?: string }; currency: string; total: number; net_amount: number; tax_amount: number; method?: string; tax_code_id?: string | null; invoice?: { method: string; tax_code_id: string | null } | null };
  const out: ToPost[] = [];
  for (const d of (inv.data ?? []) as Doc[]) {
    if (pi.has(d.id)) continue;
    out.push({ kind: "invoice", id: d.id, number: d.number, date: pkDate(Date.parse(d.issued_at)), party: d.buyer?.name ?? "", currency: d.currency, total: Number(d.total), net: Number(d.net_amount), tax: Number(d.tax_amount), method: d.method ?? "", defaultRole: METHOD_ROLE[d.method ?? ""] ?? "bank", taxCodeId: d.tax_code_id ?? null });
  }
  for (const d of (cns.data ?? []) as unknown as Doc[]) {
    if (pc.has(d.id)) continue;
    const m = d.invoice?.method ?? "bank_transfer";
    out.push({ kind: "credit_note", id: d.id, number: d.number, date: pkDate(Date.parse(d.issued_at)), party: d.buyer?.name ?? "", currency: d.currency, total: Number(d.total), net: Number(d.net_amount), tax: Number(d.tax_amount), method: m, defaultRole: METHOD_ROLE[m] ?? "bank", taxCodeId: d.invoice?.tax_code_id ?? null });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Invoice:     Dr money account (total - WHT) / Dr WHT deducted (WHT) / Cr revenue (net) / Cr the invoice's sales tax account (tax)
 * Credit note: Dr revenue (net) / Dr sales tax (tax) / Cr money account it was refunded from (total)
 * WHT: income tax the client deducted from what it paid us (only on invoices).
 */
export async function postDocument(
  ctx: HqContext,
  kind: "invoice" | "credit_note",
  id: string,
  o: { date: string; fx: number; moneyAccountId: string; whtAmount?: number; whtCodeId?: string },
): Promise<Result<string>> {
  const doc = (await toPost()).find((d) => d.kind === kind && d.id === id);
  if (!doc) return fail("already_posted");
  const [revenue, tax] = await Promise.all([roleAccount("revenue"), doc.taxCodeId ? taxAccountFor(doc.taxCodeId) : roleAccount("tax_payable")]);
  if (!revenue || (doc.tax > 0 && !tax)) return fail("bad_account");
  const wht = kind === "invoice" ? r2(o.whtAmount ?? 0) : 0;
  if (wht < 0 || wht >= doc.total) return fail("bad_wht");
  const whtAcc = wht > 0 ? await taxAccountFor(o.whtCodeId) : null;
  if (wht > 0 && !whtAcc) return fail("wht_code");
  const s = kind === "invoice" ? 1 : -1;
  const res = await post(ctx, {
    date: o.date,
    memo: `${kind === "invoice" ? "Invoice" : "Credit note"} ${doc.number}, ${doc.party}`,
    source: kind,
    sourceId: id,
    currency: doc.currency,
    fx: doc.currency === BASE ? 1 : o.fx,
    lines: [
      { accountId: o.moneyAccountId, fc: s * r2(doc.total - wht), description: doc.number },
      ...(whtAcc ? [{ accountId: whtAcc, fc: wht, description: `${doc.number} tax deducted by client` }] : []),
      { accountId: revenue, fc: -s * doc.net, description: doc.number },
      ...(doc.tax > 0 && tax ? [{ accountId: tax, fc: -s * doc.tax, description: doc.number }] : []),
    ],
  });
  if (res.ok) await logHq(ctx, "document_posted", { type: kind, id, label: doc.number }, { journal: res.value, date: o.date, fx: o.fx, wht });
  return res;
}

/** Posts every waiting PKR document at its own date to its default money account. */
export async function postAllPkr(ctx: HqContext): Promise<Result<number>> {
  const docs = (await toPost()).filter((d) => d.currency === BASE);
  let n = 0;
  for (const d of docs) {
    const acc = await roleAccount(d.defaultRole);
    if (!acc) continue;
    const res = await postDocument(ctx, d.kind, d.id, { date: d.date, fx: 1, moneyAccountId: acc });
    if (res.ok) n++;
    else if (res.error === "period_locked") return fail("period_locked");
  }
  return ok(n);
}

export async function defaultMoneyAccounts(): Promise<Record<string, string>> {
  const { data } = await adminClient().from("acc_accounts").select("id, role").in("role", ["bank", "cash", "card_clearing"]);
  return Object.fromEntries(((data ?? []) as { id: string; role: string }[]).map((a) => [a.role, a.id]));
}

// ---------------------------------------------------------------------------
// Manual journals and reversals
// ---------------------------------------------------------------------------

export async function postManual(
  ctx: HqContext,
  j: { date: string; memo: string; currency: string; fx: number; lines: { accountId: string; debit: number; credit: number; description: string }[] },
): Promise<Result<string>> {
  if (j.memo.trim().length < 3) return fail("memo");
  const lines = j.lines.filter((l) => l.accountId && (l.debit > 0 || l.credit > 0)).map((l) => ({ accountId: l.accountId, fc: r2(l.debit) - r2(l.credit), description: l.description }));
  const res = await post(ctx, { date: j.date, memo: j.memo.trim(), source: "manual", currency: j.currency, fx: j.currency === BASE ? 1 : j.fx, lines });
  if (res.ok) await logHq(ctx, "journal_posted", { type: "journal", id: res.value, label: j.memo.trim().slice(0, 80) }, { date: j.date, currency: j.currency, fx: j.fx });
  return res;
}

export async function reverseJournal(ctx: HqContext, id: string, date: string, reason: string): Promise<Result<string>> {
  if (reason.trim().length < 3) return fail("memo");
  const j = await getJournal(id);
  if (!j) return fail("not_found");
  if (j.reversedBy) return fail("already_reversed");
  const res = await rawPost(ctx, {
    date,
    memo: `Reversal of ${j.number}: ${reason.trim()}`,
    source: "reversal",
    currency: j.currency,
    fx: j.fxRate,
    reverses: j.id,
    payload: j.lines.map((l) => ({ account_id: l.accountId, debit: l.credit, credit: l.debit, fc_amount: l.fc === null ? null : -l.fc, description: l.description })),
  });
  if (res.ok) await logHq(ctx, "journal_reversed", { type: "journal", id: j.id, label: j.number }, { reversal: res.value, date, reason: reason.trim() });
  return res;
}

export type JournalLine = { accountId: string; code: string; name: string; debit: number; credit: number; fc: number | null; description: string };
export type Journal = {
  id: string;
  number: string;
  date: string;
  memo: string;
  source: string;
  sourceId: string | null;
  currency: string;
  fxRate: number;
  reverses: string | null;
  reversedBy: string | null;
  createdAt: number;
  total: number;
  lines: JournalLine[];
};

type JRow = { id: string; number: string; date: string; memo: string; source: string; source_id: string | null; currency: string; fx_rate: number; reverses: string | null; created_at: string; acc_lines?: { account_id: string; debit: number; credit: number; fc_amount: number | null; description: string; account: { code: string; name: string } }[] };

const toJournal = (r: JRow, reversedBy: string | null): Journal => {
  const lines = (r.acc_lines ?? []).map((l) => ({ accountId: l.account_id, code: l.account?.code ?? "", name: l.account?.name ?? "", debit: Number(l.debit), credit: Number(l.credit), fc: l.fc_amount === null ? null : Number(l.fc_amount), description: l.description }));
  return { id: r.id, number: r.number, date: r.date, memo: r.memo, source: r.source, sourceId: r.source_id, currency: r.currency, fxRate: Number(r.fx_rate), reverses: r.reverses, reversedBy, createdAt: Date.parse(r.created_at), total: r2(lines.reduce((s, l) => s + l.debit, 0)), lines };
};
const J_COLS = "id, number, date, memo, source, source_id, currency, fx_rate, reverses, created_at, acc_lines(account_id, debit, credit, fc_amount, description, account:acc_accounts(code, name))";

export async function getJournal(id: string): Promise<Journal | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = adminClient();
  const [{ data }, { data: rev }] = await Promise.all([db.from("acc_journals").select(J_COLS).eq("id", id).maybeSingle(), db.from("acc_journals").select("id").eq("reverses", id).maybeSingle()]);
  return data ? toJournal(data as unknown as JRow, (rev?.id as string) ?? null) : null;
}

export async function listJournals(from: string, to: string): Promise<Journal[]> {
  const db = adminClient();
  const { data } = await db.from("acc_journals").select(J_COLS).gte("date", from).lte("date", to).order("date", { ascending: false }).order("created_at", { ascending: false }).limit(500);
  const rows = (data ?? []) as unknown as JRow[];
  const { data: revs } = rows.length ? await db.from("acc_journals").select("id, reverses").in("reverses", rows.map((r) => r.id)) : { data: [] };
  const by = new Map(((revs ?? []) as { id: string; reverses: string }[]).map((r) => [r.reverses, r.id]));
  return rows.map((r) => toJournal(r, by.get(r.id) ?? null));
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

const RECEIPT_TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const RECEIPTS = "hq-receipts";

export async function createExpense(
  ctx: HqContext,
  e: {
    date: string;
    vendor: string;
    description: string;
    accountId: string;
    paidFromId: string;
    amount: number;
    currency: string;
    fx: number;
    receipt: File | null;
    /** Recoverable sales tax inside the amount (a sales tax code). */
    taxCodeId?: string;
    /** Tax we deducted from the supplier and must pay over (a withholding code). */
    whtCodeId?: string;
    whtAmount?: number;
  },
): Promise<Result<string>> {
  const vendor = e.vendor.trim().slice(0, 120);
  const amount = r2(e.amount);
  const fx = e.currency === BASE ? 1 : e.fx;
  if (!ISO.test(e.date) || !vendor || !(amount > 0) || !/^[A-Z]{3}$/.test(e.currency) || !(fx > 0)) return fail("fields");
  const db = adminClient();
  const { data: accs } = await db.from("acc_accounts").select("id, type").in("id", [e.accountId, e.paidFromId]);
  const types = new Map(((accs ?? []) as { id: string; type: string }[]).map((a) => [a.id, a.type]));
  if (!["expense", "asset"].includes(types.get(e.accountId) ?? "") || !["asset", "liability", "equity"].includes(types.get(e.paidFromId) ?? "")) return fail("bad_account");

  // Input tax: the part of the amount that is recoverable sales tax (amount includes it).
  let taxAmount = 0;
  let taxAcc: string | null = null;
  if (e.taxCodeId) {
    const { data: tc } = await db.from("hq_tax_codes").select("rate, kind, account_id, active").eq("id", e.taxCodeId).maybeSingle();
    if (!tc || tc.kind !== "sales" || !tc.active) return fail("tax_code");
    taxAmount = r2((amount * Number(tc.rate)) / (100 + Number(tc.rate)));
    // Tax paid on purchases is recoverable input tax (1300), not the output tax account the code sells into.
    taxAcc = await roleAccount("input_tax");
    if (!taxAcc) return fail("tax_code");
  }
  const whtAmount = r2(e.whtAmount ?? 0);
  let whtAcc: string | null = null;
  if (whtAmount > 0) {
    if (whtAmount >= amount) return fail("bad_wht");
    const { data: wc } = await db.from("hq_tax_codes").select("kind, account_id, active").eq("id", e.whtCodeId ?? "").maybeSingle();
    if (!wc || wc.kind !== "withholding" || !wc.active) return fail("wht_code");
    whtAcc = wc.account_id as string;
  }

  let receiptPath: string | null = null;
  if (e.receipt && e.receipt.size > 0) {
    const ext = RECEIPT_TYPES[e.receipt.type];
    if (!ext) return fail("receipt_type");
    if (e.receipt.size > 3 * 1024 * 1024) return fail("receipt_too_big");
    receiptPath = `${e.date.slice(0, 7)}/${randomUUID()}.${ext}`;
    const { error } = await db.storage.from(RECEIPTS).upload(receiptPath, e.receipt, { contentType: e.receipt.type, upsert: false });
    if (error) {
      console.error("[tablepulse] receipt upload failed:", error.message);
      return fail("upload_failed");
    }
  }
  const id = randomUUID();
  const { error: insErr } = await db.from("acc_expenses").insert({
    id,
    date: e.date,
    vendor,
    description: e.description.trim().slice(0, 300),
    account_id: e.accountId,
    paid_from_id: e.paidFromId,
    amount,
    currency: e.currency,
    fx_rate: fx,
    receipt_path: receiptPath,
    created_by: ctx.userId,
    tax_code_id: taxAcc ? e.taxCodeId : null,
    tax_amount: taxAmount,
    wht_code_id: whtAcc ? e.whtCodeId : null,
    wht_amount: whtAmount,
  });
  if (insErr) return fail("server_error");
  const res = await post(ctx, {
    date: e.date,
    memo: `Expense: ${vendor}${e.description.trim() ? `, ${e.description.trim()}` : ""}`,
    source: "expense",
    sourceId: id,
    currency: e.currency,
    fx,
    lines: [
      { accountId: e.accountId, fc: r2(amount - taxAmount), description: vendor },
      ...(taxAcc ? [{ accountId: taxAcc, fc: taxAmount, description: `${vendor} input tax` }] : []),
      { accountId: e.paidFromId, fc: -r2(amount - whtAmount), description: vendor },
      ...(whtAcc ? [{ accountId: whtAcc, fc: -whtAmount, description: `${vendor} tax withheld` }] : []),
    ],
  });
  if (!res.ok) {
    await db.from("acc_expenses").delete().eq("id", id);
    if (receiptPath) await db.storage.from(RECEIPTS).remove([receiptPath]);
    return res;
  }
  await db.from("acc_expenses").update({ journal_id: res.value }).eq("id", id);
  await logHq(ctx, "expense_recorded", { type: "expense", id, label: `${vendor} ${amount} ${e.currency}` }, { date: e.date, journal: res.value, receipt: !!receiptPath });
  return ok(id);
}

export type Expense = { id: string; date: string; vendor: string; description: string; account: string; paidFrom: string; amount: number; currency: string; fxRate: number; pkr: number; receipt: boolean; journalId: string | null };

export async function listExpenses(from: string, to: string): Promise<Expense[]> {
  const { data } = await adminClient()
    .from("acc_expenses")
    .select("id, date, vendor, description, amount, currency, fx_rate, receipt_path, journal_id, account:acc_accounts!acc_expenses_account_id_fkey(code, name), paid:acc_accounts!acc_expenses_paid_from_id_fkey(code, name)")
    .gte("date", from)
    .lte("date", to)
    .order("date", { ascending: false })
    .limit(500);
  type R = { id: string; date: string; vendor: string; description: string; amount: number; currency: string; fx_rate: number; receipt_path: string | null; journal_id: string | null; account: { code: string; name: string }; paid: { code: string; name: string } };
  return ((data ?? []) as unknown as R[]).map((r) => ({
    id: r.id,
    date: r.date,
    vendor: r.vendor,
    description: r.description,
    account: `${r.account?.code} ${r.account?.name}`,
    paidFrom: `${r.paid?.code} ${r.paid?.name}`,
    amount: Number(r.amount),
    currency: r.currency,
    fxRate: Number(r.fx_rate),
    pkr: r2(Number(r.amount) * Number(r.fx_rate)),
    receipt: !!r.receipt_path,
    journalId: r.journal_id,
  }));
}

/** A 5-minute link to one receipt. */
export async function receiptLink(expenseId: string): Promise<string | null> {
  const db = adminClient();
  const { data } = await db.from("acc_expenses").select("receipt_path").eq("id", expenseId).maybeSingle();
  if (!data?.receipt_path) return null;
  const { data: s } = await db.storage.from(RECEIPTS).createSignedUrl(data.receipt_path as string, 300);
  return s?.signedUrl ?? null;
}

// ---------------------------------------------------------------------------
// Reports (all in PKR)
// ---------------------------------------------------------------------------

type LineRow = { account_id: string; debit: number; credit: number; description: string; journal: { id: string; number: string; date: string; memo: string } };

async function lines(o: { from?: string; to?: string; accountId?: string }): Promise<LineRow[]> {
  const db = adminClient();
  const out: LineRow[] = [];
  for (let page = 0; page < 50; page++) {
    let q = db
      .from("acc_lines")
      .select("account_id, debit, credit, description, journal:acc_journals!inner(id, number, date, memo)")
      .order("id")
      .range(page * 1000, page * 1000 + 999);
    if (o.from) q = q.gte("journal.date", o.from);
    if (o.to) q = q.lte("journal.date", o.to);
    if (o.accountId) q = q.eq("account_id", o.accountId);
    const { data, error } = await q;
    if (error) throw new Error(`report query failed: ${error.message}`);
    out.push(...((data ?? []) as unknown as LineRow[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export type BalanceRow = Account & { debit: number; credit: number; balance: number };

/** Debit-positive balance per account for the lines in range. */
async function balances(o: { from?: string; to?: string }): Promise<BalanceRow[]> {
  const [accs, ls] = await Promise.all([listAccounts(true), lines(o)]);
  const sums = new Map<string, { d: number; c: number }>();
  for (const l of ls) {
    const s = sums.get(l.account_id) ?? { d: 0, c: 0 };
    s.d += Number(l.debit);
    s.c += Number(l.credit);
    sums.set(l.account_id, s);
  }
  return accs.map((a) => {
    const s = sums.get(a.id) ?? { d: 0, c: 0 };
    return { ...a, debit: r2(s.d), credit: r2(s.c), balance: r2(s.d - s.c) };
  });
}

export async function trialBalance(asOf: string) {
  const rows = (await balances({ to: asOf })).filter((r) => r.debit || r.credit);
  return {
    rows,
    debit: r2(rows.reduce((s, r) => s + Math.max(r.balance, 0), 0)),
    credit: r2(rows.reduce((s, r) => s + Math.max(-r.balance, 0), 0)),
  };
}

export async function profitAndLoss(from: string, to: string) {
  const rows = await balances({ from, to });
  const income = rows.filter((r) => r.type === "income" && r.balance).map((r) => ({ ...r, amount: -r.balance }));
  const expense = rows.filter((r) => r.type === "expense" && r.balance).map((r) => ({ ...r, amount: r.balance }));
  const ti = r2(income.reduce((s, r) => s + r.amount, 0));
  const te = r2(expense.reduce((s, r) => s + r.amount, 0));
  return { income, expense, totalIncome: ti, totalExpense: te, profit: r2(ti - te) };
}

export async function balanceSheet(asOf: string) {
  const rows = await balances({ to: asOf });
  const pick = (t: AccType, sign: 1 | -1) => rows.filter((r) => r.type === t && r.balance).map((r) => ({ ...r, amount: sign * r.balance }));
  const assets = pick("asset", 1);
  const liabilities = pick("liability", -1);
  const equity = pick("equity", -1);
  const profit = r2(-rows.filter((r) => r.type === "income" || r.type === "expense").reduce((s, r) => s + r.balance, 0));
  const ta = r2(assets.reduce((s, r) => s + r.amount, 0));
  const tl = r2(liabilities.reduce((s, r) => s + r.amount, 0));
  const teq = r2(equity.reduce((s, r) => s + r.amount, 0) + profit);
  return { assets, liabilities, equity, profit, totalAssets: ta, totalLiabilities: tl, totalEquity: teq, balanced: r2(ta - tl - teq) === 0 };
}

export async function generalLedger(accountId: string, from: string, to: string) {
  const [opening, ls] = await Promise.all([
    from ? lines({ to: prevDay(from), accountId }).then((x) => r2(x.reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0))) : Promise.resolve(0),
    lines({ from, to, accountId }),
  ]);
  ls.sort((a, b) => a.journal.date.localeCompare(b.journal.date) || a.journal.number.localeCompare(b.journal.number));
  let run = opening;
  const rows = ls.map((l) => {
    run = r2(run + Number(l.debit) - Number(l.credit));
    return { date: l.journal.date, number: l.journal.number, journalId: l.journal.id, memo: l.journal.memo, description: l.description, debit: Number(l.debit), credit: Number(l.credit), balance: run };
  });
  return { opening, rows, closing: run };
}

function prevDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Balances of the money accounts (cash, bank, Safepay) for the overview. */
export async function moneyBalances() {
  const rows = await balances({});
  return rows.filter((r) => r.role && ["cash", "bank", "card_clearing"].includes(r.role));
}

/** Movement on every account a tax code posts to, for a period (for tax returns). */
export async function taxSummary(from: string, to: string) {
  const db = adminClient();
  const [{ data: codes }, inputAcc] = await Promise.all([db.from("hq_tax_codes").select("account_id, name, kind"), roleAccount("input_tax")]);
  const byAcc = new Map<string, string[]>();
  const add = (acc: string, name: string) => {
    const list = byAcc.get(acc) ?? [];
    if (!list.includes(name)) byAcc.set(acc, [...list, name]);
  };
  for (const c of (codes ?? []) as { account_id: string; name: string; kind: string }[]) {
    add(c.account_id, c.name);
    // Sales tax codes also apply to purchases, where the tax lands in input tax.
    if (c.kind === "sales" && inputAcc) add(inputAcc, c.name);
  }
  const rows = (await balances({ from, to })).filter((r) => byAcc.has(r.id) || ["tax_payable", "input_tax", "wht_suffered", "wht_payable"].includes(r.role ?? ""));
  return rows.map((r) => ({ ...r, net: (r.type === "liability" ? -r.balance : r.balance) || 0, codes: byAcc.get(r.id) ?? [] }));
}
