import "server-only";
import { adminClient } from "./supabase/admin";
import { hqOwnerEmail, isHqPerm, logHq, signOutEverywhere, type HqContext, type HqPerm } from "./hq";
import { siteOrigin } from "./locale";

/** HQ team management (owner only): add employees, set their boxes, switch them off. */

export type TeamMember = { userId: string; email: string; name: string; perms: HqPerm[]; active: boolean; createdAt: string };
export type SetupLink = { email: string; name: string; link: string; mailto: string };
type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cleanPerms = (v: unknown[]): HqPerm[] => [...new Set(v.filter(isHqPerm))];

export async function listTeam(): Promise<TeamMember[]> {
  const { data } = await adminClient().from("hq_staff").select("user_id, email, name, perms, active, created_at").order("created_at");
  return (data ?? []).map((r) => ({
    userId: r.user_id as string,
    email: r.email as string,
    name: r.name as string,
    perms: cleanPerms((r.perms as string[]) ?? []),
    active: r.active as boolean,
    createdAt: r.created_at as string,
  }));
}

/**
 * A one-time "set your password" link for an HQ login. It is a Supabase recovery link,
 * so it works on any device and expires after the project's email-link lifetime (1 hour by default).
 */
async function setupLink(email: string, name: string): Promise<Result<{ userId: string; link: SetupLink }>> {
  const { data, error } = await adminClient().auth.admin.generateLink({ type: "recovery", email });
  if (error || !data?.properties?.hashed_token || !data.user) return fail("link_failed");
  const link = `${await siteOrigin()}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery`;
  const body = `Hello ${name},\n\nYou have been given access to Table & Bell HQ. Open this link within 1 hour to set your password:\n${link}\n\nThen log in at ${await siteOrigin()}/hq and turn on two-factor login.`;
  const mailto = `mailto:${email}?subject=${encodeURIComponent("Your Table & Bell HQ access")}&body=${encodeURIComponent(body)}`;
  return { ok: true, value: { userId: data.user.id, link: { email, name, link, mailto } } };
}

export async function addMember(ctx: HqContext, input: { email: string; name: string; perms: unknown[] }): Promise<Result<SetupLink>> {
  const email = input.email.trim().toLowerCase().slice(0, 120);
  const name = input.name.trim().slice(0, 80);
  const perms = cleanPerms(input.perms);
  if (!EMAIL.test(email) || !name) return fail("fields");
  if (email === hqOwnerEmail()) return fail("is_owner");
  const db = adminClient();

  // New login, or an existing one (then it must not be a restaurant login: HQ and client accounts stay separate).
  const created = await db.auth.admin.createUser({ email, email_confirm: true });
  if (created.error && !/already|exists|registered/i.test(created.error.message)) return fail("server_error");
  const sl = await setupLink(email, name);
  if (!sl.ok) return sl;
  const userId = sl.value.userId;
  if (!created.data?.user) {
    const { data: s } = await db.from("staff").select("user_id").eq("user_id", userId).maybeSingle();
    if (s) return fail("restaurant_login");
    const { data: h } = await db.from("hq_staff").select("user_id").eq("user_id", userId).maybeSingle();
    if (h) return fail("already_member");
  }
  const { error } = await db.from("hq_staff").insert({ user_id: userId, email, name, perms, created_by: ctx.userId });
  if (error) {
    console.error("[tablepulse] hq_staff insert failed:", error.message);
    // Don't leave a login behind that nobody can use.
    if (created.data?.user) await db.auth.admin.deleteUser(userId).catch(() => {});
    return fail("server_error");
  }
  await logHq(ctx, "team_member_added", { type: "hq_staff", id: userId, label: email }, { name, perms });
  return { ok: true, value: sl.value.link };
}

export async function updateMember(ctx: HqContext, userId: string, input: { name: string; perms: unknown[] }): Promise<Result> {
  const db = adminClient();
  const { data: before } = await db.from("hq_staff").select("email, name, perms").eq("user_id", userId).maybeSingle();
  if (!before) return fail("not_found");
  const name = input.name.trim().slice(0, 80) || (before.name as string);
  const perms = cleanPerms(input.perms);
  const same = name === before.name && [...perms].sort().join() === [...((before.perms as string[]) ?? [])].sort().join();
  if (same) return { ok: true, value: undefined }; // nothing changed: nothing to save or log
  const { error } = await db.from("hq_staff").update({ name, perms, updated_at: new Date().toISOString() }).eq("user_id", userId);
  if (error) return fail("server_error");
  await logHq(ctx, "team_member_updated", { type: "hq_staff", id: userId, label: before.email as string }, { before: { name: before.name, perms: before.perms }, after: { name, perms } });
  return { ok: true, value: undefined };
}

/** Off: the login stops opening HQ at once and every device is signed out. On: access comes back as it was. */
export async function setMemberActive(ctx: HqContext, userId: string, active: boolean): Promise<Result> {
  const db = adminClient();
  const { data: row } = await db.from("hq_staff").select("email").eq("user_id", userId).maybeSingle();
  if (!row) return fail("not_found");
  const { error } = await db.from("hq_staff").update({ active, updated_at: new Date().toISOString() }).eq("user_id", userId);
  if (error) return fail("server_error");
  const sessions = active ? 0 : await signOutEverywhere(userId);
  await logHq(ctx, active ? "team_member_reactivated" : "team_member_deactivated", { type: "hq_staff", id: userId, label: row.email as string }, active ? {} : { sessions_ended: sessions });
  return { ok: true, value: undefined };
}

export async function newSetupLink(ctx: HqContext, userId: string): Promise<Result<SetupLink>> {
  const { data: row } = await adminClient().from("hq_staff").select("email, name, active").eq("user_id", userId).maybeSingle();
  if (!row) return fail("not_found");
  if (!row.active) return fail("inactive");
  const sl = await setupLink(row.email as string, row.name as string);
  if (!sl.ok) return sl;
  await logHq(ctx, "team_member_setup_link", { type: "hq_staff", id: userId, label: row.email as string });
  return { ok: true, value: sl.value.link };
}
