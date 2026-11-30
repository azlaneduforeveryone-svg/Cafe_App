import "server-only";
import { adminClient } from "./supabase/admin";
import { billingConfig, getInvoice, recordManualPayment, type Invoice, type Party } from "./billing";
import { esc, sendEmail } from "./email";
import { logHq, type HqContext } from "./hq";
import { siteOrigin } from "./locale";
import { money } from "./pricing";

/**
 * HQ invoices (Phase 10c): the list of tax invoices, payment requests (proforma, "please pay")
 * and credit notes, plus emailing any of them. Issued documents are never edited: a mistake is
 * corrected with a credit note. Every action goes to the HQ audit log.
 */

type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });
const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const day = (ms: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(ms);

/** Bank details printed on payment requests (server setting SELLER_BANK, several lines allowed). */
export const sellerBank = () => (process.env.SELLER_BANK ?? "").replace(/\\n/g, "\n").trim();

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

export type InvoiceListRow = { id: string; number: string; issuedAt: number; restaurant: string; restaurantId: string; total: number; credited: number; currency: string; method: string; status: string };

function monthRange(month: string): [string, string] | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const [y, m] = month.split("-").map(Number);
  return [new Date(Date.UTC(y, m - 1, 1)).toISOString(), new Date(Date.UTC(y, m, 1)).toISOString()];
}

export async function listAllInvoices(q: string, month: string): Promise<InvoiceListRow[]> {
  const db = adminClient();
  let query = db.from("invoices").select("id, number, issued_at, restaurant_id, total, currency, method, status, buyer").order("issued_at", { ascending: false }).limit(300);
  const term = q.trim().replace(/[%,()*]/g, " ").slice(0, 60);
  if (term) query = query.or(`number.ilike.%${term}%,buyer->>name.ilike.%${term}%,buyer->>slug.ilike.%${term}%`);
  const range = monthRange(month);
  if (range) query = query.gte("issued_at", range[0]).lt("issued_at", range[1]);
  const { data } = await query;
  const rows = (data ?? []) as { id: string; number: string; issued_at: string; restaurant_id: string; total: number; currency: string; method: string; status: string; buyer: Party }[];
  const credited = new Map<string, number>();
  if (rows.length) {
    const { data: cns } = await db.from("credit_notes").select("invoice_id, total").in("invoice_id", rows.map((r) => r.id));
    for (const c of (cns ?? []) as { invoice_id: string; total: number }[]) credited.set(c.invoice_id, (credited.get(c.invoice_id) ?? 0) + Number(c.total));
  }
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    issuedAt: Date.parse(r.issued_at),
    restaurant: r.buyer?.name ?? "",
    restaurantId: r.restaurant_id,
    total: Number(r.total),
    credited: credited.get(r.id) ?? 0,
    currency: r.currency,
    method: r.method,
    status: r.status,
  }));
}

export type RequestRow = {
  id: string;
  number: string;
  issuedAt: number;
  dueAt: number;
  restaurantId: string;
  months: number;
  amount: number;
  currency: string;
  description: string;
  note: string;
  buyer: Party;
  seller: Party;
  status: "open" | "paid" | "cancelled";
  invoiceId: string | null;
  paidAt: number | null;
  /** Open and past its due date. */
  overdue: boolean;
};
type RequestDb = {
  id: string;
  number: string;
  issued_at: string;
  due_at: string;
  restaurant_id: string;
  months: number;
  amount: number;
  currency: string;
  description: string;
  note: string;
  buyer: Party;
  seller: Party;
  status: "open" | "paid" | "cancelled";
  invoice_id: string | null;
  paid_at: string | null;
};
const toRequest = (r: RequestDb): RequestRow => ({
  id: r.id,
  number: r.number,
  issuedAt: Date.parse(r.issued_at),
  dueAt: Date.parse(r.due_at),
  restaurantId: r.restaurant_id,
  months: r.months,
  amount: Number(r.amount),
  currency: r.currency,
  description: r.description,
  note: r.note,
  buyer: r.buyer ?? { name: "" },
  seller: r.seller ?? { name: "" },
  status: r.status,
  invoiceId: r.invoice_id,
  paidAt: r.paid_at ? Date.parse(r.paid_at) : null,
  overdue: r.status === "open" && Date.parse(r.due_at) < Date.now(),
});

export async function listRequests(status: string): Promise<RequestRow[]> {
  let q = adminClient().from("payment_requests").select("*").order("issued_at", { ascending: false }).limit(300);
  if (["open", "paid", "cancelled"].includes(status)) q = q.eq("status", status);
  const { data } = await q;
  return ((data ?? []) as RequestDb[]).map(toRequest);
}

