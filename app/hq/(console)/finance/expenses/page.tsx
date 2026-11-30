import Link from "next/link";
import { ExpenseForm } from "@/components/hq/FinanceForms";
import { fyOf, fyRange, listAccounts, listExpenses, pkDate } from "@/lib/accounting";
import { listTaxCodes } from "@/lib/hqTax";
import { money } from "@/lib/pricing";
import { dmy, pkr } from "../fmt";

export const dynamic = "force-dynamic";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  // eslint-disable-next-line react-hooks/purity -- server render: today's date is the point
  const today = pkDate(Date.now());
  const [fyFrom, fyTo] = fyRange(fyOf(today));
  const sp = await searchParams;
  const from = sp.from || fyFrom;
  const to = sp.to || fyTo;
  const [accounts, rows, codes] = await Promise.all([listAccounts(), listExpenses(from, to), listTaxCodes()]);
  const total = rows.reduce((s, r) => s + r.pkr, 0);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Expenses</h1>
      <ExpenseForm expenseAccounts={accounts.filter((a) => a.type === "expense" || a.type === "asset")} payAccounts={accounts.filter((a) => ["asset", "liability", "equity"].includes(a.type))} today={today} salesCodes={codes.filter((c) => c.kind === "sales")} whtCodes={codes.filter((c) => c.kind === "withholding")} />
      <form className="flex flex-wrap gap-2 items-center">
        <input name="from" type="date" defaultValue={from} aria-label="From" className="px-3 py-2 rounded-xl bg-white border border-line" />
        <input name="to" type="date" defaultValue={to} aria-label="To" className="px-3 py-2 rounded-xl bg-white border border-line" />
        <button className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">Show</button>
        <span className="text-xs text-stone-600">
          Total: <b>{pkr(total)}</b>
        </span>
      </form>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-xs">
          <thead className="bg-cream text-stone-500">
            <tr>
              {["Date", "Paid to", "Account", "Paid from", "Amount", "PKR", "Receipt", "Journal"].map((h) => (
                <th key={h} className="text-start px-3 py-2 font-bold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-stone-500">
                  No expenses in this period.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                <td className="px-3 py-2 whitespace-nowrap">{dmy(r.date)}</td>
                <td className="px-3 py-2">
                  <b>{r.vendor}</b>
                  {r.description && <span className="block text-stone-500">{r.description}</span>}
                </td>
                <td className="px-3 py-2">{r.account}</td>
                <td className="px-3 py-2">{r.paidFrom}</td>
                <td className="px-3 py-2">{money(r.amount, r.currency)}</td>
                <td className="px-3 py-2">{pkr(r.pkr)}</td>
                <td className="px-3 py-2">
                  {r.receipt ? (
                    <a href={`/hq/finance/receipt/${r.id}`} target="_blank" rel="noopener" className="text-ember font-bold hover:underline">
                      View
                    </a>
                  ) : (
                    "–"
                  )}
                </td>
                <td className="px-3 py-2">
                  {r.journalId && (
                    <Link href={`/hq/finance/journals/${r.journalId}`} className="text-ember hover:underline">
                      Open
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
