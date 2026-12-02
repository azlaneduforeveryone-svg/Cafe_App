import Link from "next/link";
import { HostTopBar } from "@/components/HostTopBar";
import { LocaleRoot } from "@/components/LocaleRoot";
import { requireStaff } from "@/lib/auth";
import { fmt } from "@/lib/format";
import { dict } from "@/lib/i18n";
import { hostLocale } from "@/lib/locale";
import { currencyOf } from "@/lib/menu";
import { money } from "@/lib/pricing";
import { listReceipts } from "@/lib/receipts";

export const dynamic = "force-dynamic";

/** Paid bills by business day, or one receipt by number, with a link to print a copy. */
export default async function ReceiptsPage({ searchParams }: { searchParams: Promise<{ day?: string; q?: string }> }) {
  const { restaurant } = await requireStaff("bills.pay");
  const locale = await hostLocale();
  const t = dict(locale);
  const d = t as unknown as Record<string, string>;
  const sp = await searchParams;
  const { day, q, rows } = await listReceipts(restaurant, sp.day, sp.q);
  const cur = currencyOf(restaurant);
  const tz = restaurant.country === "SA" ? "Asia/Riyadh" : "Asia/Karachi";
  const total = Math.round(rows.reduce((n, r) => n + r.total, 0) * 100) / 100;
  const input = "px-3 py-2 rounded-xl border border-line text-sm bg-white";
  return (
    <LocaleRoot locale={locale}>
      <HostTopBar t={t} locale={locale} restaurant={restaurant} active="receipts" />
      <main id="main" className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-4">
        <h1 className="display text-2xl font-semibold">{t.rcTitle}</h1>
        <form className="flex flex-wrap items-end gap-2" method="get">
          <label className="space-y-1">
            <span className="block text-xs font-semibold text-stone-500">{t.rcDay}</span>
            <input type="date" name="day" defaultValue={day} className={`${input} ltr`} />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-semibold text-stone-500">{t.rcFind}</span>
            <input name="q" defaultValue={q} inputMode="numeric" placeholder="123" className={`${input} w-32 ltr`} />
          </label>
          <button type="submit" className="px-4 py-2 rounded-xl bg-ink text-white text-sm font-semibold">
            {t.rcShow}
          </button>
        </form>
        <p className="text-sm text-stone-600">
          {q ? fmt(t.rcFound, { n: rows.length }) : fmt(t.rcDaySummary, { n: rows.length })} · <b className="ltr inline-block">{money(total, cur)}</b>
        </p>
        {rows.length === 0 ? (
          <p className="text-sm text-stone-500">{t.rcNone}</p>
        ) : (
          <div className="bg-white rounded-2xl border border-line overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-stone-500 text-start">
                <tr className="border-b border-line">
                  <th className="p-2 text-start">{t.rcReceipt}</th>
                  <th className="p-2 text-start">{t.rcTime}</th>
                  <th className="p-2 text-start">{t.rcWhere}</th>
                  <th className="p-2 text-start">{t.rcPaidBy}</th>
                  <th className="p-2 text-end">{t.billTotal}</th>
                  <th className="p-2 text-end">{t.rcCopies}</th>
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0">
                    <td className="p-2 font-semibold ltr">#{r.receiptNo ?? ""}</td>
                    <td className="p-2 ltr">{new Date(r.paidAt).toLocaleString(locale === "en" ? "en-GB" : locale, { timeZone: tz, ...(q ? { dateStyle: "short" } : {}), timeStyle: "short" })}</td>
                    <td className="p-2">
                      {r.where}
                      {r.kind === "takeaway" && !r.where.startsWith("TA") ? ` · ${t.counterTakeaway}` : ""}
                    </td>
                    <td className="p-2">{d[`pm_${r.method}`] ?? r.method}</td>
                    <td className="p-2 text-end ltr">{money(r.total, cur)}</td>
                    <td className="p-2 text-end">{r.prints > 1 ? r.prints - 1 : ""}</td>
                    <td className="p-2 text-end">
                      <Link href={`/dashboard/receipts/${r.id}`} className="text-ember font-semibold hover:underline">
                        {t.rcOpen}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </LocaleRoot>
  );
}