export async function getRequest(id: string): Promise<RequestRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await adminClient().from("payment_requests").select("*").eq("id", id).maybeSingle();
  return data ? toRequest(data as RequestDb) : null;
}

export type CreditNote = {
  id: string;
  number: string;
  invoiceId: string;
  invoiceNumber: string;
  restaurantId: string;
  issuedAt: number;
  currency: string;
  total: number;
  taxRate: number;
  taxLabel: string;
  netAmount: number;
  taxAmount: number;
  reason: string;
  endedPro: boolean;
  buyer: Party;
  seller: Party;
};
type CreditDb = {
  id: string;
  number: string;
  invoice_id: string;
  restaurant_id: string;
  issued_at: string;
  currency: string;
  total: number;
  tax_rate: number;
  tax_label: string;
  net_amount: number;
  tax_amount: number;
  reason: string;
  ended_pro: boolean;
  buyer: Party;
  seller: Party;
  invoice?: { number: string } | null;
};
const toCredit = (r: CreditDb): CreditNote => ({
  id: r.id,
  number: r.number,
  invoiceId: r.invoice_id,
  invoiceNumber: r.invoice?.number ?? "",
  restaurantId: r.restaurant_id,
  issuedAt: Date.parse(r.issued_at),
  currency: r.currency,
  total: Number(r.total),
  taxRate: Number(r.tax_rate),
  taxLabel: r.tax_label,
  netAmount: Number(r.net_amount),
  taxAmount: Number(r.tax_amount),
  reason: r.reason,
  endedPro: r.ended_pro,
  buyer: r.buyer ?? { name: "" },
  seller: r.seller ?? { name: "" },
});
const CREDIT_COLS = "*, invoice:invoices(number)";

export async function listCreditNotes(invoiceId?: string): Promise<CreditNote[]> {
  let q = adminClient().from("credit_notes").select(CREDIT_COLS).order("issued_at", { ascending: false }).limit(300);
  if (invoiceId) q = q.eq("invoice_id", invoiceId);
  const { data } = await q;
  return ((data ?? []) as CreditDb[]).map(toCredit);
}

export async function getCreditNote(id: string): Promise<CreditNote | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await adminClient().from("credit_notes").select(CREDIT_COLS).eq("id", id).maybeSingle();
  return data ? toCredit(data as CreditDb) : null;
}

/** For the "new payment request" form. */
export async function restaurantChoices(): Promise<{ id: string; name: string; slug: string; country: string }[]> {
  const { data } = await adminClient().from("restaurants").select("id, name, slug, country").is("suspended_at", null).order("name").limit(500);
  return (data ?? []) as { id: string; name: string; slug: string; country: string }[];
}

// ---------------------------------------------------------------------------
// Payment requests
// ---------------------------------------------------------------------------

async function buyerFor(restaurantId: string): Promise<(Party & { slug: string }) | null> {
  const db = adminClient();
  const { data: r } = await db.from("restaurants").select("id, name, slug, country").eq("id", restaurantId).maybeSingle();
  if (!r) return null;
  const { data: owner } = await db.from("staff").select("user_id").eq("restaurant_id", restaurantId).eq("role", "owner").order("created_at").limit(1).maybeSingle();
  let email = "";
  if (owner) {
    const { data: u } = await db.auth.admin.getUserById(owner.user_id as string);
    email = u?.user?.email ?? "";
    if (email.endsWith(".invalid")) email = ""; // mobile logins have no mailbox
  }
  return { name: r.name as string, slug: r.slug as string, country: r.country as string, email };
}

export async function createRequest(
  ctx: HqContext,
  input: { restaurantId: string; months: number; amount: number; currency: string; dueDays: number; note: string },
): Promise<Result<RequestRow>> {
  const months = Math.round(input.months);
  const dueDays = Math.round(input.dueDays);
  if (!(months >= 1 && months <= 24) || !(input.amount > 0) || !/^[A-Z]{3}$/.test(input.currency) || !(dueDays >= 0 && dueDays <= 60)) return fail("fields");
  const buyer = await buyerFor(input.restaurantId);
  if (!buyer) return fail("not_found");
  const db = adminClient();
  const { data: no, error: noErr } = await db.rpc("tp_next_doc_no", { p_series: "PR" });
  if (noErr || !no) return fail("server_error");
  const { data, error } = await db
    .from("payment_requests")
    .insert({
      number: no as string,
      restaurant_id: input.restaurantId,
      due_at: new Date(Date.now() + dueDays * 86_400_000).toISOString(),
      months,
      amount: Math.round(input.amount * 100) / 100,
      currency: input.currency,
      description: months === 1 ? "Table & Bell Pro, 1 month" : `Table & Bell Pro, ${months} months`,
      note: input.note.trim().slice(0, 300),
      buyer,
      seller: { ...billingConfig().seller, bank: sellerBank() },
      created_by: ctx.userId,
    })
    .select("*")
    .single();
  if (error || !data) return fail("server_error");
  const req = toRequest(data as RequestDb);
  await logHq(ctx, "payment_request_created", { type: "payment_request", id: req.id, label: `${req.number} ${buyer.name}` }, { amount: req.amount, currency: req.currency, months });
  return ok(req);
}

