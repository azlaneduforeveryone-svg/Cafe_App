import "server-only";
import { adminClient } from "./supabase/admin";
import { broadcastChange, staffChannel, guestChannel } from "./realtime";
import { billFor, billSummaries } from "./bills";
import { cartOf, currencyOf, toOrder } from "./menu";
import { getRestaurantById, toPublic } from "./queue";
import { stageOf, type Bill, type BillSummary, type Country, type LoyaltyMode, type Order, type OrderStage, type PayMethod, type PublicRestaurant, type Restaurant } from "./types";

/**
 * Counter orders (Phase 12a). Staff take an order at the counter: a takeaway, or for a walk-in
 * guest at a table. A takeaway is a table session without a table, so the kitchen, the bill,
 * "mark paid", receipts and loyalty all work as they do for tables. Staff orders skip approval.
 * The slip's QR opens a public status page by the session's secret token.
 */

type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string; status: number };
const fail = (error: string, status: number) => ({ ok: false as const, error, status });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[0-9a-f]{64}$/;
/** Open takeaways older than this drop off the counter screen (and the status page stops working after a day). */
const OPEN_HOURS = 18;
const PICKUP_HOURS = 24;

interface SessionRow {
  id: string;
  restaurant_id: string;
  table_id: string | null;
  token: string;
  kind: "table" | "takeaway";
  takeaway_no: number | null;
  customer_name: string;
  opened_at: string;
  closed_at: string | null;
}

export type TakeawayStage = "cooking" | "ready" | "collected" | "cancelled";

export interface TakeawayCard {
  id: string;
  number: number;
  name: string;
  token: string;
  openedAt: number;
  orders: Order[];
  /** Approved food total (before taxes); the bill adds taxes. */
  foodTotal: number;
  stage: TakeawayStage;
  bill: BillSummary | null;
}

export interface CounterTable {
  id: string;
  number: string;
  /** Somebody is at the table (an open session). */
  busy: boolean;
}

export interface CounterSnapshot {
  serverNow: number;
  channel: string;
  currency: string;
  country: Country;
  loyaltyMode: LoyaltyMode;
  takeaways: TakeawayCard[];
  tables: CounterTable[];
}

/** The stage of a whole takeaway from its orders. */
function stageOfAll(orders: Order[], closed: boolean): TakeawayStage {
  const live = orders.filter((o) => o.status !== "cancelled");
  if (!live.length) return "cancelled";
  if (closed) return "collected";
  const stages: OrderStage[] = live.map(stageOf);
  return stages.every((s) => s === "ready" || s === "served") ? "ready" : "cooking";
}

export const takeawayLabel = (no: number | null, name = "") => `TA #${no ?? "?"}${name ? ` ${name}` : ""}`.slice(0, 40);

export async function counterSnapshot(r: Restaurant): Promise<CounterSnapshot> {
  const db = adminClient();
  const since = new Date(Date.now() - OPEN_HOURS * 3_600_000).toISOString();
  const [sessions, tables, open] = await Promise.all([
    db.from("table_sessions").select("*").eq("restaurant_id", r.id).eq("kind", "takeaway").is("closed_at", null).gte("opened_at", since).order("opened_at"),
    db.from("restaurant_tables").select("id, table_number").eq("restaurant_id", r.id).order("sort").order("table_number"),
    db.from("table_sessions").select("table_id").eq("restaurant_id", r.id).eq("kind", "table").is("closed_at", null),
  ]);
  const rows = (sessions.data ?? []) as SessionRow[];
  const ids = rows.map((s) => s.id);
  const [ordersRes, bills] = await Promise.all([
    ids.length ? db.from("orders").select("*").in("session_id", ids).order("created_at") : Promise.resolve({ data: [] }),
    billSummaries(ids, []),
  ]);
  const bySession = new Map<string, Order[]>();
  for (const row of (ordersRes.data ?? []) as (Parameters<typeof toOrder>[0] & { session_id: string })[]) {
    bySession.set(row.session_id, [...(bySession.get(row.session_id) ?? []), toOrder(row)]);
  }
  const busy = new Set(((open.data ?? []) as { table_id: string }[]).map((x) => x.table_id));
  return {
    serverNow: Date.now(),
    channel: staffChannel(r.id),
    currency: currencyOf(r),
    country: r.country,
    loyaltyMode: r.loyalty.mode,
    takeaways: rows.map((s) => {
      const orders = bySession.get(s.id) ?? [];
      return {
        id: s.id,
        number: s.takeaway_no ?? 0,
        name: s.customer_name,
        token: s.token,
        openedAt: Date.parse(s.opened_at),
        orders,
        foodTotal: Math.round(orders.filter((o) => o.status === "accepted").reduce((n, o) => n + o.total, 0) * 100) / 100,
        stage: stageOfAll(orders, false),
        bill: bills.bySession.get(s.id) ?? null,
      };
    }),
    tables: ((tables.data ?? []) as { id: string; table_number: string }[]).map((t) => ({ id: t.id, number: t.table_number, busy: busy.has(t.id) })),
  };
}

