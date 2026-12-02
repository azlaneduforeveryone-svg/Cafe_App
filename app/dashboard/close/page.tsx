import { HostTopBar } from "@/components/HostTopBar";
import { LocaleRoot } from "@/components/LocaleRoot";
import { PrintButton } from "@/components/PrintButton";
import { DayCloseForm } from "@/components/host/DayCloseForm";
import { DayReopenForm } from "@/components/host/DayReopenForm";
import { requireStaff } from "@/lib/auth";
import { activeReopenGrant, dayCloseView } from "@/lib/dayClose";
import { can } from "@/lib/permissions";
import { isDemoRestaurant } from "@/lib/demo";
import { fmt, restaurantName } from "@/lib/format";
import { dict } from "@/lib/i18n";
import { hostLocale } from "@/lib/locale";
import { currencyOf } from "@/lib/menu";
import { money } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/** Count the till and close the business day; past closes as a Z report you can print. */
export default async function DayClosePage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const { restaurant, staff } = await requireStaff("cash.close");
  const locale = await hostLocale();
  const t = dict(locale);
  const v = await dayCloseView(restaurant, (await searchParams).day);
  const byRole = can(staff.role, "cash.reopen");
  const grant = byRole || !v.close ? null : await activeReopenGrant(restaurant.id, staff.userId);
  const canReopen = !!v.close && !isDemoRestaurant(restaurant) && v.day >= v.closableFrom && (byRole || !!grant);
  const cur = currencyOf(restaurant);
  const m = (x: number) => <span className="ltr whitespace-nowrap">{money(x, cur)}</span>;
  const tz = restaurant.country === "SA" ? "Asia/Riyadh" : "Asia/Karachi";
  const c = v.close;
  const row = (label: string, value: React.ReactNode, strong = false) => (
    <p className={`flex justify-between gap-3 ${strong ? "font-semibold" : ""}`}>
      <span>{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </p>
  );
  const diffText = (x: number) => (x === 0 ? t.dcBalanced : fmt(x > 0 ? t.dcOver : t.dcShort, { amount: money(Math.abs(x), cur) }));
  return (
    <LocaleRoot locale={locale}>
      <div className="no-print">
        <HostTopBar t={t} locale={locale} restaurant={restaurant} active="close" />
      </div>
      <main id="main" className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 space-y-4">
        <div className="no-print flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="display text-2xl font-semibold">{t.dcTitle}</h1>
            <p className="text-sm text-stone-500 mt-1 max-w-xl">{t.dcSub}</p>
          </div>
          <form method="get" className="flex items-end gap-2">
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-stone-500">{t.rcDay}</span>
              <input type="date" name="day" defaultValue={v.day} max={v.today} className="px-3 py-2 rounded-xl border border-line text-sm bg-white ltr" />
            </label>
            <button type="submit" className="px-4 py-2 rounded-xl bg-ink text-white text-sm font-semibold">
              {t.rcShow}
            </button>
          </form>
        </div>

        {/* The till slip: reads like the paper slip a cashier hands over, figures in a fixed-width face, expected beside counted. */}
        <section className="mx-auto w-full max-w-md bg-white rounded-xl border border-line shadow-sm text-sm print:border-0 print:shadow-none print:max-w-none">
          <div className="px-5 pt-5 pb-3 text-center border-b border-dashed border-stone-300">
            <p className="font-semibold text-base">{restaurantName(restaurant, locale)}</p>
            <p className="text-xs text-stone-500 mt-0.5">
              {c ? t.dcZReport : t.dcSoFar} · <span className="ltr font-mono">{v.day}</span>
            </p>
          </div>
          <div className="px-5 py-3 space-y-1.5">
            {row(fmt(t.dcCashSales, { n: c ? c.cashBills : v.takings.cashBills }), m(c ? c.cashSales : v.takings.cashSales))}
            {row(t.dcCashTips, m(c ? c.cashTips : v.takings.cashTips))}
            {row(t.dcOtherSales, m(c ? c.otherSales : v.takings.otherSales))}
            {c && row(t.dcFloat, m(c.openingFloat))}
            {c && row(`${t.dcPaidOut}${c.paidOutNote ? ` (${c.paidOutNote})` : ""}`, m(c.paidOut))}
          </div>
          {c && (
            <>
              <div className="grid grid-cols-2 border-y border-dashed border-stone-300">
                <div className="px-5 py-3">
                  <p className="text-xs text-stone-500">{t.dcExpected}</p>
                  <p className="text-xl font-semibold font-mono tabular-nums mt-0.5">{m(c.expected)}</p>
                </div>
                <div className="px-5 py-3 border-s border-dashed border-stone-300">
                  <p className="text-xs text-stone-500">{t.dcCounted}</p>
                  <p className="text-xl font-semibold font-mono tabular-nums mt-0.5">{m(c.counted)}</p>
                </div>
              </div>
              <div className="px-5 py-3 space-y-1.5">
                <p
                  className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg font-semibold ${
                    c.difference === 0 ? "bg-emerald-50 text-emerald-800" : c.difference > 0 ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-800"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${c.difference === 0 ? "bg-emerald-600" : c.difference > 0 ? "bg-amber-500" : "bg-red-600"}`} aria-hidden />
                  {diffText(c.difference)}
                </p>
                {c.note && <p className="text-xs text-stone-600">{c.note}</p>}
                <p className="text-xs text-stone-500">
                  {fmt(t.dcClosedBy, { name: c.closedBy })} · <span className="ltr">{new Date(c.closedAt).toLocaleString(locale === "en" ? "en-GB" : locale, { timeZone: tz, dateStyle: "medium", timeStyle: "short" })}</span>
                </p>
                {v.cashSinceClose !== 0 && (
                  <p role="alert" className="text-xs font-semibold text-red-700">
                    {fmt(t.dcSinceClose, { amount: money(v.cashSinceClose, cur) })}
                  </p>
                )}
              </div>
              <div className="no-print px-5 pb-4 flex justify-end">
                <PrintButton label={t.dcPrint} />
              </div>
            </>
          )}
        </section>

        {canReopen && <DayReopenForm t={t} day={v.day} viaGrant={!byRole} />}
        {v.reopened.length > 0 && (
          <section className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-1 text-sm print:border-0" aria-labelledby="dc-reopened">
            <h2 id="dc-reopened" className="font-semibold">
              {t.dcReopenedTitle}
            </h2>
            <ul className="space-y-1">
              {v.reopened.map((x) => (
                <li key={x.id} className="text-xs">
                  {fmt(t.dcReopenedLine, {
                    closedBy: x.closedBy,
                    counted: money(x.counted, cur),
                    diff: diffText(x.difference),
                    reopenedBy: x.reopenedBy,
                    when: x.reopenedAt ? new Date(x.reopenedAt).toLocaleString(locale === "en" ? "en-GB" : locale, { timeZone: tz, timeStyle: "short", dateStyle: "short" }) : "",
                    reason: x.reopenReason,
                  })}
                </li>
              ))}
            </ul>
          </section>
        )}

        {!c && v.unpaidOpen > 0 && (
          <p role="alert" className="no-print text-sm font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
            {fmt(t.dcUnpaid, { n: v.unpaidOpen })}
          </p>
        )}
        {!c && v.closable && isDemoRestaurant(restaurant) && <p className="no-print text-sm font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">{t.dcDemo}</p>}
        {!c && v.closable && !isDemoRestaurant(restaurant) && (
          <div className="no-print">
            <DayCloseForm t={t} day={v.day} country={restaurant.country} currency={cur} cashSales={v.takings.cashSales} />
          </div>
        )}
        {!c && !v.closable && <p className="no-print text-sm text-stone-500">{t.dcTooOld}</p>}

        {v.history.length > 0 && (
          <section className="no-print bg-white rounded-2xl border border-line p-4 overflow-x-auto" aria-labelledby="dc-history">
            <h2 id="dc-history" className="font-semibold mb-2">
              {t.dcHistory}
            </h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-stone-500">
                  <th className="p-2 text-start">{t.rcDay}</th>
                  <th className="p-2 text-end">{t.dcExpected}</th>
                  <th className="p-2 text-end">{t.dcCounted}</th>
                  <th className="p-2 text-end">{t.dcDiff}</th>
                  <th className="p-2 text-start">{t.dcBy}</th>
                </tr>
              </thead>
              <tbody>
                {v.history.map((h) => (
                  <tr key={h.id} className="border-b border-line last:border-0">
                    <td className="p-2">
                      <a href={`/dashboard/close?day=${h.day}`} className="font-semibold text-ember hover:underline ltr">
                        {h.day}
                      </a>
                    </td>
                    <td className="p-2 text-end">{m(h.expected)}</td>
                    <td className="p-2 text-end">{m(h.counted)}</td>
                    <td className={`p-2 text-end font-semibold ${h.difference === 0 ? "text-emerald-700" : h.difference > 0 ? "text-amber-700" : "text-red-700"}`}>
                      <span className="ltr">{h.difference > 0 ? "+" : ""}{money(h.difference, cur)}</span>
                    </td>
                    <td className="p-2">
                      {h.closedBy}
                      {h.reopenedAt && <span className="ms-1 text-[10px] font-semibold text-amber-700">({t.dcReopenedTag})</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </LocaleRoot>
  );
}
