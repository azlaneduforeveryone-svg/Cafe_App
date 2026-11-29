import { createClient } from "@/lib/supabase/server";
import { fail, json, readBody } from "@/lib/api";
import { checkCode, needsCode, verifiedFactor } from "@/lib/mfa";
import { overLimit, tooMany } from "@/lib/rateLimit";

/** Second login step: the 6-digit code after the password. { code } */
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("no_session", 401); // password step expired: log in again
  if (!(await needsCode(supabase))) return json({ ok: true });
  // 5 wrong codes in 15 minutes locks this account's code step (a code is only 6 digits).
  if (await overLimit({ key: `mfa:${user.id}`, windowSec: 900, max: 5 })) return tooMany(900);
  const factorId = await verifiedFactor(supabase);
  if (!factorId) return json({ ok: true });
  const r = await checkCode(supabase, factorId, (await readBody(req)).code);
  if (r === "wrong") return fail("wrong_code", 400);
  if (r === "error") return fail("server_error", 500);
  return json({ ok: true });
}
