import "server-only";
import { adminClient } from "./supabase/admin";
import { toBill, type BillRow } from "./bills";
import { addDays, businessToday, isISODate, offsetMin } from "./reports";
import type { Bill, Restaurant } from "./types";

/**
 * Receipt copies (Phase 12a.1). Paid bills keep a snapshot of their lines, taxes and total,
 * so a copy printed later shows exactly what was paid, even if the menu or tax rates changed since.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HOUR = 3_600_000;

export interface ReceiptRow {
  id: string;
  receiptNo: number | null;
  paidAt: number;
  where: string;
  kind: "dine_in" | "takeaway";
  method: Bill["method"];
  total: number;
  prints: number;
}

interface Row extends BillRow {
  print_count: number;
  service_kind: "dine_in" | "takeaway";
  table_sessions: { kind: string; takeaway_no: number | null; customer_name: string; restaurant_tables: { table_number: string } | null } | null;
  entries: { ticket_number: number; name: string; table_label: string | null } | null;
}

const SELECT = "*, table_sessions(kind, takeaway_no, customer_name, restaurant_tables(table_number)), entries(ticket_number, name, table_label)";

function whereOf(r: Row): string {
  const s = r.table_sessions;
  if (s?.kind === "takeaway") return `TA #${s.takeaway_no ?? ""}${s.customer_name ? ` ${s.customer_name}` : ""}`;
  if (s?.restaurant_tables?.table_number) return s.restaurant_tables.table_number;
  if (r.entries) return r.entries.table_label || `#${r.entries.ticket_number} ${r.entries.name}`;
  return "";
}

/** UTC start of a business day (4:00 AM local). */
const dayStart = (r: Restaurant, day: string) => Date.parse(`${day}T00:00:00Z`) + 4 * HOUR - offsetMin(r.country) * 60_000;

/** Paid bills for one business day, newest first; or one receipt by its number (any day). */
export async function listReceipts(r: Restaurant, dayIn: unknown, qIn: unknown): Promise<{ day: string; q: string; rows: ReceiptRow[] }> {
  const day = isISODate(dayIn) ? dayIn : businessToday(r.country);
  const q = typeof qIn === "string" ? qIn.replace(/\D/g, "").slice(0, 9) : "";
  let query = adminClient().from("bills").select(SELECT).eq("restaurant_id", r.id).eq("status", "paid");
  if (q) query = query.eq("receipt_no", Number(q));
  else {
    const from = dayStart(r, day);
    query = query.gte("paid_at", new Date(from).toISOString()).lt("paid_at", new Date(dayStart(r, addDays(day, 1))).toISOString());
  }
  const { data } = await query.order("paid_at", { ascending: false }).limit(300);
  const rows = ((data ?? []) as Row[]).map((b) => ({
    id: b.id,
    receiptNo: b.receipt_no,
    paidAt: Date.parse(b.paid_at ?? b.requested_at ?? new Date().toISOString()),
    where: whereOf(b),
    kind: b.service_kind ?? "dine_in",
    method: b.method,
    total: Number(b.total),
    prints: b.print_count ?? 0,
  }));
  return { day, q, rows };
}

export interface Receipt {
  bill: Bill;
  where: string;
  kind: "dine_in" | "takeaway";
  prints: number;
}

export async function receiptFor(r: Restaurant, id: string): Promise<Receipt | null> {
  if (!UUID.test(id)) return null;
  const { data } = await adminClient().from("bills").select(SELECT).eq("id", id).eq("restaurant_id", r.id).eq("status", "paid").maybeSingle();
  const row = data as Row | null;
  if (!row) return null;
  return { bill: toBill(row, null), where: whereOf(row), kind: row.service_kind ?? "dine_in", prints: row.print_count ?? 0 };
}

/** Counts a print. Returns the new count (1 = original, 2+ = copy), or null if not found. */
export async function markPrinted(r: Restaurant, id: string): Promise<{ prints: number; receiptNo: number | null } | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await adminClient().rpc("tp_receipt_printed", { p_restaurant_id: r.id, p_bill_id: id });
  if (error || data === null || data === undefined) return null;
  const { data: b } = await adminClient().from("bills").select("receipt_no").eq("id", id).maybeSingle();
  return { prints: Number(data), receiptNo: (b as { receipt_no: number | null } | null)?.receipt_no ?? null };
}