/** Money received: issues the real tax invoice (and extends Pro) through the normal manual-payment path. */
export async function markRequestPaid(ctx: HqContext, id: string, method: string): Promise<Result<Invoice>> {
  const m = ["bank_transfer", "cash", "cheque", "other"].includes(method) ? method : "bank_transfer";
  const req = await getRequest(id);
  if (!req) return fail("not_found");
  if (req.status !== "open") return fail("not_open");
  const db = adminClient();
  // Claim it first, so a double click can't record the payment twice.
  const { data: claimed } = await db.from("payment_requests").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", id).eq("status", "open").select("id").maybeSingle();
  if (!claimed) return fail("not_open");
  const res = await recordManualPayment({ slug: req.buyer.slug ?? "", months: req.months, amount: req.amount, currency: req.currency, method: m, note: `Payment request ${req.number}` });
  if (!res.ok) {
    await db.from("payment_requests").update({ status: "open", paid_at: null }).eq("id", id);
    return fail(res.error);
  }
  await db.from("payment_requests").update({ invoice_id: res.value.id }).eq("id", id);
  await logHq(ctx, "payment_request_paid", { type: "payment_request", id, label: `${req.number} ${req.buyer.name}` }, { invoice: res.value.number, method: m, amount: req.amount, currency: req.currency });
  return ok(res.value);
}

export async function cancelRequest(ctx: HqContext, id: string, reason: string): Promise<Result> {
  const why = reason.trim().slice(0, 300);
  if (why.length < 3) return fail("reason");
  const req = await getRequest(id);
  if (!req) return fail("not_found");
  const { data } = await adminClient()
    .from("payment_requests")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), note: req.note ? `${req.note} | Cancelled: ${why}` : `Cancelled: ${why}` })
    .eq("id", id)
    .eq("status", "open")
    .select("id")
    .maybeSingle();
  if (!data) return fail("not_open");
  await logHq(ctx, "payment_request_cancelled", { type: "payment_request", id, label: `${req.number} ${req.buyer.name}` }, { reason: why });
  return ok(undefined);
}

// ---------------------------------------------------------------------------
// Credit notes
// ---------------------------------------------------------------------------

export async function issueCreditNote(ctx: HqContext, invoiceId: string, amount: number, reason: string, endPro: boolean): Promise<Result<CreditNote>> {
  const inv = await getInvoice(invoiceId, null);
  if (!inv) return fail("not_found");
  const total = Math.round(amount * 100) / 100;
  const { data, error } = await adminClient()
    .rpc("tp_issue_credit_note", { p_invoice_id: invoiceId, p_total: total, p_reason: reason.trim().slice(0, 300), p_end_pro: endPro, p_actor: ctx.userId })
    .single();
  if (error || !data) {
    const known = ["over_invoice_total", "bad_amount", "reason", "invoice_not_paid", "invoice_not_found"].find((k) => error?.message?.includes(k));
    return fail(known ?? "server_error");
  }
  const cn = toCredit({ ...(data as CreditDb), invoice: { number: inv.number } });
  await logHq(ctx, "credit_note_issued", { type: "credit_note", id: cn.id, label: `${cn.number} against ${inv.number}` }, { amount: total, currency: cn.currency, reason: cn.reason, ended_pro: endPro });
  return ok(cn);
}

// ---------------------------------------------------------------------------
// Email
// ---------------------------------------------------------------------------

