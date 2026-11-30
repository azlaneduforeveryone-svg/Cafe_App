import Link from "next/link";
import { notFound } from "next/navigation";
import { PaymentRequestDocument } from "@/components/hq/HqDocs";
import { EmailDoc, RequestActions } from "@/components/hq/DocActions";
import { PrintButton } from "@/components/PrintButton";
import { requireHq } from "@/lib/hq";
import { getRequest } from "@/lib/hqInvoices";

export const dynamic = "force-dynamic";

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  await requireHq({ perm: "invoices" });
  const { id } = await params;
  const req = await getRequest(id);
  if (!req) notFound();
  return (
    <div className="max-w-3xl space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link href="/hq/invoices?tab=requests" className="text-sm font-bold text-ember hover:underline">
          Payment requests
        </Link>
        <PrintButton label="Print or save as PDF" />
      </div>
      {req.status === "open" && (
        <div className="no-print p-4 rounded-2xl bg-white border border-line space-y-3">
          <EmailDoc kind="request" id={req.id} defaultTo={req.buyer.email ?? ""} />
          <RequestActions id={req.id} />
        </div>
      )}
      {req.status === "paid" && req.invoiceId && (
        <p className="no-print p-3 rounded-xl bg-emerald-50 border border-emerald-200 font-semibold">
          Paid.{" "}
          <Link href={`/hq/invoices/${req.invoiceId}`} className="underline">
            Open the tax invoice
          </Link>
        </p>
      )}
      <PaymentRequestDocument req={req} />
    </div>
  );
}
