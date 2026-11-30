import { fail, json, readBody, withStaff } from "@/lib/api";
import { saveBillTax } from "@/lib/billTax";

/** { inclusive, servicePct, taxes: [{ name, cash, card, onService }] } for guest bills. */
export async function PUT(req: Request) {
  const body = await readBody(req);
  return withStaff("settings.manage", async ({ restaurant }) => {
    const res = await saveBillTax(restaurant, body);
    return res.ok ? json({ ok: true }) : fail(res.error, res.status);
  });
}
