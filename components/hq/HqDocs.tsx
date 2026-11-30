import type { Party } from "@/lib/billing";
import type { CreditNote, RequestRow } from "@/lib/hqInvoices";
import { money } from "@/lib/pricing";

/** Printable payment request and credit note, English only, styled like the tax invoice. */

const d = (ms: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(ms);
const country = (c?: string) => (c === "PK" ? "Pakistan" : c === "SA" ? "Saudi Arabia" : (c ?? ""));

function Head({ s, title, number, date, badge, badgeCls }: { s: Party; title: string; number: string; date: number; badge: string; badgeCls: string }) {
  return (
    <header className="flex flex-wrap justify-between gap-6 border-b border-line pb-6">
      <div>
        <p className="text-2xl font-extrabold">{s.name || "Table & Bell"}</p>
        {s.address && <p className="text-stone-600 whitespace-pre-line mt-1">{s.address}</p>}
        {s.taxId && <p className="text-stone-600 mt-1">Tax registration no.: {s.taxId}</p>}
        {s.email && <p className="text-stone-600">{s.email}</p>}
      </div>
      <div className="text-end">
        <p className="text-xl font-extrabold tracking-wide">{title}</p>
        <p className="mt-1 font-mono">{number}</p>
        <p className="text-stone-600 mt-1">Date: {d(date)}</p>
        <p className={`mt-2 inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${badgeCls}`}>{badge}</p>
      </div>
    </header>
  );
}

function BilledTo({ b }: { b: Party }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Billed to</p>
      <p className="font-bold mt-1">{b.name}</p>
      {b.email && <p className="text-stone-600">{b.email}</p>}
      {b.country && <p className="text-stone-600">{country(b.country)}</p>}
    </div>
  );
}

const box = "bg-white rounded-2xl border border-line p-6 sm:p-10 print:border-0 print:rounded-none print:p-0 text-sm text-ink";

export function PaymentRequestDocument({ req }: { req: RequestRow }) {
  const bank = (req.seller as Party & { bank?: string }).bank ?? "";
  const badge = req.status === "open" ? ["UNPAID", "bg-amber-100 text-amber-800"] : req.status === "paid" ? ["PAID", "bg-emerald-100 text-emerald-800"] : ["CANCELLED", "bg-stone-200 text-stone-700"];
  return (
    <article dir="ltr" lang="en" className={box}>
      <Head s={req.seller} title="PAYMENT REQUEST" number={req.number} date={req.issuedAt} badge={badge[0]} badgeCls={badge[1]} />
      <section className="py-6 grid sm:grid-cols-2 gap-6">
        <BilledTo b={req.buyer} />
        <div className="sm:text-end">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Please pay by</p>
          <p className="mt-1 font-bold">{d(req.dueAt)}</p>
          <p className="text-stone-600 text-xs mt-1">Payment reference: {req.number}</p>
        </div>
      </section>
      <table className="w-full">
        <tbody>
          <tr className="border-y border-line">
            <td className="py-3">{req.description}</td>
            <td className="py-3 text-end font-extrabold">{money(req.amount, req.currency)}</td>
          </tr>
        </tbody>
      </table>
      {bank && (
        <div className="mt-6">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Pay by bank transfer to</p>
          <p className="whitespace-pre-line mt-1">{bank}</p>
        </div>
      )}
      {req.note && <p className="mt-6 text-stone-600">Note: {req.note}</p>}
      <p className="mt-10 text-[11px] text-stone-500">This is a payment request, not a tax invoice. The tax invoice is issued when the payment is received.</p>
    </article>
  );
}

export function CreditNoteDocument({ cn }: { cn: CreditNote }) {
  return (
    <article dir="ltr" lang="en" className={box}>
      <Head s={cn.seller} title="CREDIT NOTE" number={cn.number} date={cn.issuedAt} badge={`For invoice ${cn.invoiceNumber}`} badgeCls="bg-sky-100 text-sky-800" />
      <section className="py-6 grid sm:grid-cols-2 gap-6">
        <BilledTo b={cn.buyer} />
        <div className="sm:text-end">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Reason</p>
          <p className="mt-1">{cn.reason}</p>
        </div>
      </section>
      <div className="flex justify-end">
        <dl className="w-full max-w-xs space-y-1">
          {cn.taxRate > 0 && (
            <>
              <div className="flex justify-between">
                <dt className="text-stone-600">Subtotal</dt>
                <dd>{money(cn.netAmount, cn.currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">
                  {cn.taxLabel || "Tax"} ({cn.taxRate}%)
                </dt>
                <dd>{money(cn.taxAmount, cn.currency)}</dd>
              </div>
            </>
          )}
          <div className="flex justify-between border-t border-ink pt-2 font-extrabold text-base">
            <dt>Credit total</dt>
            <dd>{money(cn.total, cn.currency)}</dd>
          </div>
        </dl>
      </div>
      <p className="mt-10 text-[11px] text-stone-500">This credit note reduces invoice {cn.invoiceNumber} by the amount shown.</p>
    </article>
  );
}