function shell(title: string, rows: [string, string][], body: string, footer: string) {
  const r = rows.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#6b645f">${esc(k)}</td><td style="padding:4px 0;font-weight:600">${esc(v)}</td></tr>`).join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1c1917;max-width:560px">
<h2 style="margin:0 0 12px">${esc(title)}</h2>${body}
<table style="border-collapse:collapse;margin:12px 0">${r}</table>
<p style="color:#6b645f;font-size:12px;margin-top:24px">${footer}</p></div>`;
}
const plain = (title: string, rows: [string, string][], extra: string) => `${title}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${extra}`.trim();

async function deliver(ctx: HqContext, to: string, subject: string, html: string, text: string, audit: { action: string; type: string; id: string; label: string }): Promise<Result> {
  const addr = to.trim().toLowerCase();
  if (!EMAIL.test(addr) || addr.endsWith(".invalid")) return fail("bad_email");
  const res = await sendEmail({ to: addr, subject, html, text });
  if (!res.ok) return fail(res.error === "not_configured" ? "email_off" : "email_failed");
  await logHq(ctx, audit.action, { type: audit.type, id: audit.id, label: audit.label }, { to: addr });
  return ok(undefined);
}

export async function emailInvoice(ctx: HqContext, id: string, to: string): Promise<Result> {
  const inv = await getInvoice(id, null);
  if (!inv) return fail("not_found");
  const origin = await siteOrigin();
  const rows: [string, string][] = [
    ["Invoice", inv.number],
    ["Date", day(inv.issuedAt)],
    ["Billed to", inv.buyer.name],
    ["Description", inv.description],
    ["Period", `${day(inv.periodStart)} to ${day(inv.periodEnd)}`],
    ...(inv.taxRate > 0 ? ([["Subtotal", money(inv.netAmount, inv.currency)], [`${inv.taxLabel || "Tax"} (${inv.taxRate}%)`, money(inv.taxAmount, inv.currency)]] as [string, string][]) : []),
    ["Total", money(inv.total, inv.currency)],
    ["Status", inv.status === "paid" ? "Paid" : "Void"],
  ];
  const link = `${origin}/dashboard/billing/invoices/${inv.id}`;
  const html = shell(`Invoice ${inv.number}`, rows, `<p>Here is your Table &amp; Bell invoice.</p>`, `The restaurant owner can open and print it at <a href="${esc(link)}">${esc(link)}</a> after logging in. Issued by ${esc(inv.seller.name || "Table & Bell")}.`);
  return deliver(ctx, to || inv.buyer.email || "", `Invoice ${inv.number} from Table & Bell`, html, plain(`Invoice ${inv.number}`, rows, `Open and print it after logging in: ${link}`), {
    action: "invoice_emailed",
    type: "invoice",
    id: inv.id,
    label: `${inv.number} ${inv.buyer.name}`,
  });
}

export async function emailRequest(ctx: HqContext, id: string, to: string): Promise<Result> {
  const req = await getRequest(id);
  if (!req) return fail("not_found");
  if (req.status !== "open") return fail("not_open");
  const bank = (req.seller as Party & { bank?: string }).bank ?? "";
  const rows: [string, string][] = [
    ["Payment request", req.number],
    ["Date", day(req.issuedAt)],
    ["For", req.buyer.name],
    ["Description", req.description],
    ["Amount due", money(req.amount, req.currency)],
    ["Please pay by", day(req.dueAt)],
  ];
  const bankHtml = bank ? `<p style="margin:12px 0 4px;font-weight:700">Pay by bank transfer to:</p><pre style="font-family:inherit;margin:0;white-space:pre-wrap">${esc(bank)}</pre>` : "";
  const html = shell(
    `Payment request ${req.number}`,
    rows,
    `<p>Please pay the amount below. Write <b>${esc(req.number)}</b> as the payment reference.</p>${bankHtml}`,
    "This is a payment request, not a tax invoice. Your invoice is issued when the payment arrives.",
  );
  return deliver(ctx, to || req.buyer.email || "", `Payment request ${req.number} from Table & Bell`, html, plain(`Payment request ${req.number}`, rows, `${bank ? `Pay by bank transfer to:\n${bank}\n\n` : ""}Reference: ${req.number}. This is a payment request, not a tax invoice.`), {
    action: "payment_request_emailed",
    type: "payment_request",
    id: req.id,
    label: `${req.number} ${req.buyer.name}`,
  });
}

export async function emailCreditNote(ctx: HqContext, id: string, to: string): Promise<Result> {
  const cn = await getCreditNote(id);
  if (!cn) return fail("not_found");
  const rows: [string, string][] = [
    ["Credit note", cn.number],
    ["Date", day(cn.issuedAt)],
    ["For invoice", cn.invoiceNumber],
    ["Billed to", cn.buyer.name],
    ["Reason", cn.reason],
    ...(cn.taxRate > 0 ? ([["Subtotal", money(cn.netAmount, cn.currency)], [`${cn.taxLabel || "Tax"} (${cn.taxRate}%)`, money(cn.taxAmount, cn.currency)]] as [string, string][]) : []),
    ["Credit total", money(cn.total, cn.currency)],
  ];
  const html = shell(`Credit note ${cn.number}`, rows, `<p>We have issued a credit note against invoice ${esc(cn.invoiceNumber)}.</p>`, `Issued by ${esc(cn.seller.name || "Table & Bell")}.`);
  return deliver(ctx, to || cn.buyer.email || "", `Credit note ${cn.number} from Table & Bell`, html, plain(`Credit note ${cn.number}`, rows, ""), {
    action: "credit_note_emailed",
    type: "credit_note",
    id: cn.id,
    label: `${cn.number} ${cn.buyer.name}`,
  });
}
