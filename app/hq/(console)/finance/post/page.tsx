import Link from "next/link";
import { PostAllPkr, PostRow } from "@/components/hq/FinanceForms";
import { BASE, defaultMoneyAccounts, listAccounts, toPost } from "@/lib/accounting";
import { money } from "@/lib/pricing";
import { dmy } from "../fmt";

export const dynamic = "force-dynamic";

/** Invoices and credit notes not yet in the books. Foreign-currency ones need the day's rate. */
export default async function ToPostPage() {
  const [docs, accounts, defaults] = await Promise.all([toPost(), listAccounts(), defaultMoneyAccounts()]);
  const moneyAccounts = accounts.filter((a) => a.type === "asset");
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">To post</h1>
        <p className="text-stone-600 mt-1 max-w-3xl">
          Invoice: debit the account the money went into, credit Subscription revenue (net) and Sales tax payable. Credit note: the reverse, credited to the account the refund was paid
          from. For SAR documents type the PKR rate for the posting date.
        </p>
      </div>
      <PostAllPkr count={docs.filter((d) => d.currency === BASE).length} />
      {docs.length === 0 ? (
        <p className="text-stone-500">Nothing waiting. Every invoice and credit note is in the books.</p>
      ) : (
        <ul className="space-y-2">
          {docs.map((d) => (
            <li key={`${d.kind}-${d.id}`} className="p-3 rounded-2xl bg-white border border-line space-y-2">
              <p className="font-bold">
                <Link href={d.kind === "invoice" ? `/hq/invoices/${d.id}` : `/hq/credit-notes/${d.id}`} className="font-mono text-ember hover:underline">
                  {d.number}
                </Link>{" "}
                <span className="font-normal text-stone-600">
                  {d.kind === "invoice" ? "Invoice" : "Credit note"} · {d.party} · {dmy(d.date)} · {money(d.total, d.currency)}
                  {d.tax ? ` (tax ${money(d.tax, d.currency)})` : ""} · {d.method.replaceAll("_", " ")}
                </span>
              </p>
              <PostRow kind={d.kind} id={d.id} date={d.date} currency={d.currency} moneyAccounts={moneyAccounts} defaultAccount={defaults[d.defaultRole] ?? ""} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
