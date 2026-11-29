import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { adminClient } from "./supabase/admin";
import { needsCode } from "./mfa";

/**
 * Table & Bell HQ: the company back office at /hq (Phase 10a).
 *
 *   HQ_OWNER_EMAIL   the main controller's login (server setting). Has every permission,
 *                    manages the team and reads the audit log. Not stored in the database.
 *   hq_staff         company employees and the boxes ticked for each.
 *
 * Every HQ page and action needs two-factor login (the session must be at aal2).
 * Someone who isn't HQ gets a plain 404, so the back office doesn't advertise itself.
 */

export const HQ_PERMS = ["clients", "subscriptions", "account_help", "invoices", "finance"] as const;
export type HqPerm = (typeof HQ_PERMS)[number];

export const HQ_PERM_INFO: Record<HqPerm, { label: string; help: string }> = {
  clients: { label: "Clients", help: "See all restaurants, set up new clients, send owner links." },
  subscriptions: { label: "Subscriptions", help: "Trials, plans, manual payments, cancellations, payment events." },
  account_help: { label: "Account help", help: "Send reset links, sign users out everywhere, remove a lost-phone 2FA." },
  invoices: { label: "Invoices", help: "See, resend and issue invoices and credit notes." },
  finance: { label: "Finance", help: "Accounts, expenses and financial reports." },
};

export const isHqPerm = (v: unknown): v is HqPerm => typeof v === "string" && (HQ_PERMS as readonly string[]).includes(v);

export interface HqContext {
  userId: string;
  email: string;
  name: string;
  owner: boolean;
  perms: HqPerm[];
  /** Two-factor done for this session. */
  mfa: boolean;
}

export const hqOwnerEmail = () => (process.env.HQ_OWNER_EMAIL ?? "").trim().toLowerCase();

type Lookup = { state: "anon" } | { state: "code" } | { state: "outsider" } | { state: "hq"; ctx: HqContext };

/** Who is asking, once per request. */
const lookup = cache(async (): Promise<Lookup> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { state: "anon" };
  if (await needsCode(supabase)) return { state: "code" };

  const email = (user.email ?? "").toLowerCase();
  const ownerEmail = hqOwnerEmail();
  const owner = !!ownerEmail && email === ownerEmail && !!user.email_confirmed_at;

  let name = "Owner";
  let perms: HqPerm[] = [...HQ_PERMS];
  if (!owner) {
    const { data: row } = await adminClient().from("hq_staff").select("name, perms, active").eq("user_id", user.id).maybeSingle();
    if (!row || !row.active) return { state: "outsider" };
    name = row.name as string;
    perms = ((row.perms as string[]) ?? []).filter(isHqPerm);
  }
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return { state: "hq", ctx: { userId: user.id, email, name, owner, perms, mfa: aal?.currentLevel === "aal2" } };
});

/** The HQ user, or null. Doesn't redirect. */
export async function currentHq(): Promise<HqContext | null> {
  const l = await lookup();
  return l.state === "hq" ? l.ctx : null;
}

export const hqCan = (ctx: HqContext, p: HqPerm) => ctx.owner || ctx.perms.includes(p);

type Need = { perm?: HqPerm; ownerOnly?: boolean; allowNoMfa?: boolean };

/**
 * Gate for every HQ page. Logged out → login, code missing → code step, not HQ → 404,
 * no two-factor yet → Security page, box not ticked → HQ overview.
 */
export async function requireHq(need: Need = {}): Promise<HqContext> {
  const l = await lookup();
  if (l.state === "anon") redirect("/hq/login");
  if (l.state === "code") redirect("/hq/login?step=code");
  if (l.state === "outsider") notFound();
  const ctx = l.ctx;
  if (!ctx.mfa && !need.allowNoMfa) redirect("/hq/security");
  if (need.ownerOnly && !ctx.owner) redirect("/hq");
  if (need.perm && !hqCan(ctx, need.perm)) redirect("/hq");
  return ctx;
}

/** Same gate for server actions: never redirects to a page, just refuses. */
export async function hqActor(need: Need = {}): Promise<HqContext> {
  const l = await lookup();
  if (l.state !== "hq") notFound();
  const ctx = l.ctx;
  if (!ctx.mfa || (need.ownerOnly && !ctx.owner) || (need.perm && !hqCan(ctx, need.perm))) notFound();
  return ctx;
}

/** Is this login an HQ user? Used to send HQ-only logins from /dashboard to /hq. */
export async function isHqLogin(userId: string, email: string | undefined): Promise<boolean> {
  const ownerEmail = hqOwnerEmail();
  if (ownerEmail && (email ?? "").toLowerCase() === ownerEmail) return true;
  const { data } = await adminClient().from("hq_staff").select("active").eq("user_id", userId).maybeSingle();
  return !!data?.active;
}

/** Writes one line to the audit log. Never throws: a logging hiccup must not undo the action, but it is reported. */
export async function logHq(
  ctx: HqContext,
  action: string,
  target?: { type: string; id: string; label?: string },
  details: Record<string, unknown> = {},
): Promise<void> {
  const { error } = await adminClient()
    .from("hq_audit")
    .insert({
      actor_id: ctx.userId,
      actor_email: ctx.email,
      action,
      target_type: target?.type ?? null,
      target_id: target?.id ?? null,
      target_label: target?.label ?? null,
      details,
    });
  if (error) console.error("[tablepulse] hq audit write failed:", action, error.message);
}

/** Ends every session of a login (used when an employee is deactivated, and by account help). */
export async function signOutEverywhere(userId: string): Promise<number> {
  const { data, error } = await adminClient().rpc("tp_sign_out_user", { p_user_id: userId });
  if (error) {
    console.error("[tablepulse] sign out user failed:", error.message);
    return -1;
  }
  return Number(data ?? 0);
}
