import { createClient } from "@/lib/supabase/server";
import { fail, json } from "@/lib/api";
import { isDemoEmail } from "@/lib/demo";
import { needsCode } from "@/lib/mfa";

/** Signs this account out on every device (lost tablet, someone left with the password). */
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", 401);
  // The shared demo login stays usable for everyone else.
  if (await needsCode(supabase)) return fail("code_required", 401);
  if (isDemoEmail(user.email)) return fail("demo_locked", 403);
  await supabase.auth.signOut({ scope: "global" });
  return json({ ok: true });
}
