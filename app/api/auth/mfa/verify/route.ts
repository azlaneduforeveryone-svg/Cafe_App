import { createClient } from "@/lib/supabase/server";
import { fail, json, readBody } from "@/lib/api";
import { checkCode } from "@/lib/mfa";
import { overLimit, tooMany } from "@/lib/rateLimit";

/** Finishes turning two-factor on: the first code from the app proves it was set up. { factorId, code } */
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", 401);
  if (await overLimit({ key: `mfa:${user.id}`, windowSec: 900, max: 8 })) return tooMany(900);
  const b = await readBody(req);
  const factorId = typeof b.factorId === "string" ? b.factorId : "";
  if (!factorId) return fail("fields", 400);
  const r = await checkCode(supabase, factorId, b.code);
  if (r === "wrong") return fail("wrong_code", 400);
  if (r === "error") return fail("server_error", 500);
  return json({ ok: true });
}
