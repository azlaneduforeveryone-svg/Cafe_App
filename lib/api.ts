import "server-only";
import { getStaff, type StaffContext } from "./auth";
import { can, type Permission } from "./permissions";

export const json = (data: unknown, status = 200) => Response.json(data, { status });
export const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    // Plain HTML form posts (before the page's JavaScript has loaded) arrive form-encoded.
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
      return Object.fromEntries((await req.formData()).entries());
    }
    const b = await req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * Runs the handler only for a logged-in staff member whose role has this permission.
 * Every staff route must name one: the role table in lib/permissions.ts decides.
 */
export async function withStaff(permission: Permission | Permission[], handler: (ctx: StaffContext) => Response | Promise<Response>) {
  const ctx = await getStaff();
  if (!ctx) return fail("unauthorized", 401);
  if (ctx.restaurant.suspended) return fail("suspended", 403);
  const needed = Array.isArray(permission) ? permission : [permission];
  if (!needed.some((p) => can(ctx.staff.role, p))) return fail("forbidden", 403);
  return handler(ctx);
}

/**
 * withStaff for routes that change something (Phase 15b). When the restaurant is locked (trial over
 * and the 3 grace days passed, not paid) the change is refused with 402 subscription_required.
 * Staff can still read, print old receipts, export reports and pay (those routes use withStaff).
 */
export async function withStaffWrite(permission: Permission | Permission[], handler: (ctx: StaffContext) => Response | Promise<Response>) {
  return withStaff(permission, (ctx) => (ctx.restaurant.locked ? fail("subscription_required", 402) : handler(ctx)));
}
