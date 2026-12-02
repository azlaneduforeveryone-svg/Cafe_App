import { addDays } from "@/lib/reports";
import { fmt } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { money } from "@/lib/pricing";
import type { SalesReport } from "@/lib/sales";
import type { Locale } from "@/lib/types";

/*
 * The main chart on Reports (Phase 14b): money actually taken each business day, cash stacked under card and
 * other methods. The bars are neutral and only today carries the ember accent, so the eye lands on "now".
 * Every day in the range gets a slot, so a day with no paid bills shows as a gap rather than disappearing.
 */
const C_CASH = "var(--color-stone-700)";
const C_OTHER = "var(--color-stone-300)";
const C_CASH_TODAY = "var(--color-ember)";
const C_OTHER_TODAY = "color-mix(in srgb, var(--color-ember) 40%, white)";

const INTL: Record<Locale, string> = { en: "en-GB", ar: "ar", ur: "ur" };
const dateLabel = (d: string, l: Locale) =>
  new Intl.DateTimeFormat(INTL[l], { day: "numeric", month: "short", timeZone: "UTC", calendar: "gregory", numberingSystem: "latn" }).format(new Date(d + "T00:00:00Z"));
const axisDate = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;

export function PaidSalesChart({ t, locale, s, today }: { t: Dict; locale: Locale; s: SalesReport; today: string }) {
  const cur = s.currency;
  const byDay = new Map(s.days.map((d) => [d.d, d]));
  const days: { d: string; cash: number; other: number }[] = [];
  for (let d = s.range.from; d <= s.range.to; d = addDays(d, 1)) {
    const row = byDay.get(d);
    days.push({ d, cash: row?.cash ?? 0, other: row?.other ?? 0 });
  }
  const total = days.reduce((a, d) => a + d.cash + d.other, 0);
  const cash = days.reduce((a, d) => a + d.cash, 0);
  const max = Math.max(1, ...days.map((d) => d.cash + d.other));
  const step = Math.max(1, Math.ceil(days.length / 7));
  const H = 200;
  const m = (v: number) => <span className="ltr whitespace-nowrap">{money(v, cur)}</span>;

  return (
    <section className="bg-white rounded-2xl border border-line p-4 sm:p-6 min-w-0" aria-labelledby="paid-sales-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="paid-sales-title" className="text-sm font-medium text-stone-500">{t.psTitle}</h2>
          <p className="text-3xl font-semibold text-ink mt-1 tabular-nums">{m(total)}</p>
          <p className="text-xs text-stone-500 mt-1">{fmt(t.psBills, { n: String(s.totals.bills) })}</p>
        </div>
        <dl className="flex gap-6 text-sm">
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-stone-500">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ background: C_CASH }} aria-hidden />
              {t.pm_cash}
            </dt>
            <dd className="font-semibold tabular-nums mt-0.5">{m(cash)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-stone-500">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ background: C_OTHER }} aria-hidden />
              {t.psOther}
            </dt>
            <dd className="font-semibold tabular-nums mt-0.5">{m(total - cash)}</dd>
          </div>
        </dl>
      </div>

      {total === 0 ? (
        <p className="mt-6 py-10 text-center text-sm text-stone-500">{t.psEmpty}</p>
      ) : (
        <div className="mt-8">
          <div className="relative flex items-end gap-[2px] border-b border-stone-300" style={{ height: H }} dir="ltr">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-stone-200" aria-hidden />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-stone-200" aria-hidden />
            <span className="absolute -top-1 start-0 -translate-y-full text-[11px] text-stone-400 tabular-nums" aria-hidden>
              {money(max, cur)}
            </span>
            {days.map((d) => {
              const isToday = d.d === today;
              const sum = d.cash + d.other;
              return (
                <div key={d.d} className="group relative flex-1 h-full flex flex-col justify-end items-center min-w-0" tabIndex={0} aria-label={`${dateLabel(d.d, locale)}: ${money(sum, cur)}`}>
                  {sum > 0 && (
                    <div className="w-full max-w-8 flex flex-col gap-[2px] justify-end" style={{ height: `${(sum / max) * 100}%` }}>
                      {d.other > 0 && <div className="rounded-t-[4px]" style={{ flexGrow: d.other, minHeight: 2, background: isToday ? C_OTHER_TODAY : C_OTHER }} />}
                      {d.cash > 0 && <div className={d.other > 0 ? "" : "rounded-t-[4px]"} style={{ flexGrow: d.cash, minHeight: 2, background: isToday ? C_CASH_TODAY : C_CASH }} />}
                    </div>
                  )}
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full mb-1 z-10 hidden group-hover:block group-focus:block whitespace-nowrap rounded-lg bg-ink text-cream text-[11px] px-2.5 py-1.5 shadow-lg"
                    dir={locale === "en" ? "ltr" : "rtl"}
                  >
                    <p className="font-semibold">{dateLabel(d.d, locale)}</p>
                    <p>
                      {t.pm_cash}: {money(d.cash, cur)} · {t.psOther}: {money(d.other, cur)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex gap-[2px] mt-1" dir="ltr" aria-hidden>
            {days.map((d, i) => (
              <span key={d.d} className={`flex-1 min-w-0 text-center text-[11px] whitespace-nowrap overflow-visible ${d.d === today ? "text-ember font-medium" : "text-stone-400"}`}>
                {d.d === today ? t.psToday : i % step === 0 ? axisDate(d.d) : ""}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
