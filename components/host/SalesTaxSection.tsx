import { Download } from "lucide-react";
import type { Dict } from "@/lib/i18n";
import { money } from "@/lib/pricing";
import type { SalesReport } from "@/lib/sales";

/** Sales and tax collected for the selected period, from paid bills. Server-rendered. */
export function SalesTaxSection({ t, s }: { t: Dict; s: SalesReport }) {
  const d = t as unknown as Record<string, string>;
  const cur = s.currency;
  const m = (v: number) => <span className="ltr whitespace-nowrap">{money(v, cur)}</span>;
  const qs = `from=${s.range.from}&to=${s.range.to}`;
  const tiles: [string, number, string?][] = [
    [t.slNet, s.totals.net, t.slNetHelp],
    [t.slTax, s.totals.tax],
    [t.slService, s.totals.service],
    [t.slTips, s.totals.tips, t.slTipsHelp],
    [t.slTotal, s.totals.total],
  ];
  const th = "p-2 text-start text-xs font-semibold text-stone-500";
  const td = "p-2";
  return (
    <section className="bg-white rounded-2xl border border-line p-4 space-y-4" aria-labelledby="sales-tax">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="sales-tax" className="font-semibold">
            {t.slTitle}
          </h2>
          <p className="text-xs text-stone-500 mt-0.5 max-w-2xl">{t.slSub}</p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/host/reports/export?type=sales&${qs}`} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-line hover:bg-stone-50">
            <Download className="w-3.5 h-3.5" aria-hidden /> {t.slExportSales}
          </a>
          <a href={`/api/host/reports/export?type=tax&${qs}`} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-line hover:bg-stone-50">
            <Download className="w-3.5 h-3.5" aria-hidden /> {t.slExportTax}
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {tiles.map(([label, v, help]) => (
          <div key={label} className="rounded-xl border border-line p-3" title={help}>
            <p className="text-[11px] font-semibold text-stone-500">{label}</p>
            <p className="text-lg font-semibold mt-0.5">{m(v)}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-stone-500">
        {s.totals.bills} {t.slBills}
      </p>

      {s.totals.bills === 0 ? (
        <p className="text-sm text-stone-500">{t.slNone}</p>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="overflow-x-auto">
            <h3 className="text-sm font-semibold mb-1">{t.slTaxTitle}</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>{t.slTaxName}</th>
                  <th className={th}>{t.rcPaidBy}</th>
                  <th className={`${th} text-end`}>{t.slTaxable}</th>
                  <th className={`${th} text-end`}>{t.slTax}</th>
                </tr>
              </thead>
              <tbody>
                {s.taxes.length === 0 && (
                  <tr>
                    <td className={`${td} text-stone-500`} colSpan={4}>
                      {t.slNoTax}
                    </td>
                  </tr>
                )}
                {s.taxes.map((x, i) => (
                  <tr key={i} className="border-b border-line last:border-0">
                    <td className={td}>
                      {x.name} <span className="ltr">{x.rate}%</span>
                    </td>
                    <td className={td}>{x.cash ? d.pm_cash : t.slCardOther}</td>
                    <td className={`${td} text-end`}>{m(x.taxable)}</td>
                    <td className={`${td} text-end font-semibold`}>{m(x.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-4 overflow-x-auto">
            <div>
              <h3 className="text-sm font-semibold mb-1">{t.slByKind}</h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className={th} />
                    <th className={`${th} text-end`}>{t.slBillsShort}</th>
                    <th className={`${th} text-end`}>{t.slNet}</th>
                    <th className={`${th} text-end`}>{t.slTax}</th>
                    <th className={`${th} text-end`}>{t.slTotal}</th>
                  </tr>
                </thead>
                <tbody>
                  {s.kinds.map((k) => (
                    <tr key={k.kind} className="border-b border-line last:border-0">
                      <td className={td}>{k.kind === "takeaway" ? t.counterTakeaway : t.rcDineIn}</td>
                      <td className={`${td} text-end`}>{k.bills}</td>
                      <td className={`${td} text-end`}>{m(k.net)}</td>
                      <td className={`${td} text-end`}>{m(k.tax)}</td>
                      <td className={`${td} text-end font-semibold`}>{m(k.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <h3 className="text-sm font-semibold mb-1">{t.slByMethod}</h3>
              <table className="w-full text-sm">
                <tbody>
                  {s.methods.map((x) => (
                    <tr key={x.method} className="border-b border-line last:border-0">
                      <td className={td}>{d[`pm_${x.method}`] ?? x.method}</td>
                      <td className={`${td} text-end`}>
                        {x.bills} {t.slBillsShort}
                      </td>
                      <td className={`${td} text-end font-semibold`}>{m(x.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
