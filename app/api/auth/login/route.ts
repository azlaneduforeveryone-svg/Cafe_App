import { createClient } from "@/lib/supabase/server";
import { fail, json, readBody } from "@/lib/api";
import { loginEmailFor } from "@/lib/staff";
import { DEVICE_COOKIE } from "@/lib/kitchenDevice";
import { alreadyLimited, clientIp, overLimit, tooMany } from "@/lib/rateLimit";
import { cookies } from "next/headers";
import { needsCode } from "@/lib/mfa";

/** A plain HTML form post (page JavaScript not loaded yet) gets a redirect instead of JSON. */
const isFormPost = (req: Request) => !(req.headers.get("content-type") ?? "").includes("application/json");

export async function POST(req: Request) {
  const form = isFormPost(req);
  const back = (error: string) => Response.redirect(new URL(`/login?error=${error}`, req.url), 303);
  const b = await readBody(req);
  const raw = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 120) : "";
  const password = typeof b.password === "string" ? b.password : "";

  // Slow down password guessing (QA report NEW-01): only WRONG passwords count.
  //   - per account: 5 wrong in 15 minutes locks that account only
  //   - per connection: 50 wrong in 10 minutes, generous because a restaurant's staff share Wi-Fi
  // One person's typos never lock out a colleague's account.
  const ip = await clientIp();
  const limits = [
    { key: `login-fail-ip:${ip}`, windowSec: 600, max: 50 },
    ...(raw ? [{ key: `login-fail-acct:${raw}`, windowSec: 900, max: 5 }] : []),
  ];
  if (await alreadyLimited(...limits)) return form ? back("rate_limited") : tooMany(600);

  // "Email or mobile": staff invited by mobile log in with their number.
  const email = raw ? await loginEmailFor(raw) : null;
  if (!email || !password) {
    await overLimit(...limits);
    return form ? back("invalid") : fail("invalid", 401);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status !== 429) await overLimit(...limits); // count this wrong password
    const code =
      error.code === "email_not_confirmed" || /not confirmed/i.test(error.message)
        ? "not_confirmed"
        : error.status === 429
          ? "rate_limited"
          : "invalid";
    if (form) return back(code);
    return fail(code, code === "not_confirmed" ? 403 : code === "rate_limited" ? 429 : 401);
  }
  // A staff login on a kitchen display ends kitchen mode on this browser.
  (await cookies()).delete(DEVICE_COOKIE);
  // Two-factor on: the password was right, now the 6-digit code (QA report SEC-07).
  if (await needsCode(supabase)) return form ? Response.redirect(new URL("/login?step=code", req.url), 303) : json({ ok: true, mfa: true });
  return form ? Response.redirect(new URL("/dashboard", req.url), 303) : json({ ok: true });
}
