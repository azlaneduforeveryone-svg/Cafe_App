import "server-only";
import { adminClient } from "./supabase/admin";
import { broadcastChange } from "./realtime";
import { addDays, businessToday, isISODate, offsetMin } from "./reports";
import type { Restaurant, Staff } from "./types";

/**
 * Day close (Phase 12c). Once per business day staff count the till. The cash expected is
 * worked out in the database at the moment of closing (float + cash bills - paid out), so
 * nobody can type in their own "expected" figure. A close can't be edited afterwards.
 */

export interface Takings {
  cashBills: number;
  cashSales: number;
  cashTips: number;
  otherSales: number;
}

export interface DayCloseRow {
  id: string;
  day: string;
  openingFloat: number;
  cashBills: number;
  cashSales: number;
  cashTips: number;
  otherSales: number;
  paidOut: number;
  paidOutNote: string;
  expected: number;
  counted: number;
  difference: number;
  note: string;
  closedBy: string;
  closedAt: number;
  /** Set when this close was reopened (it then no longer counts; a later close does). */
  reopenedAt: number | null;
  reopenedBy: string;
  reopenReason: string;
}

export interface DayCloseView {
  day: string;
  today: string;
  /** The day is in the future or too far back to close now. */
  closable: boolean;
  /** Earliest day that can still be closed or reopened. */
  closableFrom: string;
  takings: Takings;
  /** The official close of the day (not reopened), if any. */
  close: DayCloseRow | null;
  /** Earlier closes of this day that were reopened, oldest first. */
  reopened: DayCloseRow[];
  /** Cash bills paid for this day after it was closed (the till moved after counting). */
  cashSinceClose: number;
  /** Open tables and takeaways with food that isn't paid yet. */
  unpaidOpen: number;
  history: DayCloseRow[];
}

const BACK_DAYS = 7;
const n = (v: unknown) => Number(v) || 0;

interface Row {
  id: string;
  business_day: string;
  opening_float: string | number;
  cash_bills: number;
  cash_sales: string | number;
  cash_tips: string | number;
  other_sales: string | number;
  paid_out: string | number;
  paid_out_note: string;
  expected: string | number;
  counted: string | number;
  difference: string | number;
  note: string;
  closed_by_name: string;
  closed_at: string;
  reopened_at?: string | null;
  reopened_by_name?: string;
  reopen_reason?: string;
}

const toRow = (r: Row): DayCloseRow => ({
  id: r.id,
  day: r.business_day,
  openingFloat: n(r.opening_float),
  cashBills: r.cash_bills,
  cashSales: n(r.cash_sales),
  cashTips: n(r.cash_tips),
  otherSales: n(r.other_sales),
  paidOut: n(r.paid_out),
  paidOutNote: r.paid_out_note,
  expected: n(r.expected),
  counted: n(r.counted),
  difference: n(r.difference),
  note: r.note,
  closedBy: r.closed_by_name,
  closedAt: Date.parse(r.closed_at),
  reopenedAt: r.reopened_at ? Date.parse(r.reopened_at) : null,
  reopenedBy: r.reopened_by_name ?? "",
  reopenReason: r.reopen_reason ?? "",
});

async function takingsFor(r: Restaurant, day: string): Promise<Takings> {
  const { data } = await adminClient().rpc("tp_day_takings", { p_restaurant_id: r.id, p_day: day, p_offset_min: offsetMin(r.country) }).single();
  const t = (data ?? {}) as Record<string, unknown>;
  return { cashBills: n(t.cash_bills), cashSales: n(t.cash_sales), cashTips: n(t.cash_tips), otherSales: n(t.other_sales) };
}

/** Open tables and takeaways that have approved food but no paid bill. */
async function unpaidOpen(r: Restaurant): Promise<number> {
  const db = adminClient();
  const { data: sessions } = await db.from("table_sessions").select("id").eq("restaurant_id", r.id).is("closed_at", null);
  const ids = ((sessions ?? []) as { id: string }[]).map((s) => s.id);
  if (!ids.length) return 0;
  const [orders, paid] = await Promise.all([
    db.from("orders").select("session_id").in("session_id", ids).eq("status", "accepted"),
    db.from("bills").select("session_id").in("session_id", ids).eq("status", "paid"),
  ]);
  const withFood = new Set(((orders.data ?? []) as { session_id: string }[]).map((o) => o.session_id));
  for (const b of (paid.data ?? []) as { session_id: string }[]) withFood.delete(b.session_id);
  return withFood.size;
}

