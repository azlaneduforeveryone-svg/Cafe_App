import { fail, json, readBody, withStaffWrite } from "@/lib/api";
import { saveBillTax } from "@/lib/billTax";

/** { inclusive, servicePct, taxes: [{ name, cash, card, onService }] } for guest bills. */
export async function PUT(req: Request) {
  const body = await readBody(req);
  return withStaffWrite("settings.manage", async ({ restaurant }) => {
    const res = await saveBillTax(restaurant, body);
    return res.ok ? json({ ok: true }) : fail(res.error, res.status);
  });
}
