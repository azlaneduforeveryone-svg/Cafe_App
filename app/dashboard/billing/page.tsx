import { approxText } from "@/lib/pricing";
import { HostTopBar } from "@/components/HostTopBar";
import { LocaleRoot } from "@/components/LocaleRoot";
import { BillingView } from "@/components/host/BillingView";
import { ContactEmails } from "@/components/ContactEmails";
import { requireStaff } from "@/lib/auth";
import { accessOf, billingConfig, canPayOnline, latestSubscription, listInvoices, paymentsLive } from "@/lib/billing";
import { getPlans } from "@/lib/plans";
import { safepayConfig } from "@/lib/safepay";
import { adminClient } from "@/lib/supabase/admin";
import { fmt } from "@/lib/format";
import { dict } from "@/lib/i18n";
import { hostLocale } from "@/lib/locale";
import { FREE_LIMIT } from "@/lib/queue";

export const dynamic = "force-dynamic";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const { staff, restaurant: r } = await requireStaff("billing.manage");
  const locale = await hostLocale();
  const t = dict(locale);
  const { checkout } = await searchParams;
  const [sub, invoices, plans, staffRows] = await Promise.all([
    latestSubscription(r.id),
    listInvoices(r.id),
    getPlans(),
    adminClient().from("staff").select("user_id", { count: "exact", head: true }).eq("restaurant_id", r.id).neq("role", "owner"),
  ]);
  const fallbackPlanId = safepayConfig().planIdPK;
  const cfg = billingConfig();
  const access = accessOf(r);

  return (
    <LocaleRoot locale={locale}>
      <HostTopBar t={t} locale={locale} restaurant={r} active="plans" />
      <BillingView
        t={t}
        locale={locale}
        access={access}
        trialEnded={access.kind === "free" && r.trialEndsAt !== null}
        locked={r.locked}
        lockAt={r.lockAt}
        sub={sub ? { status: sub.status, provider: sub.provider, cancelRequestedAt: sub.cancelRequestedAt, currentPeriodEnd: sub.currentPeriodEnd } : null}
        invoices={invoices.map((i) => ({ id: i.id, number: i.number, issuedAt: i.issuedAt, periodStart: i.periodStart, periodEnd: i.periodEnd, total: i.total, currency: i.currency }))}
        plans={plans.map((pl) => ({
          code: pl.code,
          price: pl.pricePKR,
          currency: "PKR",
          staffLimit: pl.staffLimit,
          approx: r.country === "PK" ? null : `${approxText(pl.pricePKR)} · ${t.billChargedPkr}`,
          // Card checkout needs a Safepay plan for this price (Business falls back to the server setting).
          canCheckout: !!(pl.safepayPlanId || (pl.code === "business" && fallbackPlanId)),
        }))}
        currentPlan={access.kind === "free" ? null : r.planTier}
        staffCount={staffRows.count ?? 0}
        taxNote={cfg.taxRate ? fmt(t.billIncludesTax, { label: `${cfg.taxLabel} ${cfg.taxRate}%` }) : null}
        canPayOnline={canPayOnline(r.country)}
        paymentsLive={paymentsLive()}
        timeZone={r.country === "SA" ? "Asia/Riyadh" : "Asia/Karachi"}
        isOwner={staff.role === "owner"}
        contact={cfg.salesContact}
        freeLimit={FREE_LIMIT}
        checkout={checkout === "return" || checkout === "cancelled" ? checkout : null}
      />
      <section className="max-w-3xl mx-auto px-4 pb-10 space-y-3">
        <h2 className="text-sm font-semibold">{t.helpTitle}</h2>
        <ContactEmails t={t} kinds={["billing", "support"]} />
      </section>
    </LocaleRoot>
  );
}
