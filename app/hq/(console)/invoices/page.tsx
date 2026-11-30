import Link from "next/link";
import { notFound } from "next/navigation";
import { hqCan, requireHq } from "@/lib/hq";
import { listAllInvoices, listCreditNotes, listRequests } from "@/lib/hqInvoices";
import { money } from "@/lib/pricing";

export const dynamic = "force-dynamic";

const day = (ms: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Riyadh" }).format(ms);
const TABS = [
  ["invoices", "Invoices"],
  ["requests", "Payment requests"],
  ["credits", "Credit notes"],
] as const;

function totals(rows: { amount: number; currency: string }[]) {
  const t = new Map<string, number>();
  for (const r of rows) t.set(r.currency, (t.get(r.currency) ?? 0) + r.amount);
  return [...t.entries()].map(([c, v]) => money(v, c)).join(" · ") || "–";
}

function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty: boolean }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full text-xs">
        <thead className="bg-cream text-stone-500">
          <tr>
            {head.map((h) => (
              <th key={h} className="text-start px-3 py-2 font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {empty ? (
            <tr>
              <td colSpan={head.length} className="px-3 py-6 text-center text-stone-500">
                Nothing found.
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}

/** HQ: tax invoices, payment requests and credit notes. Needs the Invoices permission. */
export default async function HqInvoicesPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; month?: string; status?: string }> }) {
  const hq = await requireHq({ perm: "invoices" });
  if (!hqCan(hq, "invoices")) notFound();
  const { tab = "invoices", q = "", month = "", status = "" } = await searchParams;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Invoices</h1>
        <Link href="/hq/invoices/new-request" className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">
          New payment request
        </Link>
      </div>
      <nav className="flex gap-2" aria-label="Document type">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/hq/invoices?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${tab === k ? "bg-ink text-white" : "bg-white border border-line"}`}>
            {label}
          </Link>
        ))}
      </nav>

      {tab === "invoices" && <InvoicesTab q={q} month={month} />}
      {tab === "requests" && <RequestsTab status={status} />}
      {tab === "credits" && <CreditsTab />}
    </div>
  );
}

async function InvoicesTab({ q, month }: { q: string; month: string }) {
  const rows = await listAllInvoices(q, month);
  const paid = rows.filter((r) => r.status === "paid");
  return (
    <>
      <form className="flex flex-wrap gap-2">
        <input type="hidden" name="tab" value="invoices" />
        <input name="q" defaultValue={q} placeholder="Invoice number or restaurant" aria-label="Search" className="px-3 py-2 rounded-xl bg-white border border-line min-w-64" />
        <input name="month" type="month" defaultValue={month} aria-label="Month" className="px-3 py-2 rounded-xl bg-white border border-line" />
        <button className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">Search</button>
      </form>
      <p className="text-xs text-stone-600">
        Invoiced: <b>{totals(paid.map((r) => ({ amount: r.total, currency: r.currency })))}</b> · Credited: <b>{totals(paid.map((r) => ({ amount: r.credited, currency: r.currency })).filter((r) => r.amount))}</b>
      </p>
      <Table head={["Number", "Date", "Restaurant", "Total", "Credited", "Method", "Status"]} empty={!rows.length}>
        {rows.map((r) => (
          <tr key={r.id} className="border-t border-line">
            <td className="px-3 py-2">
              <Link href={`/hq/invoices/${r.id}`} className="font-bold text-ember hover:underline font-mono">
                {r.number}
              </Link>
            </td>
            <td className="px-3 py-2">{day(r.issuedAt)}</td>
            <td className="px-3 py-2">
              <Link href={`/hq/clients/${r.restaurantId}`} className="hover:underline">
                {r.restaurant}
              </Link>
            </td>
            <td className="px-3 py-2">{money(r.total, r.currency)}</td>
            <td className="px-3 py-2">{r.credited ? money(r.credited, r.currency) : "–"}</td>
            <td className="px-3 py-2">{r.method.replaceAll("_", " ")}</td>
            <td className="px-3 py-2">{r.status}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

async function RequestsTab({ status }: { status: string }) {
  const rows = await listRequests(status);
  return (
    <>
      <nav className="flex gap-2 text-xs">
        {[
          ["", "All"],
          ["open", "Open"],
          ["paid", "Paid"],
          ["cancelled", "Cancelled"],
        ].map(([k, l]) => (
          <Link key={k} href={`/hq/invoices?tab=requests${k ? `&status=${k}` : ""}`} className={`px-2.5 py-1 rounded-lg font-bold ${status === k ? "bg-stone-200" : ""}`}>
            {l}
          </Link>
        ))}
      </nav>
      <p className="text-xs text-stone-600">
        Open (not yet paid): <b>{totals(rows.filter((r) => r.status === "open").map((r) => ({ amount: r.amount, currency: r.currency })))}</b>
      </p>
      <Table head={["Number", "Date", "Restaurant", "Amount", "Due", "Status"]} empty={!rows.length}>
        {rows.map((r) => (
          <tr key={r.id} className="border-t border-line">
            <td className="px-3 py-2">
              <Link href={`/hq/requests/${r.id}`} className="font-bold text-ember hover:underline font-mono">
                {r.number}
              </Link>
            </td>
            <td className="px-3 py-2">{day(r.issuedAt)}</td>
            <td className="px-3 py-2">{r.buyer.name}</td>
            <td className="px-3 py-2">{money(r.amount, r.currency)}</td>
            <td className={`px-3 py-2 ${r.overdue ? "text-red-700 font-bold" : ""}`}>
              {day(r.dueAt)}
              {r.overdue ? " (overdue)" : ""}
            </td>
            <td className="px-3 py-2">{r.status}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

async function CreditsTab() {
  const rows = await listCreditNotes();
  return (
    <Table head={["Number", "Date", "Invoice", "Restaurant", "Amount", "Reason"]} empty={!rows.length}>
      {rows.map((r) => (
        <tr key={r.id} className="border-t border-line align-top">
          <td className="px-3 py-2">
            <Link href={`/hq/credit-notes/${r.id}`} className="font-bold text-ember hover:underline font-mono">
              {r.number}
            </Link>
          </td>
          <td className="px-3 py-2">{day(r.issuedAt)}</td>
          <td className="px-3 py-2">
            <Link href={`/hq/invoices/${r.invoiceId}`} className="font-mono hover:underline">
              {r.invoiceNumber}
            </Link>
          </td>
          <td className="px-3 py-2">{r.buyer.name}</td>
          <td className="px-3 py-2">{money(r.total, r.currency)}</td>
          <td className="px-3 py-2 max-w-xs">{r.reason}</td>
        </tr>
      ))}
    </Table>
  );
}