export async function dayCloseView(r: Restaurant, dayIn: unknown): Promise<DayCloseView> {
  const today = businessToday(r.country);
  const day = isISODate(dayIn) && dayIn <= today ? dayIn : today;
  const db = adminClient();
  const [takings, closeRes, history, open] = await Promise.all([
    takingsFor(r, day),
    db.from("cash_closes").select("*").eq("restaurant_id", r.id).eq("business_day", day).order("closed_at"),
    db.from("cash_closes").select("*").eq("restaurant_id", r.id).order("business_day", { ascending: false }).order("closed_at", { ascending: false }).limit(31),
    day === today ? unpaidOpen(r) : Promise.resolve(0),
  ]);
  const dayRows = ((closeRes.data ?? []) as Row[]).map(toRow);
  const close = dayRows.find((x) => x.reopenedAt === null) ?? null;
  return {
    day,
    today,
    closable: !close && day >= addDays(today, -BACK_DAYS),
    closableFrom: addDays(today, -BACK_DAYS),
    takings,
    close,
    reopened: dayRows.filter((x) => x.reopenedAt !== null),
    cashSinceClose: close ? Math.round((takings.cashSales - close.cashSales) * 100) / 100 : 0,
    unpaidOpen: open,
    history: ((history.data ?? []) as Row[]).map(toRow),
  };
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string; status: number };

export async function closeDay(r: Restaurant, staff: Staff, b: Record<string, unknown>): Promise<Result<DayCloseRow>> {
  const today = businessToday(r.country);
  const day = b.day;
  if (!isISODate(day) || day > today || day < addDays(today, -BACK_DAYS)) return { ok: false, error: "bad_day", status: 400 };
  const amt = (v: unknown) => {
    const x = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
    return Number.isFinite(x) && x >= 0 && x <= 100_000_000 ? Math.round(x * 100) / 100 : null;
  };
  const float = amt(b.openingFloat ?? 0);
  const paidOut = amt(b.paidOut ?? 0);
  const counted = amt(b.counted);
  if (float === null || paidOut === null || counted === null) return { ok: false, error: "bad_amount", status: 400 };
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const { data, error } = await adminClient()
    .rpc("tp_close_day", {
      p_restaurant_id: r.id,
      p_day: day,
      p_offset_min: offsetMin(r.country),
      p_float: float,
      p_paid_out: paidOut,
      p_paid_out_note: text(b.paidOutNote, 200),
      p_counted: counted,
      p_note: text(b.note, 300),
      p_staff: staff.userId,
      p_staff_name: staff.name || staff.email,
    })
    .single();
  if (error || !data) {
    if (error?.message.includes("already_closed")) return { ok: false, error: "already_closed", status: 409 };
    if (error?.message.includes("bad_amount")) return { ok: false, error: "bad_amount", status: 400 };
    console.error("[tablepulse] day close failed:", error?.message);
    return { ok: false, error: "server_error", status: 500 };
  }
  await broadcastChange(r.id);
  return { ok: true, value: toRow(data as Row) };
}

// ---------------------------------------------------------------------------
// Reopening (Phase 13c)
// ---------------------------------------------------------------------------

/** The employee's unused, unexpired one-time permission to reopen, if any. */
export async function activeReopenGrant(restaurantId: string, userId: string): Promise<{ id: string; expiresAt: number } | null> {
  const { data } = await adminClient()
    .from("staff_grants")
    .select("id, expires_at")
    .eq("restaurant_id", restaurantId)
    .eq("user_id", userId)
    .eq("permission", "cash.reopen")
    .is("used_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const g = data as { id: string; expires_at: string } | null;
  return g ? { id: g.id, expiresAt: Date.parse(g.expires_at) } : null;
}

/** Owner and manager reopen on their role; anyone else spends the owner's one-time permission. */
export async function reopenDay(r: Restaurant, staff: Staff, canByRole: boolean, b: Record<string, unknown>): Promise<Result<DayCloseRow>> {
  const today = businessToday(r.country);
  const day = b.day;
  if (!isISODate(day) || day > today || day < addDays(today, -BACK_DAYS)) return { ok: false, error: "bad_day", status: 400 };
  const reason = typeof b.reason === "string" ? b.reason.replace(/\s+/g, " ").trim().slice(0, 300) : "";
  if (reason.length < 3) return { ok: false, error: "bad_reason", status: 400 };
  let grant: string | null = null;
  if (!canByRole) {
    const g = await activeReopenGrant(r.id, staff.userId);
    if (!g) return { ok: false, error: "no_grant", status: 403 };
    grant = g.id;
  }
  const { data, error } = await adminClient()
    .rpc("tp_reopen_day", { p_restaurant_id: r.id, p_day: day, p_staff: staff.userId, p_staff_name: staff.name || staff.email, p_reason: reason, p_grant: grant })
    .single();
  if (error || !data) {
    const code = ["not_closed", "no_grant", "bad_reason"].find((c) => error?.message.includes(c));
    if (!code) console.error("[tablepulse] reopen failed:", error?.message);
    return { ok: false, error: code ?? "server_error", status: code ? 409 : 500 };
  }
  await broadcastChange(r.id);
  return { ok: true, value: toRow(data as Row) };
}
