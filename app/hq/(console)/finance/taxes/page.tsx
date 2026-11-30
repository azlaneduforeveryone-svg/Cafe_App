import { TaxCodeForm, TaxCodeRow } from "@/components/hq/FinanceForms";
import { listAccounts } from "@/lib/accounting";
import { listTaxCodes } from "@/lib/hqTax";

export const dynamic = "force-dynamic";

/** HQ tax codes: rates and the accounts they post to. */
export default async function TaxesPage() {
  const [codes, accounts] = await Promise.all([listTaxCodes(true), listAccounts()]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">Taxes</h1>
        <p className="text-stone-600 mt-1 max-w-3xl">
          Each tax has a rate and the account it posts to. A sales tax marked &quot;on new invoices&quot; is included in Table &amp; Bell&apos;s price for that country and printed on the invoice. Withholding codes are used when a client deducts income tax from a payment (posts to Income tax deducted at source), or when you deduct it from a supplier (posts to Withholding tax payable). Changing a rate affects new invoices and postings only. Rates aren&apos;t built in: check them each budget with your tax adviser.
        </p>
      </div>
      <TaxCodeForm accounts={accounts} />
      <div className="rounded-2xl border border-line bg-white p-4">
        {codes.length === 0 ? (
          <p className="text-stone-500">No taxes yet.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {codes.map((c) => (
                <TaxCodeRow key={c.id} code={c} />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
