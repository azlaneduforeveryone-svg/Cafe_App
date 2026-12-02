import Link from "next/link";
import { ContactEmails } from "@/components/ContactEmails";
import { Check, Crown, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/Brand";
import { HostTopBar } from "@/components/HostTopBar";
import { LangSwitch } from "@/components/LangSwitch";
import { LocaleRoot } from "@/components/LocaleRoot";
import { PlanButton } from "@/components/host/PlanButton";
import { getStaff } from "@/lib/auth";
import { fmt } from "@/lib/format";
import { dict } from "@/lib/i18n";
import { HOST_COOKIE, hostLocale } from "@/lib/locale";
import { PLAN, approxText, money } from "@/lib/pricing";
import { getPlans } from "@/lib/plans";
import { paymentsLive } from "@/lib/billing";
import type { Country } from "@/lib/types";
import { LegalLinks } from "@/components/LegalLinks";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Plans and pricing",
  description: "Two plans, every feature in both: waitlist, QR ordering, floor, counter, kitchen, bills, day close and reports. 14-day free trial, no card needed.",
  alternates: { canonical: "/pricing" },
};


export default async function PricingPage({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  const { region: raw } = await searchParams;
  const q = typeof raw === "string" ? raw.toUpperCase() : undefined; // ?region=sa works too (QA report BUG-16)
  const locale = await hostLocale();
  const t = dict(locale);
  const live = paymentsLive();
  const ctx = await getStaff();
  const region: Country = q === "SA" || q === "PK" ? q : ctx?.restaurant.country ?? (locale === "ar" ? "SA" : "PK");
  // Every plan is charged in PKR; other regions see an approximate local amount.
  const plans = await getPlans();
  const d = t as unknown as Record<string, string>;
  const plan = ctx?.restaurant.plan;
  const testMode = process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_UPGRADE === "1";

  return (
    <LocaleRoot locale={locale}>
      {ctx ? (
        <HostTopBar t={t} locale={locale} restaurant={ctx.restaurant} active="plans" />
      ) : (
        <header className="bg-ink">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <Brand name={t.brand} />
            <div className="flex items-center gap-2">
              <LangSwitch current={locale} cookie={HOST_COOKIE} />
              <Link href="/signup" className="whitespace-nowrap px-3 sm:px-3.5 py-2 rounded-xl bg-ember text-white text-xs font-extrabold">
                {t.signup}
              </Link>
            </div>
          </div>
        </header>
      )}

      <main id="main" className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="text-center space-y-3">
          <h1 className="display text-3xl sm:text-4xl font-bold">{t.plansTitle}</h1>
          <p className="text-stone-600">{t.plansSub}</p>
          <div className="inline-flex items-center gap-2 text-xs font-bold">
            <span className="text-stone-500">{t.region}:</span>
            <div className="flex bg-white border border-line rounded-lg p-0.5">
              {(["SA", "PK"] as const).map((c) => (
                <Link
                  key={c}
                  href={`/pricing?region=${c}`}
                  aria-current={c === region ? "true" : undefined}
                  className={`px-3 py-1 rounded-md ${c === region ? "bg-ink text-white" : "text-stone-600 hover:text-ink"}`}
                >
                  {c === "SA" ? t.countrySA : t.countryPK}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Two plans, every feature in both; they differ only in how many staff can log in. */}
        <div className="grid md:grid-cols-2 gap-5 max-w-3xl mx-auto">
          {plans.map((pl) => {
            const name = pl.code === "starter" ? t.planStarter : t.planBusiness;
            const current = ctx && plan === "pro" && ctx.restaurant.planTier === pl.code && ctx.restaurant.proUntil !== null;
            return (
              <div key={pl.code} className={`bg-white rounded-2xl p-6 flex flex-col gap-4 ${pl.code === "business" ? "border-2 border-ink" : "border border-line"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-semibold flex items-center gap-2">
                      {pl.code === "business" && <Crown className="w-5 h-5 text-ember" aria-hidden />}
                      {name}
                    </h2>
                    <p className="text-sm text-stone-600 mt-0.5">{fmt(t.planStaff, { n: pl.staffLimit })}</p>
                  </div>
                  {current && <span className="px-2 py-0.5 rounded-md bg-ink text-white text-xs font-medium">{t.planCurrent}</span>}
                </div>
                <p>
                  <span className="text-3xl font-semibold ltr tabular-nums">{money(pl.pricePKR, "PKR")}</span> <span className="text-sm text-stone-500">{t.perMonth}</span>
                  {region !== "PK" && <span className="block text-xs text-stone-500 ltr mt-1">{approxText(pl.pricePKR)}</span>}
                </p>
                <div className="mt-auto">
                  {ctx ? (
                    <Link href="/dashboard/billing" className={`block w-full py-3 rounded-xl text-white text-sm font-semibold text-center transition-colors ${pl.code === "business" ? "bg-ember hover:bg-ember-dark" : "bg-ink hover:bg-ink-2"}`}>
                      {t.billSubscribeCta}
                    </Link>
                  ) : (
                    <Link href="/signup" className={`block w-full py-3 rounded-xl text-white text-sm font-semibold text-center transition-colors ${pl.code === "business" ? "bg-ember hover:bg-ember-dark" : "bg-ink hover:bg-ink-2"}`}>
                      {t.signup}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {!ctx && (
          <p className="text-sm text-stone-600 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden />
            {t.billTrialNote}
          </p>
        )}
        {ctx && testMode && (
          <div className="flex justify-center gap-2">
            <PlanButton label={t.activateTest} plan="pro" subtle />
            <PlanButton label={`${t.freeName} (test)`} plan="free" subtle />
          </div>
        )}

        <section aria-labelledby="included-title" className="bg-white rounded-2xl border border-line p-6 max-w-3xl mx-auto">
          <h2 id="included-title" className="text-lg font-semibold">{t.planIncluded}</h2>
          <ul className="mt-4 grid gap-x-6 gap-y-2.5 sm:grid-cols-2 text-sm text-stone-700">
            {Array.from({ length: 16 }, (_, k) => `pf${k + 1}`).map((k) => (
              <li key={k} className="flex gap-2">
                <Check className="w-4 h-4 text-ember shrink-0 mt-0.5" aria-hidden />
                {d[k]}
              </li>
            ))}
          </ul>
          <p className="mt-4 pt-3 border-t border-line text-xs text-stone-500">
            {!live ? t.payMethodsSoon : `${t.payMethods}: ${PLAN.methods.join(" · ")}`}
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-center">{t.pricingQuestions}</h2>
          <ContactEmails t={t} kinds={["sales", "billing"]} className="max-w-2xl mx-auto" />
        </section>

        {ctx && (
          <div className="text-center">
            <Link href="/dashboard" className="text-sm font-bold text-ember hover:underline">
              {t.backToQueue}
            </Link>
          </div>
        )}
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-stone-500">
        <LegalLinks t={t} />
      </footer>
    </LocaleRoot>
  );
}
