import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceDocument } from "@/components/InvoiceDocument";
import { CreditNoteForm, EmailDoc } from "@/components/hq/DocActions";
import { PrintButton } from "@/components/PrintButton";
import { getInvoice } from "@/lib/billing";
import { hqCan, requireHq } from "@/lib/hq";
import { listCreditNotes } from "@/lib/hqInvoices";
import { money } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/** HQ: any client's invoice. Viewing needs Invoices or Subscriptions; emailing and credit notes need Invoices. */
export default async function HqInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const hq = await requireHq();
  const canInv = hqCan(hq, "invoices");
  if (!canInv && !hqCan(hq, "subscriptions")) notFound();
  const { id } = await params;
  const inv = await getInvoice(id, null);
  if (!inv) notFound();
  const credits = await listCreditNotes(inv.id);
  const credited = credits.reduce((s, c) => s + c.total, 0);
  const left = Math.max(0, Math.round((inv.total - credited) * 100) / 100);
  return (
    <div className="max-w-3xl space-y-4">
      <div className="no-print flex items-center justify-between gap-2">
        <Link href={canInv ? "/hq/invoices" : "/hq/billing"} className="text-sm font-bold text-ember hover:underline">
          {canInv ? "All invoices" : "Back to billing"}
        </Link>
        <PrintButton label="Print or save as PDF" />
      </div>
      {canInv && (
        <div className="no-print p-4 rounded-2xl bg-white border border-line space-y-3">
          <EmailDoc kind="invoice" id={inv.id} defaultTo={inv.buyer.email ?? ""} />
          {inv.status === "paid" && <CreditNoteForm invoiceId={inv.id} left={left} currency={inv.currency} />}
        </div>
      )}
      {credits.length > 0 && (
        <div className="no-print p-4 rounded-2xl bg-sky-50 border border-sky-200 text-xs space-y-1">
          <p className="font-bold">
            Credited {money(credited, inv.currency)} of {money(inv.total, inv.currency)}
          </p>
          {credits.map((c) => (
            <p key={c.id}>
              <Link href={`/hq/credit-notes/${c.id}`} className="font-mono font-bold underline">
                {c.number}
              </Link>{" "}
              {money(c.total, c.currency)}: {c.reason}
            </p>
          ))}
        </div>
      )}
      <InvoiceDocument inv={inv} />
    </div>
  );
}