const ERRORS = new Set(["not_found", "table_closed", "too_many_rounds", "bill_paid", "empty", "too_many", "item_unavailable", "invalid"]);

/**
 * Body: { target: "takeaway", name?, items, note? } | { target: "session", sessionId, items, note? } |
 *       { target: "table", tableId, items, note? }
 */
export async function counterOrder(r: Restaurant, b: Record<string, unknown>): Promise<Result<{ sessionId: string; takeawayNo: number | null; total: number }>> {
  const target = b.target;
  if (target !== "takeaway" && target !== "session" && target !== "table") return fail("invalid", 400);
  const id = target === "session" ? b.sessionId : target === "table" ? b.tableId : null;
  if (target !== "takeaway" && (typeof id !== "string" || !UUID.test(id))) return fail("not_found", 404);
  const items = cartOf(b);
  if (!items.length) return fail("empty", 400);
  const name = typeof b.name === "string" ? b.name.replace(/\s+/g, " ").trim().slice(0, 40) : "";
  const note = typeof b.note === "string" ? b.note.trim().slice(0, 200) : "";
  const db = adminClient();
  // Adding to an existing order is for takeaways; tables go through target "table" (which checks table limits).
  if (target === "session" && !(await openTakeaway(r, id as string))) return fail("table_closed", 409);
  const { data, error } = await db
    .rpc("tp_counter_order", { p_restaurant_id: r.id, p_target: target, p_id: id, p_name: name, p_items: items, p_note: note })
    .single();
  if (error || !data) {
    const code = [...ERRORS].find((e) => error?.message.includes(e));
    if (error?.code === "23505") return fail("table_busy", 409);
    if (!code) console.error("[tablepulse] counter order failed:", error?.message);
    return fail(code ?? "server_error", code === "not_found" ? 404 : code ? 409 : 500);
  }
  const order = data as { session_id: string; total: string | number };
  const { data: s } = await db.from("table_sessions").select("takeaway_no").eq("id", order.session_id).maybeSingle();
  await broadcastChange(r.id);
  return { ok: true, value: { sessionId: order.session_id, takeawayNo: (s as { takeaway_no: number | null } | null)?.takeaway_no ?? null, total: Number(order.total) } };
}

async function openTakeaway(r: Restaurant, sessionId: string): Promise<SessionRow | null> {
  if (!UUID.test(sessionId)) return null;
  const { data } = await adminClient().from("table_sessions").select("*").eq("id", sessionId).eq("restaurant_id", r.id).eq("kind", "takeaway").is("closed_at", null).maybeSingle();
  return (data as SessionRow | null) ?? null;
}

/**
 * "collect": the customer took the food. Only once it is paid, so nothing leaves unpaid.
 * "cancel":  the order is dropped. Only while unpaid; a paid order needs a refund outside the app.
 */
