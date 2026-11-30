import Link from "next/link";
import { fyOf, fyRange, listJournals, pkDate } from "@/lib/accounting";
import { dmy, pkr } from "../fmt";

export const dynamic = "force-dynamic";

const SOURCE: Record<string, string> = { manual: "Manual", invoice: "Invoice", credit_note: "Credit note", expense: "Expense", reversal: "Reversal" };

export default async function JournalsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  // eslint-disable-next-line react-hooks/purity -- server render: today's date is the point
  const [fyFrom, fyTo] = fyRange(fyOf(pkDate(Date.now())));
  const sp = await searchParams;
  const from = sp.from || fyFrom;
  const to = sp.to || fyTo;
  const rows = await listJournals(from, to);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Journals</h1>
        <Link href="/hq/finance/journals/new" className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">
          New journal
        </Link>
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="from" type="date" defaultValue={from} aria-label="From" className="px-3 py-2 rounded-xl bg-white border border-line" />
        <input name="to" type="date" defaultValue={to} aria-label="To" className="px-3 py-2 rounded-xl bg-white border border-line" />
        <button className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">Show</button>
      </form>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-xs">
          <thead className="bg-cream text-stone-500">
            <tr>
              {["Number", "Date", "Description", "Type", "Amount (PKR)", ""].map((h, i) => (
                <th key={i} className="text-start px-3 py-2 font-bold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-stone-500">
                  No journals in this period.
                </td>
              </tr>
            )}
            {rows.map((j) => (
              <tr key={j.id} className="border-t border-line">
                <td className="px-3 py-2">
                  <Link href={`/hq/finance/journals/${j.id}`} className="font-mono font-bold text-ember hover:underline">
                    {j.number}
                  </Link>
                </td>
                <td className="px-3 py-2 whitespace-nowrap">{dmy(j.date)}</td>
                <td className="px-3 py-2">{j.memo}</td>
                <td className="px-3 py-2">{SOURCE[j.source] ?? j.source}</td>
                <td className="px-3 py-2">{pkr(j.total)}</td>
                <td className="px-3 py-2 text-stone-500">{j.reversedBy ? "Reversed" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
