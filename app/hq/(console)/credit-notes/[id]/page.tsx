import Link from "next/link";
import { notFound } from "next/navigation";
import { CreditNoteDocument } from "@/components/hq/HqDocs";
import { EmailDoc } from "@/components/hq/DocActions";
import { PrintButton } from "@/components/PrintButton";
import { requireHq } from "@/lib/hq";
import { getCreditNote } from "@/lib/hqInvoices";

export const dynamic = "force-dynamic";

export default async function CreditNotePage({ params }: { params: Promise<{ id: string }> }) {
  await requireHq({ perm: "invoices" });
  const { id } = await params;
  const cn = await getCreditNote(id);
  if (!cn) notFound();
  return (
    <div className="max-w-3xl space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link href={`/hq/invoices/${cn.invoiceId}`} className="text-sm font-bold text-ember hover:underline">
          Invoice {cn.invoiceNumber}
        </Link>
        <PrintButton label="Print or save as PDF" />
      </div>
      <div className="no-print p-4 rounded-2xl bg-white border border-line">
        <EmailDoc kind="credit" id={cn.id} defaultTo={cn.buyer.email ?? ""} />
      </div>
      <CreditNoteDocument cn={cn} />
    </div>
  );
}
