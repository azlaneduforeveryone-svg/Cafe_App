import Link from "next/link";
import { PostAllPkr, PostRow } from "@/components/hq/FinanceForms";
import { BASE, defaultMoneyAccounts, listAccounts, toPost } from "@/lib/accounting";
import { listTaxCodes } from "@/lib/hqTax";
import { money } from "@/lib/pricing";
import { dmy } from "../fmt";

export const dynamic = "force-dynamic";

/** Invoices and credit notes not yet in the books. Foreign-currency ones need the day's rate. */
export default async function ToPostPage() {
  const [docs, accounts, defaults, codes] = await Promise.all([toPost(), listAccounts(), defaultMoneyAccounts(), listTaxCodes()]);
  const whtCodes = codes.filter((c) => c.kind === "withholding");
  const moneyAccounts = accounts.filter((a) => a.type === "asset");
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">To post</h1>
        <p className="text-stone-600 mt-1 max-w-3xl">
          Invoice: debit the account the money went into, credit Subscription revenue (net) and Sales tax payable. Credit note: the reverse, credited to the account the refund was paid
          from. For SAR documents type the PKR rate for the posting date. If a client paid less because it deducted income tax, use &quot;Client deducted tax?&quot;: the deduction goes to Income tax deducted at source (an asset), not a loss.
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
              <PostRow kind={d.kind} id={d.id} date={d.date} currency={d.currency} moneyAccounts={moneyAccounts} defaultAccount={defaults[d.defaultRole] ?? ""} whtCodes={whtCodes} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
