import { mayUseTable } from "@/lib/access";
import { logActivity } from "@/lib/activity";
import { fail, json, readBody, withStaff, withStaffWrite } from "@/lib/api";
import { counterOrder, counterSnapshot } from "@/lib/counter";

export const dynamic = "force-dynamic";

export async function GET() {
  return withStaff("orders.counter", async ({ restaurant }) => json(await counterSnapshot(restaurant)));
}

/** Staff take an order: { target: "takeaway", name? } | { target: "session", sessionId } | { target: "table", tableId }, plus { items, note? }. */
export async function POST(req: Request) {
  const body = await readBody(req);
  return withStaffWrite("orders.counter", async (ctx) => {
    // "Waiters see only their tables" also limits which tables they can order for.
    if (body.target === "table" && typeof body.tableId === "string" && !(await mayUseTable(ctx, body.tableId))) return fail("not_your_table", 403);
    const res = await counterOrder(ctx.restaurant, body);
    if (!res.ok) return fail(res.error, res.status);
    await logActivity(ctx, "counter_order", res.value.takeawayNo !== null ? `TA #${res.value.takeawayNo}` : "", { target: body.target, total: res.value.total });
    return json({ ok: true, ...res.value });
  });
}
