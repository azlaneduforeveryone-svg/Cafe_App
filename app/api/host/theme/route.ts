import { fail, json, readBody } from "@/lib/api";
import { getStaff } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";

/**
 * { theme: "warm" | "mono" }: saves the caller's own dashboard look (Phase 14a).
 * Any logged-in staff member may change their own look, so this needs no role permission.
 * It only ever writes the caller's own row.
 */
export async function POST(req: Request) {
  const ctx = await getStaff();
  if (!ctx) return fail("unauthorized", 401);
  const b = await readBody(req);
  const theme = b.theme === "mono" ? "mono" : b.theme === "warm" ? "warm" : null;
  if (!theme) return fail("bad_theme", 400);
  const { error } = await adminClient().from("staff").update({ ui_theme: theme }).eq("user_id", ctx.staff.userId);
  if (error) return fail("save_failed", 500);
  return json({ ok: true, theme });
}
