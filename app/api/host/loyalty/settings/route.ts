import { fail, json, readBody, withStaffWrite } from "@/lib/api";
import { saveLoyaltySettings } from "@/lib/loyalty";

export async function PUT(req: Request) {
  return withStaffWrite("loyalty.manage", async ({ restaurant }) => {
    const res = await saveLoyaltySettings(restaurant, await readBody(req));
    return res.ok ? json({ ok: true }) : fail(res.error, res.status);
  });
}
