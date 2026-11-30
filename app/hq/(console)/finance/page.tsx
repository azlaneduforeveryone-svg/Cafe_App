import Link from "next/link";
import { BASE, fyLabel, fyOf, fyRange, lockDate, moneyBalances, pkDate, profitAndLoss, toPost } from "@/lib/accounting";
import { amt, dmy, pkr } from "./fmt";

export const dynamic = "force-dynamic";

export default async function FinanceHome() {
  // eslint-disable-next-line react-hooks/purity -- server render: today's date is the point
  const today = pkDate(Date.now());
  const fy = fyOf(today);
  const [from, to] = fyRange(fy);
  const [pl, cash, waiting, lock] = await Promise.all([profitAndLoss(from, to), moneyBalances(), toPost(), lockDate()]);
  const foreign = waiting.filter((d) => d.currency !== BASE).length;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Finance</h1>
        <p className="text-stone-600 mt-1">
          Books in PKR · {fyLabel(fy)} ({dmy(from)} to {dmy(to)}) · {lock ? `locked up to ${dmy(lock)}` : "no lock date set"}
        </p>
      </div>
      {waiting.length > 0 && (
        <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 font-semibold">
          {waiting.length} invoice{waiting.length === 1 ? "" : "s"} or credit note{waiting.length === 1 ? "" : "s"} waiting to be posted
          {foreign ? ` (${foreign} need an exchange rate)` : ""}.{" "}
          <Link href="/hq/finance/post" className="underline">
            Post them
          </Link>
        </p>
      )}
      <div className="grid sm:grid-cols-3 gap-3 max-w-3xl">
        {[
          ["Income this year", pl.totalIncome],
          ["Expenses this year", pl.totalExpense],
          ["Profit this year", pl.profit],
        ].map(([k, v]) => (
          <div key={k as string} className="p-4 rounded-2xl bg-white border border-line">
            <p className="text-xs text-stone-500 font-bold">{k}</p>
            <p className={`text-xl font-extrabold mt-1 ${(v as number) < 0 ? "text-red-700" : ""}`}>{amt(v as number)}</p>
          </div>
        ))}
      </div>
      <section className="p-4 rounded-2xl bg-white border border-line max-w-3xl">
        <h2 className="font-extrabold mb-2">Money accounts (all time)</h2>
        <table className="w-full text-sm">
          <tbody>
            {cash.map((a) => (
              <tr key={a.id} className="border-t border-line first:border-0">
                <td className="py-1.5">
                  <Link href={`/hq/finance/reports?r=gl&account=${a.id}`} className="hover:underline">
                    {a.code} {a.name}
                  </Link>
                </td>
                <td className="py-1.5 text-end font-semibold">{pkr(a.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
