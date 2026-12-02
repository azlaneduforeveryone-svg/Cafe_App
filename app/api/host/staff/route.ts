import { fail, json, readBody, withStaff, withStaffWrite } from "@/lib/api";
import { changeRole, createInvite, listStaff, removeStaff, revokeInvite, setReopenGrant, setWaiterScope } from "@/lib/staff";

export async function GET() {
  return withStaff("staff.manage", async (ctx) => json(await listStaff(ctx)));
}

/**
 * { action: "invite", name, role, contact }  → one-time link + WhatsApp / email share link
 * { action: "role", userId, role }
 * { action: "remove", userId }
 * { action: "revoke", inviteId }
 * { action: "scope", scope: "all" | "assigned" }
 * { action: "reopen_grant", userId, on: true | false }  (owner only: one-time 2-hour permission to reopen a day close)
 */
export async function POST(req: Request) {
  return withStaffWrite("staff.manage", async (ctx) => {
    const b = await readBody(req);
    const res =
      b.action === "invite"
        ? await createInvite(ctx, b)
        : b.action === "role"
          ? await changeRole(ctx, String(b.userId ?? ""), b.role)
          : b.action === "remove"
            ? await removeStaff(ctx, String(b.userId ?? ""))
            : b.action === "revoke"
              ? await revokeInvite(ctx, String(b.inviteId ?? ""))
              : b.action === "scope"
                ? await setWaiterScope(ctx, b.scope)
                : b.action === "reopen_grant"
                  ? await setReopenGrant(ctx, String(b.userId ?? ""), b.on === true)
                  : null;
    if (!res) return fail("bad_action", 400);
    return res.ok ? json({ ok: true, ...(res.value ?? {}) }) : fail(res.error, res.status);
  });
}
