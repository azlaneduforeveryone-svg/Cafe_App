import "server-only";
import { createClient as plainClient } from "@supabase/supabase-js";
import { adminClient } from "./supabase/admin";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "./supabase/env";
import { DEMO_SLUG, isDemoEmail } from "./demo";
import { hqOwnerEmail, logHq, signOutEverywhere, type HqContext } from "./hq";
import { siteOrigin } from "./locale";
import { broadcastChange } from "./realtime";
import { PHONE_DOMAIN } from "./staff";

/**
 * HQ, Phase 10b: find any restaurant, change its trial / Pro / suspension, and help its
 * staff get back into their accounts. Every change is written to the HQ audit log.
 *
 * Account help never shows a password or a login link to the HQ employee: reset links go
 * by email straight to the account's own address, so nobody at HQ can take over an account.
 */

type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });
const ok = <T,>(value: T): Result<T> => ({ ok: true, value });

export type ClientStatus = "suspended" | "paid" | "comp" | "trial" | "free";
export type ClientListRow = {
  id: string;
  slug: string;
  name: string;
  country: string;
  city: string;
  createdAt: number;
  status: ClientStatus;
  until: number | null;
};

type Row = {
  id: string;
  slug: string;
  name: string;
  country: string;
  city: string | null;
  plan: string;
  pro_until: string | null;
  trial_ends_at: string | null;
  created_at: string;
  suspended_at: string | null;
};

function statusOf(r: Row, now = Date.now()): { status: ClientStatus; until: number | null } {
  const pro = r.pro_until ? Date.parse(r.pro_until) : null;
  const trial = r.trial_ends_at ? Date.parse(r.trial_ends_at) : null;
  if (r.suspended_at) return { status: "suspended", until: null };
  if (pro && pro > now) return { status: "paid", until: pro };
  if (r.plan === "pro") return { status: "comp", until: null };
  if (trial && trial > now) return { status: "trial", until: trial };
  return { status: "free", until: null };
}

const COLS = "id, slug, name, country, city, plan, pro_until, trial_ends_at, created_at, suspended_at";

export async function searchClients(q: string, status: string): Promise<ClientListRow[]> {
  let query = adminClient().from("restaurants").select(COLS).order("created_at", { ascending: false }).limit(200);
  const term = q.trim().replace(/[%,()*]/g, " ").slice(0, 60);
  if (term) query = query.or(`name.ilike.%${term}%,slug.ilike.%${term}%,city.ilike.%${term}%`);
  const { data } = await query;
  const rows = ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    country: r.country,
    city: r.city ?? "",
    createdAt: Date.parse(r.created_at),
    ...statusOf(r),
  }));
  return status ? rows.filter((r) => r.status === status) : rows;
}

export type ClientStaff = {
  userId: string;
  name: string;
  role: string;
  login: string;
  loginType: "email" | "phone";
  lastSignIn: number | null;
  mfa: boolean;
};
export type ClientInvoice = { id: string; number: string; issuedAt: number; total: number; currency: string; status: string; method: string };
export type ClientDetail = ClientListRow & {
  plan: string;
  trialEndsAt: number | null;
  proUntil: number | null;
  suspendedAt: number | null;
  suspendedReason: string;
  demo: boolean;
  staff: ClientStaff[];
  invoices: ClientInvoice[];
  subscription: { status: string; provider: string; periodEnd: number | null } | null;
};

const loginOf = (email: string): { login: string; loginType: "email" | "phone" } =>
  email.endsWith(`@${PHONE_DOMAIN}`) ? { login: `+${email.slice(1, email.indexOf("@"))}`, loginType: "phone" } : { login: email, loginType: "email" };

