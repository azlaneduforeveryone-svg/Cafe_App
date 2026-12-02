import { logActivity } from "@/lib/activity";
import { fail, json, withStaffWrite } from "@/lib/api";
import { isDemoRestaurant } from "@/lib/demo";
import { applyImport, MAX_FILE_BYTES, planImport, readUpload } from "@/lib/menuIO";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * multipart: file (.xlsx or .csv), apply ("1" saves; anything else only checks).
 * Checking returns the counts and every row problem; saving refuses while any problem remains.
 */
export async function POST(req: Request) {
  return withStaffWrite("menu.edit", async (ctx) => {
    if (isDemoRestaurant(ctx.restaurant)) return fail("demo_locked", 403);
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!file || typeof file === "string") return fail("no_file", 400);
    if (file.size > MAX_FILE_BYTES) return fail("file_too_big", 413);
    const read = await readUpload(file.name, Buffer.from(await file.arrayBuffer()));
    if (!read.ok) return fail(read.error, 400);
    const plan = await planImport(ctx.restaurant, read.rows);
    const summary = { rows: read.rows.length, creates: plan.creates, updates: plan.updates, newCategories: plan.newCategories, errors: plan.errors.slice(0, 100), errorCount: plan.errors.length };
    if (form?.get("apply") !== "1") return json({ ok: true, checked: true, ...summary });
    const res = await applyImport(ctx.restaurant, plan);
    if (!res.ok) return fail(res.error, res.error === "has_errors" ? 400 : 409);
    await logActivity(ctx, "menu_imported", file.name.slice(0, 60), { created: res.created, updated: res.updated, categories: res.categories });
    return json({ applied: true, ...summary, ...res });
  });
}
