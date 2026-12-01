import QRCode from "qrcode";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocaleRoot } from "@/components/LocaleRoot";
import { ReceiptPrint } from "@/components/host/ReceiptPrint";
import { requireStaff } from "@/lib/auth";
import { fmt, restaurantName, tr } from "@/lib/format";
import { dict } from "@/lib/i18n";
import { hostLocale } from "@/lib/locale";
import { currencyOf } from "@/lib/menu";
import { money } from "@/lib/pricing";
import { receiptFor } from "@/lib/receipts";
import { saudiVatOf, zatcaQrPayload } from "@/lib/zatca";

export const dynamic = "force-dynamic";

/** A paid bill as a printable receipt (80 mm). Prints after the first one carry a "COPY" stamp. */
export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { restaurant } = await requireStaff("bills.pay");
  const { id } = await params;
  const rc = await receiptFor(restaurant, id);
  if (!rc) notFound();
  const locale = await hostLocale();
  const t = dict(locale);
  const d = t as unknown as Record<string, string>;
  const cur = currencyOf(restaurant);
  const b = rc.bill;
  const tz = restaurant.country === "SA" ? "Asia/Riyadh" : "Asia/Karachi";
  const when = b.paidAt ? new Date(b.paidAt).toLocaleString(locale === "en" ? "en-GB" : locale, { timeZone: tz, dateStyle: "medium", timeStyle: "short" }) : "";
  const c = restaurant.contact;
  const regNo = restaurant.billTax.taxRegNo;
  // Saudi VAT-registered restaurant with VAT on the bill: a ZATCA simplified tax invoice (Phase 1).
  const vatNo = saudiVatOf(restaurant);
  const zatca = vatNo && b.taxTotal > 0 && b.paidAt ? (() => {
    const seller = restaurant.business.legalName || restaurant.nameAr || restaurant.name;
    const inclVat = Math.round((b.total - b.tipAmount) * 100) / 100;
    return { seller, inclVat, exclVat: Math.round((inclVat - b.taxTotal) * 100) / 100, payload: zatcaQrPayload({ seller, vat: vatNo, time: b.paidAt, total: inclVat, vatTotal: b.taxTotal }) };
  })() : null;
  const qrSvg = zatca ? await QRCode.toString(zatca.payload, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c1917", light: "#ffffff" } }) : null;
  // Arabic is required on a Saudi tax invoice, so its labels show in both languages.
  const bi = (en: string, ar: string) => (zatca ? `${en} / ${ar}` : en);
  const row = (label: string, value: number, strong = false) => (
    <p className={`flex justify-between gap-2 ${strong ? "font-extrabold text-base" : "text-xs"}`}>
      <span>{label}</span>
      <span className="ltr whitespace-nowrap">{money(value, cur)}</span>
    </p>
  );
  return (
    <LocaleRoot locale={locale}>
      <main id="main" className="max-w-sm w-full mx-auto p-4 space-y-3">
        <div className="no-print flex items-center justify-between gap-2">
          <Link href="/dashboard/receipts" className="text-sm font-bold text-ember hover:underline">
            {t.rcBack}
          </Link>
          <ReceiptPrint billId={id} initialPrints={rc.prints} label={rc.prints > 0 ? t.rcPrintCopy : t.rcPrint} />
        </div>
        {rc.prints > 0 && <p className="no-print text-xs text-stone-500">{fmt(t.rcPrinted, { n: rc.prints })}</p>}
        <section className="relative bg-white rounded-2xl border border-line p-4 space-y-2 text-sm print:border-0 print:p-0">
          <p
            id="receipt-copy-stamp"
            className={`${rc.prints > 0 ? "block" : "hidden"} absolute top-3 end-3 border-2 border-ink px-2 py-0.5 text-xs font-extrabold rotate-[-8deg]`}
          >
            {t.rcCopy}
          </p>
          <div className="text-center space-y-0.5">
            {zatca && <p className="text-xs font-extrabold">Simplified Tax Invoice · فاتورة ضريبية مبسطة</p>}
            <p className="font-extrabold text-base">{zatca ? zatca.seller : restaurantName(restaurant, locale)}</p>
            {(c.address || c.city) && <p className="text-[11px]">{[c.address, c.city].filter(Boolean).join(", ")}</p>}
            {c.phone && <p className="text-[11px] ltr">{c.phone}</p>}
            {zatca ? (
              <p className="text-[11px]">
                VAT No. / الرقم الضريبي: <span className="ltr font-bold">{vatNo}</span>
              </p>
            ) : (
              regNo && <p className="text-[11px] ltr">{fmt(t.rcRegNo, { no: regNo })}</p>
            )}
          </div>
          <div className="border-t border-dashed border-stone-300 pt-2 text-xs space-y-0.5">
            <p className="flex justify-between">
              <span>{zatca ? bi("Invoice no.", "رقم الفاتورة") : t.rcReceipt}</span>
              <b className="ltr">#{b.receiptNo ?? ""}</b>
            </p>
            <p className="flex justify-between">
              <span>{rc.kind === "takeaway" ? t.counterTakeaway : t.rcDineIn}</span>
              <span>{rc.where}</span>
            </p>
            <p className="flex justify-between">
              <span>{zatca ? bi("Date", "التاريخ") : t.rcDate}</span>
              <span className="ltr">{when}</span>
            </p>
          </div>
          <ul className="border-t border-dashed border-stone-300 pt-2 space-y-0.5">
            {b.lines.map((l, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span>
                  {l.qty}× {tr(l, "name", locale)}
                  {l.portion ? ` (${l.portion[locale] || l.portion.en})` : ""}
                </span>
                <span className="ltr whitespace-nowrap">{money(l.price * l.qty, cur)}</span>
              </li>
            ))}
          </ul>
          {zatca && (
            <div className="border-t border-dashed border-stone-300 pt-2 space-y-0.5">
              {b.serviceAmount > 0 && row(`${t.rcService} ${b.servicePct}%`, b.serviceAmount)}
              {row(bi("Total excl. VAT", "الإجمالي غير شامل الضريبة"), zatca.exclVat)}
              {b.taxLines.map((x, i) => (
                <div key={i}>{row(`${bi("VAT", "ضريبة القيمة المضافة")} ${x.rate}%`, x.amount)}</div>
              ))}
              {row(bi("Total incl. VAT", "الإجمالي شامل الضريبة"), zatca.inclVat, true)}
              {b.tipAmount > 0 && row(bi(`Tip${b.tipPct ? ` ${b.tipPct}%` : ""}`, "إكرامية"), b.tipAmount)}
              {b.tipAmount > 0 && row(bi("Amount paid", "المبلغ المدفوع"), b.total, true)}
              <p className="flex justify-between text-xs">
                <span>{bi("Paid by", "طريقة الدفع")}</span>
                <b>{d[`pm_${b.method}`] ?? b.method}</b>
              </p>
              {qrSvg && <div className="mx-auto w-36 h-36 pt-2 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />}
            </div>
          )}
          <div className={`border-t border-dashed border-stone-300 pt-2 space-y-0.5 ${zatca ? "hidden" : ""}`}>
            {row(t.billSubtotal, b.subtotal)}
            {b.serviceAmount > 0 && row(`${t.rcService} ${b.servicePct}%`, b.serviceAmount)}
            {b.taxLines.map((x, i) => (
              <div key={i}>{row(`${x.name} ${x.rate}%`, x.amount)}</div>
            ))}
            {b.taxInclusive && b.taxLines.length > 0 && <p className="text-[10px] text-stone-500">{t.billTaxIncluded}</p>}
            {b.tipAmount > 0 && row(`${t.rcTip}${b.tipPct ? ` ${b.tipPct}%` : ""}`, b.tipAmount)}
            {row(t.billTotal, b.total, true)}
            {b.splitWays > 1 && row(fmt(t.rcSplit, { n: b.splitWays }), b.perPerson)}
            <p className="flex justify-between text-xs">
              <span>{t.rcPaidBy}</span>
              <b>{d[`pm_${b.method}`] ?? b.method}</b>
            </p>
          </div>
          <p className="text-center text-xs font-bold pt-1">{t.rcThanks}</p>
        </section>
      </main>
    </LocaleRoot>
  );
}
