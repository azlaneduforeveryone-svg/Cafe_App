import "server-only";
import { cache } from "react";
import { adminClient } from "./supabase/admin";
import { logHq, type HqContext } from "./hq";

/**
 * Table & Bell's two paid plans (Phase 15a). Prices live in the hq_plans table and are edited in
 * HQ, not in code. Both plans have every feature; only the number of staff besides the owner differs.
 * Every subscription is charged in PKR.
 *
 * A price change applies to new checkouts only: a subscription keeps the amount it started with.
 */

export const PLAN_CODES = ["starter", "business"] as const;
export type PlanCode = (typeof PLAN_CODES)[number];
export const isPlanCode = (v: unknown): v is PlanCode => typeof v === "string" && (PLAN_CODES as readonly string[]).includes(v);

export interface PlanInfo {
  code: PlanCode;
  pricePKR: number;
  /** Staff besides the owner. */
  staffLimit: number;
  /** Safepay's plan id for this price ("" = not set up yet, so no card checkout for this plan). */
  safepayPlanId: string;
  updatedAt: number | null;
  updatedBy: string;
}

/** Used only if the table is missing or empty (e.g. before migration 0039 runs). */
const DEFAULTS: Record<PlanCode, PlanInfo> = {
  starter: { code: "starter", pricePKR: 2999, staffLimit: 5, safepayPlanId: "", updatedAt: null, updatedBy: "" },
  business: { code: "business", pricePKR: 5499, staffLimit: 20, safepayPlanId: "", updatedAt: null, updatedBy: "" },
};

type Row = { code: string; price_pkr: string | number; staff_limit: number; safepay_plan_id: string; updated_at: string | null; updated_by: string };

/** Both plans, Starter first. Read once per request. */
export const getPlans = cache(async (): Promise<PlanInfo[]> => {
  const { data, error } = await adminClient().from("hq_plans").select("code, price_pkr, staff_limit, safepay_plan_id, updated_at, updated_by");
  const found = new Map<PlanCode, PlanInfo>();
  // Falling back to the built-in prices hides problems, so say so in the server log.
  if (error) console.error("[plans] could not read hq_plans, using built-in prices:", error.message);
  if (!error) {
    for (const r of (data ?? []) as Row[]) {
      if (!isPlanCode(r.code)) continue;
      found.set(r.code, {
        code: r.code,
        pricePKR: Number(r.price_pkr),
        staffLimit: r.staff_limit,
        safepayPlanId: r.safepay_plan_id ?? "",
        updatedAt: r.updated_at ? Date.parse(r.updated_at) : null,
        updatedBy: r.updated_by ?? "",
      });
    }
  }
  return PLAN_CODES.map((c) => found.get(c) ?? DEFAULTS[c]);
});

export async function getPlan(code: PlanCode): Promise<PlanInfo> {
  return (await getPlans()).find((p) => p.code === code) ?? DEFAULTS[code];
}

/** Every Safepay plan id we sell, so payment events for any of our plans are accepted. */
export async function knownSafepayPlanIds(fallback: string): Promise<Set<string>> {
  const ids = new Set((await getPlans()).map((p) => p.safepayPlanId).filter(Boolean));
  if (fallback) ids.add(fallback);
  return ids;
}

/**
 * HQ owner changes a plan's price, staff limit or Safepay plan id. Written to the audit log with the
 * old and new values. Does not touch existing subscriptions.
 */
export async function updatePlan(
  ctx: HqContext,
  code: PlanCode,
  input: { pricePKR: unknown; staffLimit: unknown; safepayPlanId: unknown },
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!ctx.owner) return { ok: false, error: "owner_only" };
  const price = Number(input.pricePKR);
  const limit = Number(input.staffLimit);
  const planId = typeof input.safepayPlanId === "string" ? input.safepayPlanId.trim() : "";
  if (!Number.isFinite(price) || price <= 0 || price >= 10_000_000 || Math.round(price * 100) !== price * 100) return { ok: false, error: "bad_price" };
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) return { ok: false, error: "bad_limit" };
  if (planId.length > 120 || /\s/.test(planId)) return { ok: false, error: "bad_plan_id" };

  const before = await getPlan(code);
  const { error } = await adminClient()
    .from("hq_plans")
    .upsert({ code, price_pkr: price, staff_limit: limit, safepay_plan_id: planId, updated_at: new Date().toISOString(), updated_by: ctx.email });
  if (error) {
    console.error("[plans] could not save plan:", error.message);
    return { ok: false, error: "server_error" };
  }
  await logHq(ctx, "plan_updated", { type: "plan", id: code, label: code }, {
    price_pkr: { from: before.pricePKR, to: price },
    staff_limit: { from: before.staffLimit, to: limit },
    safepay_plan_id: { from: before.safepayPlanId, to: planId },
  });
  return { ok: true };
}