export async function clientDetail(id: string): Promise<ClientDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = adminClient();
  const { data: r } = await db.from("restaurants").select(`${COLS}, suspended_reason`).eq("id", id).maybeSingle();
  if (!r) return null;
  const row = r as Row & { suspended_reason: string };
  const [{ data: staffRows }, { data: inv }, { data: sub }] = await Promise.all([
    db.from("staff").select("user_id, name, role").eq("restaurant_id", id).order("role"),
    db.from("invoices").select("id, number, issued_at, total, currency, status, method").eq("restaurant_id", id).order("issued_at", { ascending: false }).limit(50),
    db.from("subscriptions").select("status, provider, current_period_end").eq("restaurant_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const staff: ClientStaff[] = [];
  for (const s of (staffRows ?? []) as { user_id: string; name: string; role: string }[]) {
    const { data: u } = await db.auth.admin.getUserById(s.user_id);
    const user = u?.user;
    staff.push({
      userId: s.user_id,
      name: s.name,
      role: s.role,
      ...loginOf(user?.email ?? ""),
      lastSignIn: user?.last_sign_in_at ? Date.parse(user.last_sign_in_at) : null,
      mfa: !!user?.factors?.some((f) => f.status === "verified"),
    });
  }
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    country: row.country,
    city: row.city ?? "",
    createdAt: Date.parse(row.created_at),
    ...statusOf(row),
    plan: row.plan,
    trialEndsAt: row.trial_ends_at ? Date.parse(row.trial_ends_at) : null,
    proUntil: row.pro_until ? Date.parse(row.pro_until) : null,
    suspendedAt: row.suspended_at ? Date.parse(row.suspended_at) : null,
    suspendedReason: row.suspended_reason ?? "",
    demo: row.slug === DEMO_SLUG,
    staff,
    invoices: ((inv ?? []) as { id: string; number: string; issued_at: string; total: number; currency: string; status: string; method: string }[]).map((i) => ({
      id: i.id,
      number: i.number,
      issuedAt: Date.parse(i.issued_at),
      total: Number(i.total),
      currency: i.currency,
      status: i.status,
      method: i.method,
    })),
    subscription: sub ? { status: sub.status as string, provider: sub.provider as string, periodEnd: sub.current_period_end ? Date.parse(sub.current_period_end as string) : null } : null,
  };
}

// ---------------------------------------------------------------------------
// Subscriptions (permission: subscriptions)
// ---------------------------------------------------------------------------

async function restaurantFor(id: string) {
  const { data } = await adminClient().from("restaurants").select("id, slug, name, plan, trial_ends_at, suspended_at").eq("id", id).maybeSingle();
  return data as { id: string; slug: string; name: string; plan: string; trial_ends_at: string | null; suspended_at: string | null } | null;
}
const target = (r: { id: string; name: string }) => ({ type: "restaurant", id: r.id, label: r.name });

export async function extendTrial(ctx: HqContext, id: string, days: number): Promise<Result> {
  if (!Number.isInteger(days) || days < 1 || days > 90) return fail("bad_days");
  const r = await restaurantFor(id);
  if (!r) return fail("not_found");
  const from = Math.max(Date.now(), r.trial_ends_at ? Date.parse(r.trial_ends_at) : 0);
  const until = new Date(from + days * 86_400_000).toISOString();
  const { error } = await adminClient().from("restaurants").update({ trial_ends_at: until }).eq("id", id);
  if (error) return fail("server_error");
  await broadcastChange(id);
  await logHq(ctx, "trial_extended", target(r), { days, before: r.trial_ends_at, after: until });
  return ok(undefined);
}

/** Free Pro with no end date ("comp"), or back to the normal rules. Paid time and trials are not touched. */
export async function setComp(ctx: HqContext, id: string, on: boolean, reason: string): Promise<Result> {
  const why = reason.trim().slice(0, 300);
  if (on && !why) return fail("reason");
  const r = await restaurantFor(id);
  if (!r) return fail("not_found");
  const plan = on ? "pro" : "free";
  if (r.plan === plan) return ok(undefined);
  const { error } = await adminClient().from("restaurants").update({ plan }).eq("id", id);
  if (error) return fail("server_error");
  await broadcastChange(id);
  await logHq(ctx, on ? "comp_pro_given" : "comp_pro_removed", target(r), { reason: why });
  return ok(undefined);
}

export async function setSuspended(ctx: HqContext, id: string, on: boolean, reason: string): Promise<Result> {
  const why = reason.trim().slice(0, 300);
  if (on && !why) return fail("reason");
  const r = await restaurantFor(id);
  if (!r) return fail("not_found");
  if (r.slug === DEMO_SLUG) return fail("demo");
  const { error } = await adminClient()
    .from("restaurants")
    .update(on ? { suspended_at: new Date().toISOString(), suspended_reason: why } : { suspended_at: null, suspended_reason: "" })
    .eq("id", id);
  if (error) return fail("server_error");
  await broadcastChange(id);
  await logHq(ctx, on ? "restaurant_suspended" : "restaurant_restored", target(r), on ? { reason: why } : { was_suspended_at: r.suspended_at });
  return ok(undefined);
}

// ---------------------------------------------------------------------------
// Account help (permission: account_help)
// ---------------------------------------------------------------------------

/**
 * The login must belong to this restaurant's staff, and must never be an HQ login, the HQ
 * owner, or the shared demo login: account help can't be turned on HQ itself.
 */
async function helpTarget(restaurantId: string, userId: string) {
  const db = adminClient();
  const { data: s } = await db.from("staff").select("user_id, name, role, restaurant:restaurants(id, name)").eq("user_id", userId).eq("restaurant_id", restaurantId).maybeSingle();
  if (!s) return null;
  const [{ data: h }, { data: u }] = await Promise.all([db.from("hq_staff").select("user_id").eq("user_id", userId).maybeSingle(), db.auth.admin.getUserById(userId)]);
  const email = (u?.user?.email ?? "").toLowerCase();
  if (h || !email || email === hqOwnerEmail() || isDemoEmail(email)) return "protected" as const;
  const rest = s.restaurant as unknown as { id: string; name: string };
  return { userId, email, name: s.name as string, role: s.role as string, restaurant: rest };
}

const helpLabel = (t: { name: string; role: string; restaurant: { name: string } }) => `${t.name} (${t.role}, ${t.restaurant.name})`;

/** Supabase sends its normal reset email to the account's own address. Phone logins have no mailbox. */
export async function sendResetEmail(ctx: HqContext, restaurantId: string, userId: string): Promise<Result> {
  const t = await helpTarget(restaurantId, userId);
  if (!t) return fail("not_found");
  if (t === "protected") return fail("protected");
  if (t.email.endsWith(`@${PHONE_DOMAIN}`)) return fail("phone_login");
  const anon = plainClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await anon.auth.resetPasswordForEmail(t.email, { redirectTo: `${await siteOrigin()}/auth/confirm?next=/reset-password` });
  if (error) return fail(error.status === 429 ? "rate_limited" : "server_error");
  await logHq(ctx, "reset_email_sent", { type: "user", id: userId, label: helpLabel(t) }, { restaurant_id: restaurantId });
  return ok(undefined);
}

export async function signOutStaff(ctx: HqContext, restaurantId: string, userId: string, reason: string): Promise<Result<number>> {
  const t = await helpTarget(restaurantId, userId);
  if (!t) return fail("not_found");
  if (t === "protected") return fail("protected");
  const n = await signOutEverywhere(userId);
  if (n < 0) return fail("server_error");
  await logHq(ctx, "user_signed_out_everywhere", { type: "user", id: userId, label: helpLabel(t) }, { restaurant_id: restaurantId, sessions_ended: n, reason: reason.trim().slice(0, 300) });
  return ok(n);
}

/**
 * Lost phone: removes the authenticator so the next login is password only, and signs the
 * account out everywhere. A reason is required (what was checked to confirm it is really them).
 */
export async function removeTwoFactor(ctx: HqContext, restaurantId: string, userId: string, reason: string): Promise<Result<number>> {
  const why = reason.trim().slice(0, 300);
  if (why.length < 10) return fail("reason");
  const t = await helpTarget(restaurantId, userId);
  if (!t) return fail("not_found");
  if (t === "protected") return fail("protected");
  const db = adminClient();
  const { data, error } = await db.auth.admin.mfa.listFactors({ userId });
  if (error) return fail("server_error");
  const factors = data?.factors ?? [];
  if (!factors.length) return fail("no_factor");
  for (const f of factors) {
    const { error: e } = await db.auth.admin.mfa.deleteFactor({ userId, id: f.id });
    if (e) return fail("server_error");
  }
  const n = await signOutEverywhere(userId);
  await logHq(ctx, "two_factor_removed", { type: "user", id: userId, label: helpLabel(t) }, { restaurant_id: restaurantId, factors: factors.length, sessions_ended: n, reason: why });
  return ok(factors.length);
}
