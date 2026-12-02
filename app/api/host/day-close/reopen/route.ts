import { logActivity } from "@/lib/activity";
import { fail, json, readBody, withStaffWrite } from "@/lib/api";
import { reopenDay } from "@/lib/dayClose";
import { isDemoRestaurant } from "@/lib/demo";
import { can } from "@/lib/permissions";

/** { day, reason }: reopens that day's close. Owner and manager on their role; others need the owner's one-time permission. */
export async function POST(req: Request) {
  const body = await readBody(req);
  return withStaffWrite("cash.close", async (ctx) => {
    if (isDemoRestaurant(ctx.restaurant)) return fail("demo_locked", 403);
    const res = await reopenDay(ctx.restaurant, ctx.staff, can(ctx.staff.role, "cash.reopen"), body);
    if (!res.ok) return fail(res.error, res.status);
    await logActivity(ctx, "day_reopened", res.value.day, { reason: res.value.reopenReason, counted: res.value.counted, difference: res.value.difference });
    return json({ ok: true });
  });
}
