import { logActivity } from "@/lib/activity";
import { fail, json, withStaff } from "@/lib/api";
import { markPrinted } from "@/lib/receipts";

type Ctx = { params: Promise<{ id: string }> };

/** Counts one print of a receipt. A second or later print is a copy and goes into the activity log. */
export async function POST(_req: Request, { params }: Ctx) {
  const { id } = await params;
  return withStaff("bills.pay", async (ctx) => {
    const res = await markPrinted(ctx.restaurant, id);
    if (!res) return fail("not_found", 404);
    if (res.prints > 1) await logActivity(ctx, "receipt_reprinted", `#${res.receiptNo ?? ""}`, { copy: res.prints - 1 });
    return json({ ok: true, prints: res.prints });
  });
}
