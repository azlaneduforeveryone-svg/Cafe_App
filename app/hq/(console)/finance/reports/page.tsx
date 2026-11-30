import Link from "next/link";
import { balanceSheet, fyLabel, fyOf, fyRange, generalLedger, listAccounts, pkDate, profitAndLoss, taxSummary, trialBalance, type Account } from "@/lib/accounting";
import { amt, dmy, pkr } from "../fmt";

export const dynamic = "force-dynamic";

const TABS = [
  ["pl", "Profit and loss"],
  ["bs", "Balance sheet"],
  ["tb", "Trial balance"],
  ["gl", "General ledger"],
  ["tx", "Tax summary"],
] as const;

function Rows({ title, rows, total, totalLabel }: { title: string; rows: { id: string; code: string; name: string; amount: number }[]; total: number; totalLabel: string }) {
  return (
    <>
      <tr>
        <td colSpan={2} className="pt-4 pb-1 font-extrabold">
          {title}
        </td>
      </tr>
      {rows.map((r) => (
        <tr key={r.id} className="border-t border-line">
          <td className="py-1.5">
            <Link href={`/hq/finance/reports?r=gl&account=${r.id}`} className="hover:underline">
              {r.code} {r.name}
            </Link>
          </td>
          <td className="py-1.5 text-end">{amt(r.amount)}</td>
        </tr>
      ))}
      <tr className="border-t border-ink font-bold">
        <td className="py-1.5">{totalLabel}</td>
        <td className="py-1.5 text-end">{amt(total)}</td>
      </tr>
    </>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ r?: string; from?: string; to?: string; asOf?: string; account?: string; fy?: string }> }) {
  // eslint-disable-next-line react-hooks/purity -- server render: today's date is the point
  const today = pkDate(Date.now());
  const sp = await searchParams;
  const r = TABS.some(([k]) => k === sp.r) ? (sp.r as string) : "pl";
  const fy = /^\d{4}$/.test(sp.fy ?? "") ? Number(sp.fy) : fyOf(today);
  const [fyFrom, fyTo] = fyRange(fy);
  const iso = (v: string | undefined, d: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : d);
  const from = iso(sp.from, fyFrom);
  const to = iso(sp.to, fyTo);
  const asOf = iso(sp.asOf, today < fyTo ? today : fyTo);
  const accounts = await listAccounts(true);
  const account = sp.account ?? "";
  const qs = new URLSearchParams({ r, from, to, asOf, ...(account ? { account } : {}) }).toString();
  const curFy = fyOf(today);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 no-print">
        <h1 className="text-2xl font-extrabold">Reports</h1>
        <div className="flex gap-2">
          <a href={`/hq/finance/export?${qs}`} className="px-3 py-2 rounded-xl border border-line bg-white text-xs font-bold">
            Download CSV
          </a>
        </div>
      </div>
      <nav className="flex flex-wrap gap-2 no-print">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/hq/finance/reports?r=${k}&fy=${fy}${k === "gl" && account ? `&account=${account}` : ""}`} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${r === k ? "bg-ink text-white" : "bg-white border border-line"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <form className="flex flex-wrap gap-2 items-center no-print">
        <input type="hidden" name="r" value={r} />
        <select name="fy" defaultValue={String(fy)} aria-label="Financial year" className="px-3 py-2 rounded-xl bg-white border border-line">
          {[curFy - 2, curFy - 1, curFy, curFy + 1].map((y) => (
            <option key={y} value={y}>
              {fyLabel(y)}
            </option>
          ))}
        </select>
        {(r === "pl" || r === "gl" || r === "tx") && (
          <>
            <input name="from" type="date" defaultValue={from} aria-label="From" className="px-3 py-2 rounded-xl bg-white border border-line" />
            <input name="to" type="date" defaultValue={to} aria-label="To" className="px-3 py-2 rounded-xl bg-white border border-line" />
          </>
        )}
        {(r === "bs" || r === "tb") && <input name="asOf" type="date" defaultValue={asOf} aria-label="As of" className="px-3 py-2 rounded-xl bg-white border border-line" />}
        {r === "gl" && (
          <select name="account" defaultValue={account} aria-label="Account" className="px-3 py-2 rounded-xl bg-white border border-line">
            <option value="">Choose an account</option>
            {accounts.map((a: Account) => (
              <option key={a.id} value={a.id}>
                {a.code} {a.name}
              </option>
            ))}
          </select>
        )}
        <button className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">Show</button>
        <span className="text-[11px] text-stone-500">Changing the year resets the dates to that year.</span>
      </form>

      <div className="p-5 rounded-2xl bg-white border border-line max-w-3xl">
        {r === "pl" && <PL from={from} to={to} />}
        {r === "bs" && <BS asOf={asOf} />}
        {r === "tb" && <TB asOf={asOf} />}
        {r === "tx" && <TX from={from} to={to} />}
        {r === "gl" && (account ? <GL account={accounts.find((a) => a.id === account)} from={from} to={to} /> : <p className="text-stone-500">Choose an account.</p>)}
      </div>
    </div>
  );
}

async function PL({ from, to }: { from: string; to: string }) {
  const x = await profitAndLoss(from, to);
  return (
    <>
      <h2 className="font-extrabold">Profit and loss</h2>
      <p className="text-xs text-stone-500">
        {dmy(from)} to {dmy(to)} · PKR
      </p>
      <table className="w-full text-sm">
        <tbody>
          <Rows title="Income" rows={x.income} total={x.totalIncome} totalLabel="Total income" />
          <Rows title="Expenses" rows={x.expense} total={x.totalExpense} totalLabel="Total expenses" />
          <tr className="border-t-2 border-ink font-extrabold text-base">
            <td className="py-2">{x.profit < 0 ? "Loss" : "Profit"}</td>
            <td className="py-2 text-end">{amt(x.profit)}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

async function BS({ asOf }: { asOf: string }) {
  const x = await balanceSheet(asOf);
  return (
    <>
      <h2 className="font-extrabold">Balance sheet</h2>
      <p className="text-xs text-stone-500">As of {dmy(asOf)} · PKR</p>
      <table className="w-full text-sm">
        <tbody>
          <Rows title="Assets" rows={x.assets} total={x.totalAssets} totalLabel="Total assets" />
          <Rows title="Liabilities" rows={x.liabilities} total={x.totalLiabilities} totalLabel="Total liabilities" />
          <Rows title="Equity" rows={[...x.equity, { id: "pl", code: "", name: "Profit and loss to date", amount: x.profit }]} total={x.totalEquity} totalLabel="Total equity" />
          <tr className="border-t-2 border-ink font-extrabold">
            <td className="py-2">Liabilities and equity</td>
            <td className="py-2 text-end">{amt(x.totalLiabilities + x.totalEquity)}</td>
          </tr>
        </tbody>
      </table>
      {!x.balanced && <p className="mt-2 text-xs font-bold text-red-700">Assets don&apos;t equal liabilities plus equity. Check for an opening balance that wasn&apos;t posted.</p>}
    </>
  );
}

async function TB({ asOf }: { asOf: string }) {
  const x = await trialBalance(asOf);
  return (
    <>
      <h2 className="font-extrabold">Trial balance</h2>
      <p className="text-xs text-stone-500">As of {dmy(asOf)} · PKR</p>
      <table className="w-full text-sm mt-2">
        <thead className="text-xs text-stone-500">
          <tr>
            <th className="text-start py-1">Account</th>
            <th className="text-end py-1">Debit</th>
            <th className="text-end py-1">Credit</th>
          </tr>
        </thead>
        <tbody>
          {x.rows.map((a) => (
            <tr key={a.id} className="border-t border-line">
              <td className="py-1.5">
                {a.code} {a.name}
              </td>
              <td className="py-1.5 text-end">{a.balance > 0 ? pkr(a.balance) : ""}</td>
              <td className="py-1.5 text-end">{a.balance < 0 ? pkr(-a.balance) : ""}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-ink font-extrabold">
            <td className="py-2">Total</td>
            <td className="py-2 text-end">{pkr(x.debit)}</td>
            <td className="py-2 text-end">{pkr(x.credit)}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

async function GL({ account, from, to }: { account?: Account; from: string; to: string }) {
  if (!account) return <p className="text-stone-500">Account not found.</p>;
  const x = await generalLedger(account.id, from, to);
  return (
    <>
      <h2 className="font-extrabold">
        {account.code} {account.name}
      </h2>
      <p className="text-xs text-stone-500">
        {dmy(from)} to {dmy(to)} · PKR · debit balance positive
      </p>
      <table className="w-full text-xs mt-2">
        <thead className="text-stone-500">
          <tr>
            {["Date", "Journal", "Description", "Debit", "Credit", "Balance"].map((h) => (
              <th key={h} className={`py-1 ${["Debit", "Credit", "Balance"].includes(h) ? "text-end" : "text-start"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-line text-stone-600">
            <td className="py-1.5" colSpan={5}>
              Opening balance
            </td>
            <td className="py-1.5 text-end">{amt(x.opening)}</td>
          </tr>
          {x.rows.map((l, i) => (
            <tr key={i} className="border-t border-line">
              <td className="py-1.5 whitespace-nowrap">{dmy(l.date)}</td>
              <td className="py-1.5">
                <Link href={`/hq/finance/journals/${l.journalId}`} className="font-mono text-ember hover:underline">
                  {l.number}
                </Link>
              </td>
              <td className="py-1.5">{l.memo}</td>
              <td className="py-1.5 text-end">{l.debit ? pkr(l.debit) : ""}</td>
              <td className="py-1.5 text-end">{l.credit ? pkr(l.credit) : ""}</td>
              <td className="py-1.5 text-end">{amt(l.balance)}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-ink font-extrabold">
            <td className="py-2" colSpan={5}>
              Closing balance
            </td>
            <td className="py-2 text-end">{amt(x.closing)}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

async function TX({ from, to }: { from: string; to: string }) {
  const rows = await taxSummary(from, to);
  return (
    <>
      <h2 className="font-extrabold">Tax summary</h2>
      <p className="text-xs text-stone-500">
        {dmy(from)} to {dmy(to)} · PKR · movement on each tax account in the period
      </p>
      <table className="w-full text-sm mt-2">
        <thead className="text-xs text-stone-500">
          <tr>
            <th className="text-start py-1">Account (tax codes)</th>
            <th className="text-end py-1">Debit</th>
            <th className="text-end py-1">Credit</th>
            <th className="text-end py-1">Net</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id} className="border-t border-line">
              <td className="py-1.5">
                <Link href={`/hq/finance/reports?r=gl&account=${a.id}&from=${from}&to=${to}`} className="hover:underline">
                  {a.code} {a.name}
                </Link>
                {a.codes.length > 0 && <span className="block text-[11px] text-stone-500">{a.codes.join(", ")}</span>}
              </td>
              <td className="py-1.5 text-end">{a.debit ? pkr(a.debit) : ""}</td>
              <td className="py-1.5 text-end">{a.credit ? pkr(a.credit) : ""}</td>
              <td className="py-1.5 text-end font-bold">{amt(a.type === "liability" ? -a.balance : a.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[11px] text-stone-500 mt-2">Liabilities show what you owe the tax office; assets (input tax, tax deducted at source) show what you can claim or adjust.</p>
    </>
  );
}
