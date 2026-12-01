import QRCode from "qrcode";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocaleRoot } from "@/components/LocaleRoot";
import { PrintButton } from "@/components/PrintButton";
import { requireStaff } from "@/lib/auth";
import { pickupPath, slipData } from "@/lib/counter";
import { fmt, restaurantName, tr } from "@/lib/format";
import { dict } from "@/lib/i18n";
import { hostLocale, siteOrigin } from "@/lib/locale";
import { currencyOf } from "@/lib/menu";
import { money } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/** The takeaway slip: number, items, total and a QR to the live status page. Sized for an 80 mm printer. */
export default async function TakeawaySlip({ params }: { params: Promise<{ id: string }> }) {
  const { restaurant } = await requireStaff("orders.counter");
  const { id } = await params;
  const slip = await slipData(restaurant, id);
  if (!slip) notFound();
  const locale = await hostLocale();
  const t = dict(locale);
  const cur = currencyOf(restaurant);
  const url = `${await siteOrigin()}${pickupPath(restaurant.slug, slip.token)}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c1917", light: "#ffffff" } });
  const lines = slip.orders.flatMap((o) => o.items);
  const b = slip.bill;
  return (
    <LocaleRoot locale={locale}>
      <main id="main" className="max-w-sm w-full mx-auto p-4 space-y-3">
        <div className="no-print flex items-center justify-between gap-2">
          <Link href="/dashboard/counter" className="text-sm font-bold text-ember hover:underline">
            {t.slipBack}
          </Link>
          <PrintButton label={t.counterSlip} />
        </div>
        <section className="bg-white rounded-2xl border border-line p-4 text-center space-y-2 print:border-0 print:p-0">
          <p className="text-xs font-bold text-stone-500">{restaurantName(restaurant, locale)}</p>
          <h1 className="display text-4xl font-extrabold">
            <bdi>{fmt(t.slipTitle, { n: slip.number })}</bdi>
          </h1>
          {slip.name && <p className="text-sm font-bold">{slip.name}</p>}
          <p className="text-[11px] text-stone-500 ltr">{new Date(slip.openedAt).toLocaleString(locale === "en" ? "en-GB" : locale, { timeZone: restaurant.country === "SA" ? "Asia/Riyadh" : "Asia/Karachi" })}</p>
          <ul className="text-start text-sm border-t border-dashed border-stone-300 pt-2 space-y-0.5">
            {lines.map((l, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span>
                  {l.qty}× {tr(l, "name", locale)}
                  {l.portion ? ` (${l.portion[locale] || l.portion.en})` : ""}
                </span>
                <span className="ltr whitespace-nowrap">{money(l.price * l.qty, cur)}</span>
              </li>
            ))}
          </ul>
          {b && (
            <div className="text-sm border-t border-dashed border-stone-300 pt-2 space-y-0.5">
              {b.taxLines.map((x, i) => (
                <p key={i} className="flex justify-between text-xs text-stone-600">
                  <span>
                    {x.name} {x.rate}%
                  </span>
                  <span className="ltr">{money(x.amount, cur)}</span>
                </p>
              ))}
              <p className="flex justify-between font-extrabold text-base">
                <span>{t.billTotal}</span>
                <span className="ltr">{money(b.total, cur)}</span>
              </p>
              {b.taxInclusive && <p className="text-[10px] text-stone-500">{t.billTaxIncluded}</p>}
              <p className="text-xs font-bold">{b.status === "paid" ? `${t.counterPaid} #${b.receiptNo ?? ""}` : t.pickupToPay}</p>
              {b.status !== "paid" && b.taxLines.length > 0 && <p className="text-[10px] text-stone-500">{t.slipCashNote}</p>}
            </div>
          )}
          <div className="mx-auto w-40 h-40 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="text-xs font-bold">{t.slipScan}</p>
          <p className="text-[10px] text-stone-500">{t.slipNotTaxInvoice}</p>
        </section>
      </main>
    </LocaleRoot>
  );
}
