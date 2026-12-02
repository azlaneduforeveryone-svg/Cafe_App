"use server";

import { redirect } from "next/navigation";
import { hqActor } from "@/lib/hq";
import { isPlanCode, updatePlan } from "@/lib/plans";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** HQ owner saves one plan's price, staff limit and Safepay plan id. Logged in the audit log. */
export async function savePlanAction(f: FormData) {
  const hq = await hqActor({ ownerOnly: true });
  const code = str(f, "code");
  if (!isPlanCode(code)) redirect("/hq/plans?msg=" + encodeURIComponent("Unknown plan."));
  const res = await updatePlan(hq, code, { pricePKR: str(f, "price"), staffLimit: Number(str(f, "staff")), safepayPlanId: str(f, "safepay") });
  const text: Record<string, string> = {
    owner_only: "Only the HQ owner can change plans.",
    bad_price: "Price must be a positive amount in PKR, at most 2 decimals.",
    bad_limit: "Staff limit must be a whole number from 1 to 200.",
    bad_plan_id: "The Safepay plan id can't contain spaces.",
    server_error: "Couldn't save. Has migration 0039 been run?",
  };
  redirect("/hq/plans?msg=" + encodeURIComponent(res.ok ? `Saved ${code === "starter" ? "Starter" : "Business"}. New checkouts use the new values.` : (text[res.error] ?? res.error)));
}
