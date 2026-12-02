import { logActivity } from "@/lib/activity";
import { fail, json, readBody, withStaffWrite } from "@/lib/api";
import { takeawayAction } from "@/lib/counter";

type Ctx = { params: Promise<{ id: string }> };

/** A takeaway: { action: "collect" } once paid, or { action: "cancel" } while unpaid. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = await readBody(req);
  return withStaffWrite("orders.counter", async (ctx) => {
    const res = await takeawayAction(ctx.restaurant, id, body.action);
    if (!res.ok) return fail(res.error, res.status);
    await logActivity(ctx, body.action === "collect" ? "takeaway_collected" : "takeaway_cancelled", `TA #${res.value.number ?? ""}`);
    return json({ ok: true });
  });
}
