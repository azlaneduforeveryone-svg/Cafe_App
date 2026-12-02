import { requireHq } from "@/lib/hq";
import { getPlans } from "@/lib/plans";
import { approxText, money } from "@/lib/pricing";
import { safepayConfig } from "@/lib/safepay";
import { savePlanAction } from "./actions";

export const dynamic = "force-dynamic";

const dt = (ms: number | null) => (ms ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" }).format(new Date(ms)) : "never");

/**
 * The two subscription plans (Phase 15a). Anyone with Subscriptions can see them; only the HQ owner
 * can change them. A change applies to new checkouts only.
 */
export default async function HqPlansPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const hq = await requireHq({ perm: "subscriptions" });
  const { msg } = await searchParams;
  const plans = await getPlans();
  const fallback = safepayConfig().planIdPK;
  const field = "w-full border border-line rounded-lg px-2.5 py-1.5 bg-white disabled:bg-stone-50 disabled:text-stone-500";
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Plans</h1>
        <p className="text-stone-600 mt-1 max-w-2xl">
          Both plans have every feature; only the number of staff besides the owner differs. Prices are in PKR for every country. A change applies to new
          checkouts only: restaurants already subscribed keep the amount they signed up at. Every change is written to the audit log.
        </p>
      </div>
      {msg && <p className="rounded-xl border border-line bg-white px-4 py-3">{msg}</p>}
      {!hq.owner && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">You can see the plans. Only the HQ owner can change them.</p>}

      <div className="grid gap-4 md:grid-cols-2">
        {plans.map((p) => (
          <form key={p.code} action={savePlanAction} className="bg-white rounded-2xl border border-line p-5 space-y-3">
            <input type="hidden" name="code" value={p.code} />
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{p.code === "starter" ? "Starter" : "Business"}</h2>
              <span className="text-sm text-stone-500">
                {money(p.pricePKR, "PKR")} · {approxText(p.pricePKR)}
              </span>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-600">Price per month (PKR)</span>
              <input name="price" type="number" min={1} step="0.01" defaultValue={p.pricePKR} required disabled={!hq.owner} className={field} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-600">Staff besides the owner</span>
              <input name="staff" type="number" min={1} max={200} step={1} defaultValue={p.staffLimit} required disabled={!hq.owner} className={field} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-600">Safepay plan id</span>
              <input name="safepay" defaultValue={p.safepayPlanId} placeholder={p.code === "business" && fallback ? "empty = SAFEPAY_PLAN_ID_PK setting" : "not set: no card checkout for this plan"} disabled={!hq.owner} className={`${field} font-mono text-xs`} />
              <span className="block text-xs text-stone-500">
                Safepay charges a fixed amount per Safepay plan. After changing the price, create a matching plan in Safepay and paste its id here, or card checkout
                will charge the old amount.
              </span>
            </label>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs text-stone-500">
                Last changed {dt(p.updatedAt)}
                {p.updatedBy ? ` by ${p.updatedBy}` : ""}
              </span>
              {hq.owner && (
                <button type="submit" className="px-4 py-2 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-ink-2 transition-colors">
                  Save
                </button>
              )}
            </div>
          </form>
        ))}
      </div>
    </div>
  );
}
