import { createClient } from "@/lib/supabase/server";
import { fail, json, readBody } from "@/lib/api";
import { checkCode, verifiedFactor } from "@/lib/mfa";
import { overLimit, tooMany } from "@/lib/rateLimit";

/** Turns two-factor off. Needs a current code, so a stolen password alone can't switch it off. { code } */
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", 401);
  if (await overLimit({ key: `mfa:${user.id}`, windowSec: 900, max: 5 })) return tooMany(900);
  const factorId = await verifiedFactor(supabase);
  if (!factorId) return json({ ok: true });
  const r = await checkCode(supabase, factorId, (await readBody(req)).code);
  if (r === "wrong") return fail("wrong_code", 400);
  if (r === "error") return fail("server_error", 500);
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) {
    console.error("[tablepulse] mfa unenroll failed:", error.message);
    return fail("server_error", 500);
  }
  return json({ ok: true });
}
