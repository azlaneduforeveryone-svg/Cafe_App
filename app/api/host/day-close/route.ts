import { logActivity } from "@/lib/activity";
import { fail, json, readBody, withStaffWrite } from "@/lib/api";
import { closeDay } from "@/lib/dayClose";
import { isDemoRestaurant } from "@/lib/demo";

/** { day, openingFloat, paidOut, paidOutNote, counted, note } closes the till for that business day. */
export async function POST(req: Request) {
  const body = await readBody(req);
  return withStaffWrite("cash.close", async (ctx) => {
    // A close is permanent; on the shared demo one visitor would lock the day for everyone after them.
    if (isDemoRestaurant(ctx.restaurant)) return fail("demo_locked", 403);
    const res = await closeDay(ctx.restaurant, ctx.staff, body);
    if (!res.ok) return fail(res.error, res.status);
    await logActivity(ctx, "day_closed", res.value.day, { expected: res.value.expected, counted: res.value.counted, difference: res.value.difference });
    return json({ ok: true, close: res.value });
  });
}