export async function takeawayAction(r: Restaurant, sessionId: string, action: unknown): Promise<Result<{ number: number | null }>> {
  if (action !== "collect" && action !== "cancel") return fail("invalid", 400);
  const s = await openTakeaway(r, sessionId);
  if (!s) return fail("not_found", 404);
  const db = adminClient();
  const { data: bill } = await db.from("bills").select("status").eq("session_id", s.id).maybeSingle();
  const paid = (bill as { status: string } | null)?.status === "paid";
  if (action === "collect" && !paid) return fail("not_paid", 409);
  if (action === "cancel" && paid) return fail("bill_paid", 409);
  const now = new Date().toISOString();
  if (action === "collect") {
    await db.from("orders").update({ served_at: now, ready_at: now, updated_at: now }).eq("session_id", s.id).eq("status", "accepted").is("served_at", null);
  } else {
    await db.from("orders").update({ status: "cancelled", updated_at: now }).eq("session_id", s.id).in("status", ["submitted", "accepted"]);
  }
  await db.from("table_sessions").update({ closed_at: now }).eq("id", s.id).is("closed_at", null);
  await broadcastChange(r.id);
  return { ok: true, value: { number: s.takeaway_no } };
}

/** Everything the printed slip needs. */
export async function slipData(r: Restaurant, sessionId: string) {
  if (!UUID.test(sessionId)) return null;
  const db = adminClient();
  const { data } = await db.from("table_sessions").select("*").eq("id", sessionId).eq("restaurant_id", r.id).eq("kind", "takeaway").maybeSingle();
  const s = data as SessionRow | null;
  if (!s) return null;
  const { data: orders } = await db.from("orders").select("*").eq("session_id", s.id).neq("status", "cancelled").order("created_at");
  const bill = await billFor({ restaurantId: r.id, sessionId: s.id, entryId: null, canRequest: true });
  return { number: s.takeaway_no ?? 0, name: s.customer_name, token: s.token, openedAt: Date.parse(s.opened_at), orders: ((orders ?? []) as Parameters<typeof toOrder>[0][]).map(toOrder), bill };
}

export const pickupPath = (slug: string, token: string) => `/r/${slug}/k/${token}`;

export interface PickupSnapshot {
  serverNow: number;
  channel: string;
  restaurant: PublicRestaurant;
  currency: string;
  number: number;
  stage: TakeawayStage;
  openedAt: number;
  orders: Order[];
  bill: Bill | null;
  method: PayMethod | null;
}

/** The customer's status page. No names or phone numbers: the token is the only key. */
export async function pickupSnapshot(token: string): Promise<PickupSnapshot | null> {
  if (!TOKEN.test(token)) return null;
  const db = adminClient();
  const { data } = await db
    .from("table_sessions")
    .select("*")
    .eq("token", token)
    .eq("kind", "takeaway")
    .gte("opened_at", new Date(Date.now() - PICKUP_HOURS * 3_600_000).toISOString())
    .maybeSingle();
  const s = data as SessionRow | null;
  if (!s) return null;
  const r = await getRestaurantById(s.restaurant_id);
  if (!r || r.suspended) return null;
  const { data: rows } = await db.from("orders").select("*").eq("session_id", s.id).order("created_at");
  const orders = ((rows ?? []) as Parameters<typeof toOrder>[0][]).map(toOrder);
  const bill = await billFor({ restaurantId: r.id, sessionId: s.id, entryId: null, canRequest: !s.closed_at });
  return {
    serverNow: Date.now(),
    channel: guestChannel(r.id),
    restaurant: toPublic(r),
    currency: currencyOf(r),
    number: s.takeaway_no ?? 0,
    stage: stageOfAll(orders, !!s.closed_at),
    openedAt: Date.parse(s.opened_at),
    orders: orders.filter((o) => o.status !== "cancelled"),
    bill,
    method: bill?.status === "paid" ? bill.method : null,
  };
}
