import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Two-factor login with an authenticator app (Supabase Auth MFA, TOTP). QA report SEC-07.
 * A session that passed only the password is "aal1"; after the 6-digit code it is "aal2".
 * Anyone who turned two-factor on must reach aal2 before any staff page or API works.
 */

/** True when this session still owes the 6-digit code. */
export async function needsCode(supabase: SupabaseClient): Promise<boolean> {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.nextLevel === "aal2" && data.currentLevel !== "aal2";
}

/** The user's verified authenticator, if two-factor is on. */
export async function verifiedFactor(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase.auth.mfa.listFactors();
  return data?.totp?.find((f) => f.status === "verified")?.id ?? null;
}

/** Checks a 6-digit code against the user's authenticator; upgrades the session to aal2. */
export async function checkCode(supabase: SupabaseClient, factorId: string, code: unknown): Promise<"ok" | "wrong" | "error"> {
  const c = typeof code === "string" ? code.replace(/\s+/g, "") : "";
  if (!/^\d{6}$/.test(c)) return "wrong";
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: c });
  if (!error) return "ok";
  return error.code === "mfa_verification_failed" || /invalid|expired/i.test(error.message) ? "wrong" : "error";
}
