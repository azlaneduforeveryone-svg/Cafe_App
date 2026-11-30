import Link from "next/link";
import { notFound } from "next/navigation";
import { ReverseForm } from "@/components/hq/FinanceForms";
import { getJournal, pkDate } from "@/lib/accounting";
import { money } from "@/lib/pricing";
import { dmy, pkr } from "../../fmt";

export const dynamic = "force-dynamic";

const SRC_LINK: Record<string, (id: string) => string> = { invoice: (id) => `/hq/invoices/${id}`, credit_note: (id) => `/hq/credit-notes/${id}` };

export default async function JournalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const j = await getJournal(id);
  if (!j) notFound();
  const src = j.sourceId && SRC_LINK[j.source]?.(j.sourceId);
  return (
    <div className="space-y-4 max-w-4xl">
      <Link href="/hq/finance/journals" className="text-xs font-bold text-ember hover:underline">
        All journals
      </Link>
      <div>
        <h1 className="text-2xl font-extrabold font-mono">{j.number}</h1>
        <p className="text-stone-600">
          {dmy(j.date)} · {j.memo}
          {j.currency !== "PKR" && ` · ${j.currency} at ${j.fxRate} PKR`}
        </p>
        <div className="flex flex-wrap gap-3 mt-1 text-xs">
          {src && (
            <Link href={src} className="font-bold text-ember hover:underline">
              Open source document
            </Link>
          )}
          {j.reverses && (
            <Link href={`/hq/finance/journals/${j.reverses}`} className="font-bold text-ember hover:underline">
              Reverses another journal
            </Link>
          )}
          {j.reversedBy && (
            <Link href={`/hq/finance/journals/${j.reversedBy}`} className="font-bold text-red-700 hover:underline">
              Reversed: open the reversal
            </Link>
          )}
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-xs">
          <thead className="bg-cream text-stone-500">
            <tr>
              {["Account", "Note", ...(j.currency !== "PKR" ? [j.currency] : []), "Debit (PKR)", "Credit (PKR)"].map((h) => (
                <th key={h} className="text-start px-3 py-2 font-bold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {j.lines.map((l, i) => (
              <tr key={i} className="border-t border-line">
                <td className="px-3 py-2">
                  {l.code} {l.name}
                </td>
                <td className="px-3 py-2 text-stone-600">{l.description}</td>
                {j.currency !== "PKR" && <td className="px-3 py-2">{l.fc === null ? "" : money(l.fc, j.currency)}</td>}
                <td className="px-3 py-2">{l.debit ? pkr(l.debit) : ""}</td>
                <td className="px-3 py-2">{l.credit ? pkr(l.credit) : ""}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-ink font-extrabold">
              <td className="px-3 py-2" colSpan={j.currency !== "PKR" ? 3 : 2}>
                Total
              </td>
              <td className="px-3 py-2">{pkr(j.total)}</td>
              <td className="px-3 py-2">{pkr(j.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {/* eslint-disable-next-line react-hooks/purity -- server render: today's date is the point */}
      {!j.reversedBy && j.source !== "reversal" && <ReverseForm id={j.id} today={pkDate(Date.now())} />}
      <p className="text-[11px] text-stone-500">Journals can&apos;t be edited or deleted. To correct one, reverse it and post the right entry.</p>
    </div>
  );
}
