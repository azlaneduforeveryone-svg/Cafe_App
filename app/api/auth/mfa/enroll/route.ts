import { createClient } from "@/lib/supabase/server";
import { fail, json } from "@/lib/api";
import { isDemoEmail } from "@/lib/demo";
import { needsCode, verifiedFactor } from "@/lib/mfa";

/** Starts turning two-factor on: returns the QR code and key to add to an authenticator app. */
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", 401);
  if (isDemoEmail(user.email)) return fail("demo_locked", 403);
  if (await needsCode(supabase)) return fail("code_required", 401);
  if (await verifiedFactor(supabase)) return fail("already_on", 409);

  // Clear any half-finished setup first, so only one pending authenticator exists.
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Table & Bell ${new Date().toISOString().slice(0, 10)}` });
  if (error || !data) {
    console.error("[tablepulse] mfa enroll failed:", error?.message);
    return fail("server_error", 500);
  }
  return json({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
}
