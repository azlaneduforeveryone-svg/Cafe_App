import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceDocument } from "@/components/InvoiceDocument";
import { PrintButton } from "@/components/PrintButton";
import { getInvoice } from "@/lib/billing";
import { hqCan, requireHq } from "@/lib/hq";

export const dynamic = "force-dynamic";

/** HQ: any client's invoice. Needs the Invoices or Subscriptions permission. */
export default async function HqInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const hq = await requireHq();
  if (!hqCan(hq, "invoices") && !hqCan(hq, "subscriptions")) notFound();
  const { id } = await params;
  const inv = await getInvoice(id, null);
  if (!inv) notFound();
  return (
    <div className="max-w-3xl space-y-4">
      <div className="no-print flex items-center justify-between gap-2">
        <Link href="/hq/billing" className="text-sm font-bold text-ember hover:underline">
          Back to billing
        </Link>
        <PrintButton label="Print or save as PDF" />
      </div>
      <InvoiceDocument inv={inv} />
    </div>
  );
}
