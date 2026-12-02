"use server";

import { redirect } from "next/navigation";
import { linkEvent, markCancelled, processEvent, recordManualPayment } from "@/lib/billing";
import { hqActor, logHq } from "@/lib/hq";

const requireAdmin = () => hqActor({ perm: "subscriptions" });

const back = (msg: string): never => redirect(`/hq/billing?msg=${encodeURIComponent(msg)}`);
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function manualPaymentAction(f: FormData) {
  const hq = await requireAdmin();
  const input = {
    slug: str(f, "slug"),
    months: Number(str(f, "months")),
    amount: Number(str(f, "amount")),
    currency: str(f, "currency").toUpperCase(),
    method: str(f, "method") || "bank_transfer",
    note: str(f, "note"),
    plan: str(f, "plan"),
  };
  const res = await recordManualPayment(input);
  await logHq(hq, res.ok ? "manual_payment" : "manual_payment_failed", { type: "restaurant", id: input.slug }, { ...input, invoice: res.ok ? res.value.number : null, error: res.ok ? null : res.error });
  back(res.ok ? `Recorded. Invoice ${res.value.number} issued.` : `Not recorded: ${res.error}`);
}

export async function linkEventAction(f: FormData) {
  const hq = await requireAdmin();
  const res = await linkEvent(str(f, "event"), str(f, "slug"));
  await logHq(hq, "payment_event_linked", { type: "restaurant", id: str(f, "slug") }, { event: str(f, "event"), ok: res.ok });
  back(res.ok ? `Linked. Last result: ${res.value.result} ${res.value.detail}` : `Not linked: ${res.error}`);
}

export async function reprocessAction(f: FormData) {
  const hq = await requireAdmin();
  const out = await processEvent(str(f, "event"));
  await logHq(hq, "payment_event_rerun", { type: "payment_event", id: str(f, "event") }, { result: out.result });
  back(`Re-run: ${out.result} ${out.detail}`);
}

export async function markCancelledAction(f: FormData) {
  const hq = await requireAdmin();
  const res = await markCancelled(str(f, "subscription"));
  await logHq(hq, "subscription_marked_cancelled", { type: "subscription", id: str(f, "subscription") }, { ok: res.ok });
  back(res.ok ? "Marked as cancelled." : `Not changed: ${res.error}`);
}
